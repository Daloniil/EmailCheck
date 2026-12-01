import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { Mailbox } from "../../application/ports";
import type { Account } from "../../config/settings";
import type { IncomingMail, MailBatch, MailFolder } from "../../domain/mail";

function windowStart(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

function startOfDay(date: Date): Date {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function readBody(client: ImapFlow, uid: number, size: number): Promise<string> {
  if (size > 1_000_000) {
    return "(письмо слишком большое, разобран только конверт)";
  }
  const downloaded = await client.fetchOne(String(uid), { source: true }, { uid: true });
  if (!downloaded || !downloaded.source) return "";
  const parsed = await simpleParser(downloaded.source);
  const html = typeof parsed.html === "string" ? htmlToText(parsed.html) : "";
  return (parsed.text || html).replace(/\s+/g, " ").trim().slice(0, 6000);
}

function folders(account: Account): Array<{ folder: MailFolder; fallback: string }> {
  return [
    { folder: "INBOX", fallback: "INBOX" },
    { folder: "SPAM", fallback: account.spamFallback },
  ];
}

async function folderPath(client: ImapFlow, folder: MailFolder, fallback: string): Promise<string> {
  if (folder === "INBOX") return "INBOX";
  const listed = await client.list();
  const junk = listed.find((box) => box.specialUse === "\\Junk");
  return junk?.path || fallback;
}

async function fetchFolder(
  client: ImapFlow,
  account: Account,
  folder: MailFolder,
  path: string,
  cutoff: Date,
  knownUids: (account: string, folder: MailFolder, uids: number[]) => Promise<Set<number>>,
): Promise<MailBatch> {
  const lock = await client.getMailboxLock(path);
  try {
    const found = await client.search({ since: startOfDay(cutoff) }, { uid: true });
    const uids = (found || []).map(Number).sort((a, b) => b - a);
    const seen = await knownUids(account.user, folder, uids);
    const fresh = uids.filter((uid) => !seen.has(uid));
    const messages: IncomingMail[] = [];

    for (const uid of fresh) {
      const meta = await client.fetchOne(
        String(uid),
        {
          envelope: true,
          internalDate: true,
          size: true,
          ...(account.host === "imap.gmail.com" ? { threadId: true } : {}),
        },
        { uid: true },
      );
      if (!meta) continue;
      const receivedAt = asDate(meta.internalDate ?? meta.envelope?.date ?? null);
      if (!receivedAt || receivedAt < cutoff) continue;
      const from = meta.envelope?.from?.[0];
      const body = await readBody(client, uid, meta.size ?? 0);
      messages.push({
        account: account.user,
        folder,
        uid,
        threadId: meta.threadId ?? null,
        messageId: meta.envelope?.messageId ?? null,
        fromName: from?.name?.trim() || null,
        fromAddress: from?.address?.trim() || null,
        subject: meta.envelope?.subject?.trim() || null,
        receivedAt,
        body,
      });
    }

    return { messages, duplicates: seen.size, warnings: [] };
  } finally {
    lock.release();
  }
}

async function fetchAccount(
  account: Account,
  cutoff: Date,
  knownUids: (account: string, folder: MailFolder, uids: number[]) => Promise<Set<number>>,
): Promise<MailBatch> {
  const client = new ImapFlow({
    host: account.host,
    port: 993,
    secure: true,
    auth: { user: account.user, pass: account.password },
    logger: false,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  });

  await client.connect();
  const messages: IncomingMail[] = [];
  let duplicates = 0;
  const warnings: string[] = [];
  const targets = folders(account);
  try {
    for (const target of targets) {
      try {
        const path = await folderPath(client, target.folder, target.fallback);
        const result = await fetchFolder(client, account, target.folder, path, cutoff, knownUids);
        messages.push(...result.messages);
        duplicates += result.duplicates;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "неизвестная ошибка";
        warnings.push(`${target.folder}: ${reason}`);
      }
    }
  } finally {
    await client.logout();
  }

  if (warnings.length === targets.length) {
    throw new Error(warnings.join(" "));
  }
  return { messages, duplicates, warnings };
}

export function createGmailMailbox(
  accounts: Account[],
  knownUids: (account: string, folder: MailFolder, uids: number[]) => Promise<Set<number>>,
): Mailbox {
  return {
    async fetch(windowMinutes) {
      const cutoff = windowStart(windowMinutes);
      const messages: IncomingMail[] = [];
      let duplicates = 0;
      const warnings: string[] = [];

      for (const account of accounts) {
        try {
          const result = await fetchAccount(account, cutoff, knownUids);
          messages.push(...result.messages);
          duplicates += result.duplicates;
          if (result.warnings.length > 0) {
            warnings.push(`${account.user}: ${result.warnings.join(" ")}`);
          }
        } catch (error) {
          const reason = error instanceof Error ? error.message : "неизвестная ошибка";
          warnings.push(`${account.user}: ${reason}`);
        }
      }

      if (warnings.length === accounts.length) {
        throw new Error(`Не удалось прочитать почту. ${warnings.join(" ")}`);
      }

      return { messages, duplicates, warnings };
    },
  };
}

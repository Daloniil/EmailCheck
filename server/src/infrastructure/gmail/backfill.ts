import { ImapFlow } from "imapflow";
import { Injectable, OnModuleInit } from "@nestjs/common";
import { settings } from "../../config/settings";
import { pool } from "../db/client";

@Injectable()
export class GmailLinkBackfill implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    try {
      const updated = await backfillGmailLinks();
      if (updated > 0) console.log(`[gmail] ссылки на письма: ${updated}`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "неизвестная ошибка";
      console.error(`[gmail] не удалось дописать ссылки: ${reason}`);
    }
  }
}

async function backfillGmailLinks(): Promise<number> {
  const pending = await pool.query<{ id: string; account: string; imap_uid: string }>(
    `SELECT id, account, imap_uid::text
     FROM messages
     WHERE relevant = true AND gmail_thread_id IS NULL AND gmail_message_id IS NULL`,
  );
  const byAccount = new Map<string, Array<{ id: string; uid: number }>>();
  for (const row of pending.rows) {
    const list = byAccount.get(row.account) ?? [];
    list.push({ id: row.id, uid: Number(row.imap_uid) });
    byAccount.set(row.account, list);
  }

  let updated = 0;
  for (const [account, messages] of byAccount) {
    const credentials = settings.accounts.find((item) => item.user === account);
    if (!credentials || credentials.host !== "imap.gmail.com") continue;
    updated += await fillAccount(credentials.user, credentials.password, messages);
  }
  return updated;
}

async function fillAccount(
  user: string,
  password: string,
  messages: Array<{ id: string; uid: number }>,
): Promise<number> {
  const client = new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user, pass: password },
    logger: false,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  });
  await client.connect();
  const lock = await client.getMailboxLock("INBOX");
  let updated = 0;
  try {
    for (const message of messages) {
      const meta = await client.fetchOne(String(message.uid), { envelope: true, threadId: true }, { uid: true });
      if (!meta) continue;
      const threadId = meta.threadId ?? null;
      const messageId = meta.envelope?.messageId ?? null;
      if (!threadId && !messageId) continue;
      await pool.query(`UPDATE messages SET gmail_thread_id = $2, gmail_message_id = $3 WHERE id = $1`, [
        message.id,
        threadId,
        messageId,
      ]);
      updated += 1;
    }
  } finally {
    lock.release();
    await client.logout();
  }
  return updated;
}

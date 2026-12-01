import type { Analyzer, Mailbox, MessageStore, Notifier, RunStore } from "./ports";
import { mailUrl } from "../domain/gmail-link";
import { checkWindow, type RunSource } from "../domain/run";
import type { IncomingMail } from "../domain/mail";

class StageError extends Error {
  constructor(
    public stage: "fetching" | "analyzing" | "notifying",
    message: string,
  ) {
    super(message);
  }
}

type Saved = {
  id: string;
  mail: IncomingMail;
  relevant: boolean;
  kind: string;
  company: string | null;
  role: string | null;
  summary: string | null;
  gmailUrl: string | null;
};

export type CheckMailbox = {
  inFlight: () => boolean;
  start: (source: RunSource) => Promise<{ id: string } | { busy: true }>;
};

export function createCheckMailbox(deps: {
  runs: RunStore;
  messages: MessageStore;
  mailbox: Mailbox;
  analyzer: Analyzer;
  notifier: Notifier;
}): CheckMailbox {
  let inFlight = false;

  return {
    inFlight: () => inFlight,
    async start(source) {
      if (inFlight) return { busy: true };
      inFlight = true;
      try {
        const run = await deps.runs.insert(source);
        void execute(deps, run.id, source).finally(() => {
          inFlight = false;
        });
        return { id: run.id };
      } catch (error) {
        inFlight = false;
        throw error;
      }
    },
  };
}

function isOffline(reason: string): boolean {
  return /LM Studio не отвечает|fetch failed|ECONNREFUSED|UND_ERR|network|timed out|Timeout/i.test(reason);
}

async function execute(
  deps: { runs: RunStore; messages: MessageStore; mailbox: Mailbox; analyzer: Analyzer; notifier: Notifier },
  id: string,
  source: RunSource,
): Promise<void> {
  try {
    await pipeline(deps, id, source);
  } catch (error) {
    const stage = error instanceof StageError ? error.stage : "fetching";
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    await deps.runs.fail(id, stage, message);
    console.error(`[run ${id}] ${stage}: ${message}`);
  }
}

async function pipeline(
  deps: { runs: RunStore; messages: MessageStore; mailbox: Mailbox; analyzer: Analyzer; notifier: Notifier },
  id: string,
  source: RunSource,
): Promise<void> {
  const window = checkWindow(source);
  console.log(`[run ${id}] fetching ${window.minutes}m`);
  await deps.runs.setStage(id, "fetching", `Читаем письма за ${window.label}`);

  let fetched;
  try {
    fetched = await deps.mailbox.fetch(window.minutes);
  } catch (error) {
    throw new StageError("fetching", error instanceof Error ? error.message : "Не удалось прочитать почту");
  }

  if (fetched.messages.length === 0) {
    if (fetched.warnings.length > 0) {
      throw new StageError("fetching", `Не удалось прочитать почту. ${fetched.warnings.join(" ")}`);
    }
    const duplicates = fetched.duplicates > 0 ? ` Пропущено уже разобранных: ${fetched.duplicates}.` : "";
    await deps.runs.finish(id, "empty", `Новых писем за ${window.label} нет.${duplicates}`);
    console.log(`[run ${id}] empty duplicates=${fetched.duplicates}`);
    return;
  }

  const saved: Saved[] = [];
  const analysisFailures: string[] = [];
  for (let index = 0; index < fetched.messages.length; index += 1) {
    const mail = fetched.messages[index];
    await deps.runs.setStage(id, "analyzing", `Письмо ${index + 1} из ${fetched.messages.length}`);
    try {
      const decision = await deps.analyzer.analyze(mail);
      const messageId = await deps.messages.insert({
        runId: id,
        account: mail.account,
        folder: mail.folder,
        imapUid: mail.uid,
        fromName: mail.fromName,
        fromAddress: mail.fromAddress,
        subject: mail.subject,
        receivedAt: mail.receivedAt,
        relevant: decision.relevant,
        kind: decision.kind,
        company: decision.company,
        role: decision.role,
        summary: decision.summary,
        analysisError: null,
        gmailThreadId: mail.threadId,
        gmailMessageId: mail.messageId,
      });
      saved.push({
        id: messageId,
        mail,
        relevant: decision.relevant,
        kind: decision.kind,
        company: decision.company,
        role: decision.role,
        summary: decision.summary,
        gmailUrl: mailUrl(mail.account, mail.threadId, mail.messageId),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Не удалось разобрать письмо";
      if (isOffline(reason)) {
        throw new StageError("analyzing", reason);
      }
      analysisFailures.push(reason);
    }
  }

  if (saved.length === 0) {
    throw new StageError("analyzing", analysisFailures[0] || "Не удалось разобрать письма");
  }

  await deps.runs.setStage(id, "notifying", "Отправляем подходящие письма");
  const relevant = saved.filter((item) => item.relevant);
  let sent = 0;
  let notifyError: string | null = null;

  if (relevant.length > 0 && !deps.notifier.isConfigured()) {
    notifyError = "В .env нет TELEGRAM_CHAT_ID. Добавь бота в группу CheckEmail и напиши туда сообщение.";
    for (const item of relevant) {
      await deps.messages.markTelegram(item.id, notifyError);
    }
  } else {
    for (const item of relevant) {
      try {
        await deps.notifier.send({
          account: item.mail.account,
          fromName: item.mail.fromName,
          fromAddress: item.mail.fromAddress,
          company: item.company,
          role: item.role,
          kind: item.kind,
          summary: item.summary,
          subject: item.mail.subject,
          gmailUrl: item.gmailUrl,
        });
        await deps.messages.markTelegram(item.id, null);
        sent += 1;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "Telegram не принял сообщение";
        await deps.messages.markTelegram(item.id, reason);
        notifyError ??= reason;
      }
    }
  }

  const duplicates = fetched.duplicates > 0 ? ` Пропущено уже разобранных: ${fetched.duplicates}.` : "";
  const warning = fetched.warnings.length > 0 ? ` Не прочитан ящик: ${fetched.warnings.join(" ")}` : "";
  const failed = analysisFailures.length > 0 ? ` Не разобрано: ${analysisFailures.length}.` : "";
  const detail = `За ${window.label}. Подходящих писем: ${relevant.length}. В Telegram: ${sent}.${duplicates}${failed}${warning}`;

  if (notifyError) {
    await deps.runs.setStage(id, "notifying", detail.trim());
    throw new StageError("notifying", notifyError);
  }

  await deps.runs.finish(id, "ok", detail.trim());
  console.log(`[run ${id}] done analyzed=${fetched.messages.length} sent=${sent}`);
}

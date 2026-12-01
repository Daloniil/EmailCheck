import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import type { CheckMailbox } from "../../application/check-mailbox";
import type { RunStore } from "../../application/ports";
import { CHECK_MAILBOX, RUN_STORE } from "../../application/tokens";
import { settings } from "../../config/settings";
import type { RunRecord } from "../../domain/run";
import { telegram } from "./api";

type Incoming = {
  update_id: number;
  message?: {
    date: number;
    text?: string;
    chat: { id: number };
    message_thread_id?: number;
  };
};

const CHECK_COMMAND = /^\/check(?:@\w+)?(?:\s|$)/i;
const WEEK_COMMAND = /^\/week(?:@\w+)?(?:\s|$)/i;
const START_COMMAND = /^\/start(?:@\w+)?(?:\s|$)/i;
const FRESH_SECONDS = 120;
const CHECK_WAIT_MS = 60 * 60 * 1000;
const WEEK_WAIT_MS = 3 * 60 * 60 * 1000;

@Injectable()
export class TelegramCommands implements OnModuleInit, OnModuleDestroy {
  private stopped = false;
  private offset = 0;
  private abort = new AbortController();

  constructor(
    @Inject(CHECK_MAILBOX) private readonly check: CheckMailbox,
    @Inject(RUN_STORE) private readonly runs: RunStore,
  ) {}

  onModuleInit(): void {
    if (!settings.telegramToken || !settings.telegramChatId) return;
    void this.loop();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    this.abort.abort();
  }

  private async loop(): Promise<void> {
    try {
      await telegram("deleteWebhook", { drop_pending_updates: false });
      await this.publishCommands();
    } catch (error) {
      const message = error instanceof Error ? error.message : "не удалось зарегистрировать команду";
      console.error(`[telegram] ${message}`);
    }

    while (!this.stopped) {
      try {
        const updates = await telegram<Incoming[]>(
          "getUpdates",
          { offset: this.offset, timeout: 25, allowed_updates: ["message"] },
          AbortSignal.any([this.abort.signal, AbortSignal.timeout(35_000)]),
        );
        for (const update of updates) {
          this.offset = update.update_id + 1;
          this.accept(update);
        }
      } catch (error) {
        if (this.stopped) return;
        const message = error instanceof Error ? error.message : "ошибка чтения команд";
        console.error(`[telegram] ${message}`);
        await sleep(3_000);
      }
    }
  }

  private accept(update: Incoming): void {
    const message = update.message;
    const text = message?.text?.trim();
    if (!message || !text) return;
    if (String(message.chat.id) !== settings.telegramChatId) return;
    if (Date.now() / 1000 - message.date > FRESH_SECONDS) return;
    if (START_COMMAND.test(text)) {
      void this.replyStart(message.message_thread_id);
      return;
    }
    if (WEEK_COMMAND.test(text)) {
      void this.runWeek(message.message_thread_id);
      return;
    }
    if (!CHECK_COMMAND.test(text)) return;
    void this.runCheck(message.message_thread_id, "telegram");
  }

  private async replyStart(threadId: number | undefined): Promise<void> {
    const weekDone = await this.runs.hasFinished("week");
    const text = weekDone
      ? "Команда /check проверяет почту за последние 24 часа."
      : "Команда /check проверяет почту за последние 24 часа. /week один раз проверяет последние 7 дней.";
    await this.reply(threadId, text);
  }

  private async runWeek(threadId: number | undefined): Promise<void> {
    if (await this.runs.hasFinished("week")) {
      await this.reply(threadId, "Проход за неделю уже был. Обычная проверка — /check.");
      await this.publishCommands();
      return;
    }
    await this.runCheck(threadId, "week");
  }

  private async runCheck(threadId: number | undefined, source: "telegram" | "week"): Promise<void> {
    const result = await this.check.start(source);
    if ("busy" in result) {
      await this.reply(threadId, "Проверка уже идёт.");
      return;
    }
    const label = source === "week" ? "последнюю неделю" : "последние 24 часа";
    await this.reply(threadId, `Проверяю почту за ${label}.`);
    const run = await this.wait(result.id, source === "week" ? WEEK_WAIT_MS : CHECK_WAIT_MS);
    if (!run) {
      await this.reply(threadId, "Проверка ещё идёт. Итог будет на дашборде.");
      return;
    }
    await this.reply(threadId, report(run));
    if (source === "week" && run.status === "done") {
      await this.publishCommands();
    }
  }

  private async publishCommands(): Promise<void> {
    const commands = [{ command: "check", description: "Проверить почту за последние 24 часа" }];
    if (!(await this.runs.hasFinished("week"))) {
      commands.push({ command: "week", description: "Один раз: письма за последнюю неделю" });
    }
    await telegram("setMyCommands", {
      commands,
      scope: { type: "chat", chat_id: Number(settings.telegramChatId) },
    });
  }

  private async wait(id: string, limitMs: number): Promise<RunRecord | null> {
    const deadline = Date.now() + limitMs;
    while (!this.stopped && Date.now() < deadline) {
      const run = await this.runs.get(id);
      if (run && (run.status === "done" || run.status === "error")) return run;
      await sleep(2_000);
    }
    return null;
  }

  private async reply(threadId: number | undefined, text: string): Promise<void> {
    try {
      await telegram("sendMessage", {
        chat_id: settings.telegramChatId,
        text,
        disable_web_page_preview: true,
        ...(threadId ? { message_thread_id: threadId } : {}),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "не удалось ответить";
      console.error(`[telegram] ${message}`);
    }
  }
}

function report(run: RunRecord): string {
  if (run.status === "error") {
    return `Проверка остановилась. ${run.error ?? "Неизвестная ошибка"}`;
  }
  return run.detail ?? "Проверка закончена.";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

import { ConflictException, Controller, Get, HttpCode, Inject, Post } from "@nestjs/common";
import type { Analyzer, MessageStore, Notifier, RunStore } from "../application/ports";
import type { CheckMailbox } from "../application/check-mailbox";
import { ANALYZER, CHECK_MAILBOX, MESSAGE_STORE, NOTIFIER, RUN_STORE } from "../application/tokens";
import { settings } from "../config/settings";

@Controller("api")
export class MailCheckController {
  constructor(
    @Inject(CHECK_MAILBOX) private readonly check: CheckMailbox,
    @Inject(RUN_STORE) private readonly runs: RunStore,
    @Inject(MESSAGE_STORE) private readonly messages: MessageStore,
    @Inject(ANALYZER) private readonly analyzer: Analyzer,
    @Inject(NOTIFIER) private readonly notifier: Notifier,
  ) {}

  @Get("health")
  async health() {
    const agent = await this.analyzer.status();
    return {
      ok: true as const,
      model: agent.model,
      lmstudio: agent.ok,
      telegramConfigured: this.notifier.isConfigured(),
      accounts: settings.accounts.map((account) => account.user),
    };
  }

  @Get("runs/current")
  async currentRun() {
    return {
      run: await this.runs.latest(),
      active: this.check.inFlight(),
    };
  }

  @Post("runs")
  @HttpCode(202)
  async startRun() {
    const result = await this.check.start("manual");
    if ("busy" in result) {
      throw new ConflictException({ error: "already_running" });
    }
    return result;
  }

  @Get("messages")
  async messagesList() {
    return { messages: await this.messages.list(100) };
  }
}

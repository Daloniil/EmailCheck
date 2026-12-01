import { Module } from "@nestjs/common";
import type { Analyzer, Mailbox, MessageStore, Notifier, RunStore } from "../application/ports";
import { createCheckMailbox } from "../application/check-mailbox";
import { ANALYZER, CHECK_MAILBOX, MAILBOX, MESSAGE_STORE, NOTIFIER, RUN_STORE } from "../application/tokens";
import { GmailModule } from "../infrastructure/gmail/gmail.module";
import { LmStudioModule } from "../infrastructure/lmstudio/lmstudio.module";
import { TelegramModule } from "../infrastructure/telegram/telegram.module";
import { TelegramCommands } from "../infrastructure/telegram/commands";
import { MailCheckController } from "./mail-check.controller";
import { MailCheckService } from "./mail-check.service";

@Module({
  imports: [GmailModule, LmStudioModule, TelegramModule],
  controllers: [MailCheckController],
  providers: [
    MailCheckService,
    TelegramCommands,
    {
      provide: CHECK_MAILBOX,
      inject: [RUN_STORE, MESSAGE_STORE, MAILBOX, ANALYZER, NOTIFIER],
      useFactory: (
        runs: RunStore,
        messages: MessageStore,
        mailbox: Mailbox,
        analyzer: Analyzer,
        notifier: Notifier,
      ) => createCheckMailbox({ runs, messages, mailbox, analyzer, notifier }),
    },
  ],
})
export class MailCheckModule {}

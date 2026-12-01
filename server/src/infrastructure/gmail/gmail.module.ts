import { Module } from "@nestjs/common";
import type { MessageStore } from "../../application/ports";
import { MAILBOX, MESSAGE_STORE } from "../../application/tokens";
import { settings } from "../../config/settings";
import { GmailLinkBackfill } from "./backfill";
import { createGmailMailbox } from "./mailbox";

@Module({
  providers: [
    GmailLinkBackfill,
    {
      provide: MAILBOX,
      inject: [MESSAGE_STORE],
      useFactory: (messages: MessageStore) =>
        createGmailMailbox(settings.accounts, (account, folder, uids) => messages.knownUids(account, folder, uids)),
    },
  ],
  exports: [MAILBOX],
})
export class GmailModule {}

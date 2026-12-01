import { Module } from "@nestjs/common";
import { NOTIFIER } from "../../application/tokens";
import { notifier } from "./notifier";

@Module({
  providers: [{ provide: NOTIFIER, useValue: notifier }],
  exports: [NOTIFIER],
})
export class TelegramModule {}

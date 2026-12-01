import { Inject, Injectable } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import type { CheckMailbox } from "../application/check-mailbox";
import { CHECK_MAILBOX } from "../application/tokens";

@Injectable()
export class MailCheckService {
  constructor(@Inject(CHECK_MAILBOX) private readonly check: CheckMailbox) {}

  @Cron("0 */30 * * * *")
  async runScheduled(): Promise<void> {
    const result = await this.check.start("schedule");
    if ("busy" in result) {
      console.log("[schedule] пропуск: проверка уже идёт");
    }
  }
}

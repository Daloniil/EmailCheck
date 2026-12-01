import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { DatabaseModule } from "./infrastructure/db/database.module";
import { MailCheckModule } from "./mail-check/mail-check.module";

@Module({
  imports: [ScheduleModule.forRoot(), DatabaseModule, MailCheckModule],
})
export class AppModule {}

import { Global, Injectable, Module, OnModuleInit } from "@nestjs/common";
import { MESSAGE_STORE, RUN_STORE } from "../../application/tokens";
import { initDb } from "./client";
import { messageStore } from "./messages";
import { runStore } from "./runs";

@Injectable()
class DatabaseInitializer implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    await initDb();
  }
}

@Global()
@Module({
  providers: [
    DatabaseInitializer,
    { provide: RUN_STORE, useValue: runStore },
    { provide: MESSAGE_STORE, useValue: messageStore },
  ],
  exports: [RUN_STORE, MESSAGE_STORE],
})
export class DatabaseModule {}

import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { settings } from "./config/settings";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: ["http://127.0.0.1:5173", "http://localhost:5173"],
    methods: ["GET", "POST", "OPTIONS"],
  });
  await app.listen(settings.port, process.env.LISTEN_HOST || "127.0.0.1");
}

void bootstrap();

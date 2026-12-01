import { settings } from "../../config/settings";

type Payload<T> = {
  ok?: boolean;
  description?: string;
  result?: T;
};

export async function telegram<T>(
  method: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  if (!settings.telegramToken) {
    throw new Error("В .env нет TELEGRAM_BOT_TOKEN");
  }
  const response = await fetch(`https://api.telegram.org/bot${settings.telegramToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ?? AbortSignal.timeout(20_000),
  });
  const payload = (await response.json()) as Payload<T>;
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.description || `Telegram ответил ${response.status}`);
  }
  return payload.result as T;
}

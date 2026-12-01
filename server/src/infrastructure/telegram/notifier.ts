import type { Notifier } from "../../application/ports";
import { settings } from "../../config/settings";
import type { Notice } from "../../domain/run";
import { telegram } from "./api";

const KIND_LABEL: Record<string, string> = {
  interview: "Собеседование",
  schedule: "Выбор времени",
  recruiter: "Ответ рекрутера",
  viewed: "Просмотр отклика",
  other: "Другое",
};

function openLabel(url: string): string {
  return url.includes("mail.yahoo.com") ? "Открыть в Yahoo" : "Открыть в Gmail";
}

function formatNotice(notice: Notice): string {
  const from = notice.fromName || notice.fromAddress || "неизвестный отправитель";
  const lines = ["Ответ по вакансии", "", `Ящик: ${notice.account}`, `От: ${from}`];
  if (notice.company) lines.push(`Компания: ${notice.company}`);
  if (notice.role) lines.push(`Роль: ${notice.role}`);
  lines.push(`Тип: ${KIND_LABEL[notice.kind] ?? "Другое"}`, "", notice.summary || notice.subject || "Без пересказа");
  if (notice.gmailUrl) lines.push("", notice.gmailUrl);
  return lines.join("\n").slice(0, 3500);
}

export const notifier: Notifier = {
  isConfigured() {
    return Boolean(settings.telegramToken && settings.telegramChatId);
  },

  async send(notice) {
    if (!settings.telegramToken || !settings.telegramChatId) {
      throw new Error("В .env нет TELEGRAM_CHAT_ID. Добавь бота в группу CheckEmail и напиши туда сообщение.");
    }
    await telegram("sendMessage", {
      chat_id: settings.telegramChatId,
      text: formatNotice(notice),
      disable_web_page_preview: true,
      ...(notice.gmailUrl
          ? { reply_markup: { inline_keyboard: [[{ text: openLabel(notice.gmailUrl), url: notice.gmailUrl }]] } }
        : {}),
    });
  },
};

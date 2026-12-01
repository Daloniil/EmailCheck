import type { MailMessage } from "../model/types";

const KIND: Record<string, string> = {
  interview: "Собеседование",
  schedule: "Выбор времени",
  recruiter: "Ответ рекрутера",
  viewed: "Просмотр отклика",
  other: "Не то письмо",
};

export function decisionLabel(message: MailMessage): string {
  if (message.analysisError) return "Не удалось разобрать";
  if (!message.relevant) return "Не то письмо";
  return KIND[message.kind] ?? "Ответ по вакансии";
}

export function telegramLabel(message: MailMessage): string {
  if (message.telegramSentAt) return "Отправлено";
  if (message.telegramError) return "Не удалось";
  return "Не отправляли";
}

export function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function sender(message: MailMessage): string {
  return message.fromName || message.fromAddress || "Неизвестный отправитель";
}

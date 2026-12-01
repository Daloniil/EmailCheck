import type { Run } from "../model/types";

export function lastPassMoment(run: Run, active: boolean): string {
  if (active || !run.finishedAt) return run.startedAt;
  return run.finishedAt;
}

export function formatExact(iso: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatAgo(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} ${plural(minutes, "минуту", "минуты", "минут")} назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${plural(hours, "час", "часа", "часов")} назад`;
  const days = Math.floor(hours / 24);
  return `${days} ${plural(days, "день", "дня", "дней")} назад`;
}

export function nextSchedule(now: number): { time: string; wait: string; at: string } {
  const next = new Date(now);
  next.setSeconds(0, 0);
  if (next.getTime() <= now) {
    const minutes = next.getMinutes();
    const step = minutes % 30 === 0 ? 30 : 30 - (minutes % 30);
    next.setMinutes(minutes + step);
  }
  const time = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(next);
  const minutes = Math.max(1, Math.round((next.getTime() - now) / 60_000));
  const wait =
    minutes < 60
      ? `через ${minutes} ${plural(minutes, "минуту", "минуты", "минут")}`
      : `через ${Math.round(minutes / 60)} ${plural(Math.round(minutes / 60), "час", "часа", "часов")}`;
  return { time, wait, at: next.toISOString() };
}

function plural(value: number, one: string, few: string, many: string): string {
  const abs = Math.abs(value) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

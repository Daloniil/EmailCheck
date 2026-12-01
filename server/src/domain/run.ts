export type RunSource = "manual" | "schedule" | "telegram" | "week";
export type RunStatus = "fetching" | "analyzing" | "notifying" | "done" | "error";
export type RunOutcome = "ok" | "empty";

export type RunRecord = {
  id: string;
  source: RunSource;
  status: RunStatus;
  stage: string;
  outcome: RunOutcome | null;
  detail: string | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export type StoredMessage = {
  id: string;
  runId: string;
  account: string;
  folder: "INBOX" | "SPAM";
  fromName: string | null;
  fromAddress: string | null;
  subject: string | null;
  receivedAt: string | null;
  relevant: boolean;
  kind: string;
  company: string | null;
  role: string | null;
  summary: string | null;
  analysisError: string | null;
  telegramSentAt: string | null;
  telegramError: string | null;
  createdAt: string;
  gmailUrl: string | null;
};

export type NewMessage = {
  runId: string;
  account: string;
  folder: "INBOX" | "SPAM";
  imapUid: number;
  fromName: string | null;
  fromAddress: string | null;
  subject: string | null;
  receivedAt: Date | null;
  relevant: boolean;
  kind: string;
  company: string | null;
  role: string | null;
  summary: string | null;
  analysisError: string | null;
  gmailThreadId: string | null;
  gmailMessageId: string | null;
};

export type Notice = {
  account: string;
  fromName: string | null;
  fromAddress: string | null;
  company: string | null;
  role: string | null;
  kind: string;
  summary: string | null;
  subject: string | null;
  gmailUrl: string | null;
};

export function checkWindow(source: RunSource): { minutes: number; label: string } {
  if (source === "week") {
    return { minutes: 7 * 24 * 60, label: "последнюю неделю" };
  }
  return { minutes: 24 * 60, label: "последние 24 часа" };
}

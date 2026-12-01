export type RunStatus = "fetching" | "analyzing" | "notifying" | "done" | "error";

export type Run = {
  id: string;
  source: "manual" | "schedule" | "telegram" | "week";
  status: RunStatus;
  stage: string;
  outcome: "ok" | "empty" | null;
  detail: string | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export type CurrentRun = {
  run: Run | null;
  active: boolean;
};

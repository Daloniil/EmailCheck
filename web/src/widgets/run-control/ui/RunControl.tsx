import { RefreshCw } from "lucide-react";
import type { Run } from "../../../entities/run";
import type { ServiceStatus } from "../../../entities/service-status";
import { Alert, AlertDescription, AlertTitle, Button } from "../../../shared/ui";

const STEPS = [
  { id: "fetching", label: "Получаем письма" },
  { id: "analyzing", label: "Анализируем почту" },
  { id: "notifying", label: "Отправляем в Telegram" },
  { id: "done", label: "Готово" },
] as const;

type StepId = (typeof STEPS)[number]["id"];
type StepState = "pending" | "current" | "done" | "error" | "skipped";

const STATE_LABEL: Record<StepState, string> = {
  pending: "Ожидает",
  current: "Сейчас",
  done: "Готово",
  error: "Ошибка",
  skipped: "Не потребовалось",
};

function stepState(step: StepId, run: Run): StepState {
  const order: StepId[] = ["fetching", "analyzing", "notifying", "done"];
  const current = (run.status === "error" ? run.stage : run.status) as StepId;
  const stepIndex = order.indexOf(step);
  const currentIndex = order.indexOf(current);
  if (run.status === "error" && step === current) return "error";
  if (run.outcome === "empty" && (step === "analyzing" || step === "notifying")) return "skipped";
  if (currentIndex < 0) return "pending";
  if (stepIndex < currentIndex) return "done";
  if (stepIndex === currentIndex) return run.status === "done" ? "done" : "current";
  return "pending";
}

type RunControlProps = {
  status: ServiceStatus | null;
  run: Run | null;
  active: boolean;
  starting: boolean;
  loadError: string | null;
  onStart: () => void;
};

export function RunControl({ status, run, active, starting, loadError, onStart }: RunControlProps) {
  const showSteps = active && run !== null;

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <h2 className="sr-only">Проверка почты</h2>
      <div className="flex flex-col gap-1 sm:items-end">
        <StatusDot
          tone={status == null ? "pending" : status.lmstudio ? "ok" : "bad"}
          label={status ? (status.lmstudio ? "Агент на связи" : "Агент не отвечает") : "Проверяем агент"}
        />
        <StatusDot
          tone={status == null ? "pending" : status.telegramConfigured ? "ok" : "warn"}
          label={status ? (status.telegramConfigured ? "Telegram подключён" : "Telegram не подключён") : "Проверяем Telegram"}
        />
      </div>
      {showSteps ? (
        <p className="text-sm font-medium">Идёт проверка</p>
      ) : (
        <Button
          type="button"
          className="w-full shadow-[0_0_24px_-8px_var(--primary)] sm:w-auto"
          onClick={onStart}
          disabled={status === null || starting}
        >
          <RefreshCw data-icon="inline-start" />
          {starting ? "Запускаем" : "Проверить почту"}
        </Button>
      )}
    </div>
  );
}

export function RunNotice({ run, active, loadError }: Pick<RunControlProps, "run" | "active" | "loadError">) {
  return <RunFeedback run={run} showSteps={active && run !== null} loadError={loadError} />;
}

function RunFeedback({
  run,
  showSteps,
  loadError,
}: {
  run: Run | null;
  showSteps: boolean;
  loadError: string | null;
}) {
  const hasNotice = showSteps || loadError || (run && !showSteps && run.status === "error");
  if (!hasNotice) return null;

  return (
    <div className="grid gap-3">
      {showSteps && run ? (
        <ol className="grid gap-2 sm:grid-cols-4" aria-live="polite">
          {STEPS.map((step, index) => {
            const state = stepState(step.id, run);
            return (
              <li
                key={step.id}
                data-state={state}
                className="rounded-lg border bg-card px-3 py-2 data-[state=current]:border-foreground data-[state=done]:border-success data-[state=error]:border-destructive data-[state=pending]:opacity-60"
              >
                <p className="text-xs text-muted-foreground">
                  {index + 1} · {STATE_LABEL[state]}
                </p>
                <p className="text-sm font-medium">{step.label}</p>
              </li>
            );
          })}
        </ol>
      ) : null}

      {showSteps && run?.detail ? <p className="text-sm text-muted-foreground">{run.detail}</p> : null}

      {!showSteps && run?.status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>Проверка остановилась</AlertTitle>
          <AlertDescription>
            <p>{run.error || "Проверка остановилась с ошибкой."}</p>
            {run.detail ? <p>{run.detail}</p> : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {loadError ? (
        <Alert variant="destructive">
          <AlertTitle>Не удалось обновить экран</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

function StatusDot({ tone, label }: { tone: "ok" | "warn" | "bad" | "pending"; label: string }) {
  const dot = {
    ok: "bg-success",
    warn: "bg-muted-foreground",
    bad: "bg-destructive",
    pending: "bg-border",
  }[tone];

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

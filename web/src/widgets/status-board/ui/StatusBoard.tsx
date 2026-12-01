import { useEffect, useState, type ReactNode } from "react";
import { formatAgo, formatExact, lastPassMoment, nextSchedule, type Run } from "../../../entities/run";

type StatusBoardProps = {
  accounts: string[] | null;
  run: Run | null;
  active: boolean;
  ready: boolean;
};

export function StatusBoard({ accounts, run, active, ready }: StatusBoardProps) {
  const now = useNow();
  const upcoming = nextSchedule(now);

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-label="Состояние проверки">
      <div className="grid lg:grid-cols-3">
        <Fact title="Ящики">
          {accounts && accounts.length > 0 ? (
            <ul className="grid gap-1.5">
              {accounts.map((account, index) => (
                <li key={account} className="flex min-w-0 items-baseline gap-2">
                  <span className="font-mono text-xs text-primary tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                  <span className="truncate text-sm font-medium" title={account}>
                    {account}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{ready ? "Ящики не настроены" : "Проверяем ящики"}</p>
          )}
        </Fact>
        <Fact title="Расписание">
          <p className="text-xs text-muted-foreground">Следующий проход</p>
          <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-primary tabular-nums">
            <time dateTime={upcoming.at}>{upcoming.time}</time>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{upcoming.wait}</p>
        </Fact>
        <LastAnalysis run={run} active={active} ready={ready} now={now} />
      </div>
    </section>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-b px-4 py-3 last:border-b-0 lg:border-r lg:border-b-0 lg:last:border-r-0">
      <h2 className="mb-2 text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">{title}</h2>
      {children}
    </div>
  );
}

function LastAnalysis({
  run,
  active,
  ready,
  now,
}: {
  run: Run | null;
  active: boolean;
  ready: boolean;
  now: number;
}) {
  if (!run) {
    return (
      <Fact title="Последний анализ">
        <p className="text-sm text-muted-foreground">{ready ? "Анализа ещё не было" : "Проверяем"}</p>
      </Fact>
    );
  }

  const moment = lastPassMoment(run, active);
  const exact = formatExact(moment);
  const source =
    run.source === "schedule"
      ? "по расписанию"
      : run.source === "telegram"
        ? "из Telegram"
        : run.source === "week"
          ? "за неделю"
          : "по кнопке";
  const failed = !active && run.status === "error";
  const headline = active ? "Сейчас" : failed ? "Остановился" : formatAgo(moment, now);

  return (
    <Fact title="Последний анализ">
      <p className={`text-xl font-semibold tracking-tight ${failed ? "text-destructive" : "text-primary"}`}>{headline}</p>
      <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
        <time dateTime={moment}>{exact}</time>
        {" · "}
        {source}
      </p>
    </Fact>
  );
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

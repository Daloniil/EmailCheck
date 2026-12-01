import { MessageHistory } from "../../../widgets/message-history";
import { RunControl, RunNotice } from "../../../widgets/run-control";
import { StatusBoard } from "../../../widgets/status-board";
import { useDashboard } from "../model/useDashboard";

export function DashboardPage() {
  const dashboard = useDashboard();

  return (
    <div className="min-h-dvh">
      <div className="h-px bg-primary/80" />
      <header className="sticky top-0 z-20 border-b border-primary/20 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h1 className="text-base font-semibold tracking-tight">Почта</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Ответы рекрутеров из подключённых ящиков</p>
          </div>
          <RunControl
            status={dashboard.status}
            run={dashboard.run}
            active={dashboard.active}
            starting={dashboard.starting}
            loadError={dashboard.loadError}
            onStart={dashboard.start}
          />
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-6 sm:px-6">
        <StatusBoard
          accounts={dashboard.status?.accounts ?? null}
          run={dashboard.run}
          active={dashboard.active}
          ready={dashboard.status !== null}
        />
        <RunNotice run={dashboard.run} active={dashboard.active} loadError={dashboard.loadError} />
        <MessageHistory
          messages={dashboard.messages}
          loadError={dashboard.messages === null ? dashboard.loadError : null}
          onRetry={dashboard.refresh}
        />
      </main>
    </div>
  );
}

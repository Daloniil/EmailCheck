import { useCallback, useEffect, useState } from "react";
import { getCurrentRun, type Run } from "../../../entities/run";
import { listMessages, type MailMessage } from "../../../entities/message";
import { getServiceStatus, type ServiceStatus } from "../../../entities/service-status";
import { startCheck } from "../../../features/start-check";

export function useDashboard() {
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [active, setActive] = useState(false);
  const [messages, setMessages] = useState<MailMessage[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [serviceStatus, currentRun, history] = await Promise.all([
        getServiceStatus(),
        getCurrentRun(),
        listMessages(),
      ]);
      setStatus(serviceStatus);
      setRun(currentRun.run);
      setActive(currentRun.active);
      setMessages(history.messages);
      setLoadError(null);
    } catch {
      setLoadError("Нет связи с сервером проверки. Запусти его и обнови страницу.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), active ? 1500 : 8000);
    return () => window.clearInterval(timer);
  }, [active, refresh]);

  const start = useCallback(() => {
    void (async () => {
      setStarting(true);
      setActive(true);
      setRun({
        id: "pending",
        source: "manual",
        status: "fetching",
        stage: "fetching",
        outcome: null,
        detail: "Запускаем проверку",
        error: null,
        startedAt: new Date().toISOString(),
        finishedAt: null,
      });
      try {
        await startCheck();
        await refresh();
      } catch {
        setLoadError("Не удалось запустить проверку.");
      } finally {
        setStarting(false);
      }
    })();
  }, [refresh]);

  return { status, run, active, messages, loadError, starting, start, refresh };
}

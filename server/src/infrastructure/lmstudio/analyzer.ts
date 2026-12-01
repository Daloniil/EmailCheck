import type { Analyzer } from "../../application/ports";
import { settings } from "../../config/settings";
import { parseDecision, type Decision } from "../../domain/decision";
import type { IncomingMail } from "../../domain/mail";

type AgentHealth = {
  lmstudio?: boolean;
  model?: string;
};

async function analyze(mail: IncomingMail): Promise<Decision> {
  let response: Response;
  try {
    response = await fetch(`${settings.agentBaseUrl}/v1/tasks/classify_email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        account: mail.account,
        fromName: mail.fromName,
        fromAddress: mail.fromAddress,
        subject: mail.subject,
        receivedAt: mail.receivedAt ? mail.receivedAt.toISOString() : null,
        body: mail.body,
      }),
      signal: AbortSignal.timeout(200_000),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new Error("Агент не успел разобрать письмо.");
    }
    throw new Error(`Агент недоступен по адресу ${settings.agentBaseUrl}.`);
  }
  const raw = await response.text();
  let payload: { detail?: unknown } = {};
  try {
    payload = JSON.parse(raw) as { detail?: unknown };
  } catch {
    payload = {};
  }
  if (!response.ok) {
    const detail = typeof payload.detail === "string" ? payload.detail : raw.slice(0, 240);
    throw new Error(detail || `Агент ответил ${response.status}`);
  }
  return parseDecision(raw);
}

export const analyzer: Analyzer = {
  analyze,
  async status() {
    try {
      const response = await fetch(`${settings.agentBaseUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!response.ok) return { ok: false, model: "" };
      const body = (await response.json()) as AgentHealth;
      return { ok: body.lmstudio === true, model: body.model || "" };
    } catch {
      return { ok: false, model: "" };
    }
  },
};

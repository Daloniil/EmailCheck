export type Kind = "interview" | "schedule" | "recruiter" | "viewed" | "other";

export type Decision = {
  relevant: boolean;
  kind: Kind;
  company: string | null;
  role: string | null;
  summary: string;
};

const KINDS = new Set<Kind>(["interview", "schedule", "recruiter", "viewed", "other"]);

function clean(value: unknown, limit = 500): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text || text.toLowerCase() === "null" || text === "—") return null;
  return text.slice(0, limit);
}

export function parseDecision(raw: string): Decision {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const start = withoutThink.indexOf("{");
  const end = withoutThink.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Модель не вернула JSON");
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(withoutThink.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    throw new Error("Модель вернула неразборный JSON");
  }

  const relevant = data.relevant === true;
  const parsedKind = typeof data.kind === "string" ? data.kind : "other";
  const kind: Kind = !relevant || !KINDS.has(parsedKind as Kind) ? "other" : (parsedKind as Kind);

  return {
    relevant,
    kind,
    company: clean(data.company),
    role: clean(data.role),
    summary: clean(data.summary, 400) ?? "",
  };
}

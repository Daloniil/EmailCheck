import { ExternalLink } from "lucide-react";
import { decisionLabel, formatWhen, sender, telegramLabel, type MailMessage } from "../../../entities/message";
import { Alert, AlertDescription, AlertTitle, Badge, Button, Skeleton } from "../../../shared/ui";

type MessageHistoryProps = {
  messages: MailMessage[] | null;
  loadError: string | null;
  onRetry: () => void;
};

export function MessageHistory({ messages, loadError, onRetry }: MessageHistoryProps) {
  return (
    <section aria-labelledby="history-heading">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="history-heading" className="text-sm font-semibold">
          История
        </h2>
        {messages ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {messages.length === 0 ? "Пусто" : `${messages.length} писем`}
          </p>
        ) : null}
      </div>
      {messages === null && !loadError ? <HistorySkeleton /> : null}
      {messages === null && loadError ? (
        <Alert variant="destructive">
          <AlertTitle>История не загрузилась</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
          <Button className="mt-3" variant="outline" type="button" onClick={onRetry}>
            Повторить
          </Button>
        </Alert>
      ) : null}
      {messages && messages.length === 0 ? (
        <div className="rounded-xl border bg-card px-4 py-8" role="status">
          <h3 className="text-sm font-medium">Разборов пока нет</h3>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Нажми «Проверить почту». Здесь появятся просмотры отклика, ответы рекрутера, приглашения на собеседование и просьбы выбрать время.
          </p>
        </div>
      ) : null}
      {messages && messages.length > 0 ? <HistoryList messages={messages} /> : null}
    </section>
  );
}

function HistoryList({ messages }: { messages: MailMessage[] }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <ul>
        {messages.map((message) => (
          <li key={message.id} className="border-b border-border last:border-b-0">
            <HistoryRow message={message} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function HistoryRow({ message }: { message: MailMessage }) {
  const when = message.receivedAt ?? message.createdAt;
  const note = message.analysisError || message.summary;
  const from = sender(message);
  const address = message.fromAddress && message.fromName ? message.fromAddress : null;
  const subject = message.subject || "Без темы";
  const className = `grid gap-3 px-4 py-3 transition-colors outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:items-start ${
    message.relevant ? "border-l-2 border-l-primary" : "border-l-2 border-l-transparent"
  }`;
  const body = (
    <>
      <time className="font-mono text-xs text-muted-foreground tabular-nums" dateTime={when}>
        {formatWhen(when)}
      </time>
      <div className="min-w-0">
        <h3 className="text-sm leading-5 font-medium">{subject}</h3>
        <p className="mt-1 truncate text-xs font-medium text-primary" title={message.account}>
          {message.account}
          {message.folder === "SPAM" ? " · Спам" : ""}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {from}
          {address ? ` · ${address}` : ""}
        </p>
        {note ? <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">{note}</p> : null}
      </div>
      <div className="flex flex-col items-start gap-1.5 sm:max-w-48 sm:items-end">
        <div className="flex flex-wrap gap-1.5 sm:justify-end">
          <Badge className="rounded-md" variant={decisionVariant(message)}>
            {decisionLabel(message)}
          </Badge>
          <Badge className="rounded-md" variant={telegramVariant(message)}>
            {telegramLabel(message)}
          </Badge>
        </div>
        {message.gmailUrl ? (
          <span className="inline-flex items-center gap-1 text-xs text-primary">
            {openLabel(message.gmailUrl)}
            <ExternalLink className="size-3" aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </>
  );

  if (!message.gmailUrl) {
    return <article className={className}>{body}</article>;
  }

  return (
    <a
      className={className}
      href={message.gmailUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${openLabel(message.gmailUrl)}: ${subject}`}
    >
      {body}
    </a>
  );
}

function openLabel(url: string): string {
  return url.includes("mail.yahoo.com") ? "Открыть в Yahoo" : "Открыть в Gmail";
}

function decisionVariant(message: MailMessage): "default" | "outline" | "destructive" {
  if (message.analysisError) return "destructive";
  if (!message.relevant) return "outline";
  return "default";
}

function telegramVariant(message: MailMessage): "outline" | "secondary" | "destructive" {
  if (message.telegramSentAt) return "secondary";
  if (message.telegramError) return "destructive";
  return "outline";
}

function HistorySkeleton() {
  return (
    <div className="grid gap-px overflow-hidden rounded-xl border" aria-busy="true" aria-label="Загрузка истории">
      <Skeleton className="h-20 rounded-none" />
      <Skeleton className="h-20 rounded-none" />
      <Skeleton className="h-20 rounded-none" />
      <Skeleton className="h-20 rounded-none" />
    </div>
  );
}

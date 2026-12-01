import type { Decision } from "../domain/decision";
import type { IncomingMail, MailBatch } from "../domain/mail";
import type { NewMessage, Notice, RunOutcome, RunRecord, RunSource, RunStatus, StoredMessage } from "../domain/run";

export interface Mailbox {
  fetch(windowMinutes: number): Promise<MailBatch>;
}

export interface Analyzer {
  analyze(mail: IncomingMail): Promise<Decision>;
  status(): Promise<{ ok: boolean; model: string }>;
}

export interface Notifier {
  isConfigured(): boolean;
  send(notice: Notice): Promise<void>;
}

export interface RunStore {
  insert(source: RunSource): Promise<RunRecord>;
  setStage(id: string, stage: RunStatus, detail?: string): Promise<void>;
  finish(id: string, outcome: RunOutcome, detail: string): Promise<void>;
  fail(id: string, stage: string, error: string): Promise<void>;
  get(id: string): Promise<RunRecord | null>;
  latest(): Promise<RunRecord | null>;
  hasFinished(source: RunSource): Promise<boolean>;
}

export interface MessageStore {
  knownUids(account: string, folder: "INBOX" | "SPAM", uids: number[]): Promise<Set<number>>;
  insert(message: NewMessage): Promise<string>;
  markTelegram(id: string, error: string | null): Promise<void>;
  list(limit: number): Promise<StoredMessage[]>;
}

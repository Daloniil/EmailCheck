import pg from "pg";
import { settings } from "../../config/settings";

export const pool = new pg.Pool({ connectionString: settings.databaseUrl });

const schema = `
CREATE TABLE IF NOT EXISTS runs (
  id uuid PRIMARY KEY,
  source text NOT NULL CHECK (source IN ('manual', 'schedule', 'telegram', 'week')),
  status text NOT NULL CHECK (status IN ('fetching', 'analyzing', 'notifying', 'done', 'error')),
  stage text NOT NULL,
  outcome text CHECK (outcome IN ('ok', 'empty')),
  detail text,
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY,
  run_id uuid NOT NULL REFERENCES runs (id),
  account text NOT NULL,
  imap_uid bigint NOT NULL,
  from_name text,
  from_address text,
  subject text,
  received_at timestamptz,
  relevant boolean NOT NULL,
  kind text NOT NULL,
  company text,
  role text,
  summary text,
  analysis_error text,
  telegram_sent_at timestamptz,
  telegram_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account, imap_uid)
);

CREATE INDEX IF NOT EXISTS messages_created_at_idx ON messages (created_at DESC);

ALTER TABLE messages ADD COLUMN IF NOT EXISTS gmail_thread_id text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS gmail_message_id text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS folder text NOT NULL DEFAULT 'INBOX';
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_account_imap_uid_key;
CREATE UNIQUE INDEX IF NOT EXISTS messages_account_folder_uid_idx ON messages (account, folder, imap_uid);

ALTER TABLE runs DROP CONSTRAINT IF EXISTS runs_source_check;
ALTER TABLE runs ADD CONSTRAINT runs_source_check CHECK (source IN ('manual', 'schedule', 'telegram', 'week'));
`;

export async function initDb(): Promise<void> {
  await pool.query(schema);
}

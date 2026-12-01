import type { MessageStore } from "../../application/ports";
import { mailUrl } from "../../domain/gmail-link";
import type { StoredMessage } from "../../domain/run";
import { pool } from "./client";

function mapMessage(row: {
  id: string;
  run_id: string;
  account: string;
  folder: string;
  from_name: string | null;
  from_address: string | null;
  subject: string | null;
  received_at: Date | null;
  relevant: boolean;
  kind: string;
  company: string | null;
  role: string | null;
  summary: string | null;
  analysis_error: string | null;
  telegram_sent_at: Date | null;
  telegram_error: string | null;
  created_at: Date;
  gmail_thread_id: string | null;
  gmail_message_id: string | null;
}): StoredMessage {
  return {
    id: row.id,
    runId: row.run_id,
    account: row.account,
    folder: row.folder === "SPAM" ? "SPAM" : "INBOX",
    fromName: row.from_name,
    fromAddress: row.from_address,
    subject: row.subject,
    receivedAt: row.received_at ? new Date(row.received_at).toISOString() : null,
    relevant: row.relevant,
    kind: row.kind,
    company: row.company,
    role: row.role,
    summary: row.summary,
    analysisError: row.analysis_error,
    telegramSentAt: row.telegram_sent_at ? new Date(row.telegram_sent_at).toISOString() : null,
    telegramError: row.telegram_error,
    createdAt: new Date(row.created_at).toISOString(),
    gmailUrl: mailUrl(row.account, row.gmail_thread_id, row.gmail_message_id),
  };
}

export const messageStore: MessageStore = {
  async knownUids(account, folder, uids) {
    if (uids.length === 0) return new Set();
    const result = await pool.query(
      `SELECT imap_uid FROM messages WHERE account = $1 AND folder = $2 AND imap_uid = ANY($3::bigint[])`,
      [account, folder, uids],
    );
    return new Set(result.rows.map((row) => Number(row.imap_uid)));
  },

  async insert(message) {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO messages (
         id, run_id, account, folder, imap_uid, from_name, from_address, subject, received_at,
         relevant, kind, company, role, summary, analysis_error, gmail_thread_id, gmail_message_id
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,
         $10,$11,$12,$13,$14,$15,$16,$17
       )
       ON CONFLICT (account, folder, imap_uid) DO NOTHING`,
      [
        id,
        message.runId,
        message.account,
        message.folder,
        message.imapUid,
        message.fromName,
        message.fromAddress,
        message.subject,
        message.receivedAt,
        message.relevant,
        message.kind,
        message.company,
        message.role,
        message.summary,
        message.analysisError,
        message.gmailThreadId,
        message.gmailMessageId,
      ],
    );
    return id;
  },

  async markTelegram(id, error) {
    if (error) {
      await pool.query(`UPDATE messages SET telegram_error = $2 WHERE id = $1`, [id, error]);
      return;
    }
    await pool.query(`UPDATE messages SET telegram_sent_at = now(), telegram_error = NULL WHERE id = $1`, [id]);
  },

  async list(limit) {
    const result = await pool.query(
      `SELECT * FROM messages
         WHERE relevant = true AND kind <> 'other'
         ORDER BY received_at DESC NULLS LAST, created_at DESC
         LIMIT $1`,
      [limit],
    );
    return result.rows.map((row) => mapMessage(row));
  },
};

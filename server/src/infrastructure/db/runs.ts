import type { RunStore } from "../../application/ports";
import type { RunRecord, RunStatus } from "../../domain/run";
import { pool } from "./client";

function mapRun(row: {
  id: string;
  source: RunRecord["source"];
  status: RunStatus;
  stage: string;
  outcome: RunRecord["outcome"];
  detail: string | null;
  error: string | null;
  started_at: Date;
  finished_at: Date | null;
}): RunRecord {
  return {
    id: row.id,
    source: row.source,
    status: row.status,
    stage: row.stage,
    outcome: row.outcome,
    detail: row.detail,
    error: row.error,
    startedAt: new Date(row.started_at).toISOString(),
    finishedAt: row.finished_at ? new Date(row.finished_at).toISOString() : null,
  };
}

export const runStore: RunStore = {
  async insert(source) {
    const id = crypto.randomUUID();
    const result = await pool.query(
      `INSERT INTO runs (id, source, status, stage)
       VALUES ($1, $2, 'fetching', 'fetching')
       RETURNING *`,
      [id, source],
    );
    return mapRun(result.rows[0]);
  },

  async setStage(id, stage, detail) {
    await pool.query(
      `UPDATE runs SET status = $2, stage = $2, detail = COALESCE($3, detail) WHERE id = $1`,
      [id, stage, detail ?? null],
    );
  },

  async finish(id, outcome, detail) {
    await pool.query(
      `UPDATE runs
       SET status = 'done', stage = 'done', outcome = $2, detail = $3, error = NULL, finished_at = now()
       WHERE id = $1`,
      [id, outcome, detail],
    );
  },

  async fail(id, stage, error) {
    await pool.query(
      `UPDATE runs
       SET status = 'error', stage = $2, error = $3, finished_at = now()
       WHERE id = $1 AND status <> 'done'`,
      [id, stage, error],
    );
  },

  async get(id) {
    const result = await pool.query(`SELECT * FROM runs WHERE id = $1`, [id]);
    return result.rows[0] ? mapRun(result.rows[0]) : null;
  },

  async latest() {
    const result = await pool.query(`SELECT * FROM runs ORDER BY started_at DESC LIMIT 1`);
    return result.rows[0] ? mapRun(result.rows[0]) : null;
  },

  async hasFinished(source) {
    const result = await pool.query(`SELECT 1 FROM runs WHERE source = $1 AND status = 'done' LIMIT 1`, [source]);
    return result.rowCount !== null && result.rowCount > 0;
  },
};

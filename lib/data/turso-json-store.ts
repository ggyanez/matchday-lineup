import { createClient, type Client } from "@libsql/client";
import type { JsonDocumentStore } from "./json-store";

/**
 * `JsonDocumentStore` backed by a Turso (libSQL) database: one row per
 * document in `json_documents`, keyed by the same path the other stores
 * use as a file name. Used by the public demo deployment, which needs a
 * writable store of its own that's cheap to reset (Vercel's filesystem
 * isn't persistent, and the demo must never touch the real GitHub data).
 *
 * Writes are optimistic: `version` is bumped on every update, and an
 * update whose version changed underneath it re-reads and re-applies the
 * mutation — the same contract `GithubJsonStore` has with commit SHAs.
 */
const MAX_ATTEMPTS = 5;

let client: Client | null = null;
let tableReady: Promise<unknown> | null = null;

export function getTursoClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("Missing required environment variable: TURSO_DATABASE_URL");
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return client;
}

export const JSON_DOCUMENTS_TABLE = `CREATE TABLE IF NOT EXISTS json_documents (
  path TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
)`;

function ensureTable(): Promise<unknown> {
  tableReady ??= getTursoClient().execute(JSON_DOCUMENTS_TABLE);
  return tableReady;
}

export class TursoJsonStore<T> implements JsonDocumentStore<T> {
  constructor(
    private path: string,
    private defaultValue: T
  ) {}

  private async readWithVersion(): Promise<{ value: T; version: number | null }> {
    await ensureTable();
    const res = await getTursoClient().execute({
      sql: "SELECT body, version FROM json_documents WHERE path = ?",
      args: [this.path],
    });
    const row = res.rows[0];
    if (!row) return { value: this.defaultValue, version: null };
    return { value: JSON.parse(String(row.body)) as T, version: Number(row.version) };
  }

  async read(): Promise<T> {
    return (await this.readWithVersion()).value;
  }

  async update(mutate: (current: T) => T): Promise<T> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const { value, version } = await this.readWithVersion();
      const next = mutate(value);
      const body = JSON.stringify(next);
      const now = new Date().toISOString();
      const res =
        version === null
          ? await getTursoClient().execute({
              sql: `INSERT INTO json_documents (path, body, version, updated_at) VALUES (?, ?, 1, ?)
                    ON CONFLICT(path) DO NOTHING`,
              args: [this.path, body, now],
            })
          : await getTursoClient().execute({
              sql: "UPDATE json_documents SET body = ?, version = version + 1, updated_at = ? WHERE path = ? AND version = ?",
              args: [body, now, this.path, version],
            });
      if (res.rowsAffected === 1) return next;
    }
    throw new Error(`Could not update ${this.path}: too many concurrent writes`);
  }
}

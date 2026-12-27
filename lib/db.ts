/* eslint-disable @typescript-eslint/no-explicit-any */
// Small wrapper around node-postgres. All SQL in the app goes through here.
import { Pool, type PoolClient } from "pg";

// Reuse one pool across hot reloads / serverless invocations.
const g = globalThis as unknown as { _pgPool?: Pool };

export const pool: Pool =
  g._pgPool ??
  (g._pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
  }));

/** Run a query and return all rows. */
export async function query<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const res = await pool.query(text, params as any[]);
  return res.rows as T[];
}

/** Run a query and return the first row (or null). */
export async function one<T = any>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** Run several statements in one transaction. Rolls back if fn throws. */
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// Applies schema additions to an EXISTING database without deleting anything.
// Safe to run more than once. Usage: npm run db:migrate
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const dir = path.dirname(fileURLToPath(import.meta.url));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query(`ALTER TABLE assessments ADD COLUMN IF NOT EXISTS proctored BOOLEAN NOT NULL DEFAULT TRUE`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS proctor_events (
      id         SERIAL PRIMARY KEY,
      attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      type       TEXT NOT NULL,
      detail     TEXT NOT NULL DEFAULT '',
      snapshot   TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_proctor_attempt ON proctor_events(attempt_id)`);
  // demo flags only if the table is still empty
  const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM proctor_events`);
  if (rows[0].n === 0) {
    await client.query(readFileSync(path.join(dir, "..", "db", "demo-proctor.sql"), "utf8"));
  }
  await client.query("COMMIT");
  const after = await client.query(`SELECT COUNT(*)::int AS n FROM proctor_events`);
  console.log("Migration complete. proctor_events rows:", after.rows[0].n);
} catch (e) {
  await client.query("ROLLBACK");
  console.error("Migration failed:", e);
  process.exitCode = 1;
} finally {
  await client.end();
}

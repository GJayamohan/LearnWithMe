import { route, toId, body, HttpError } from "@/lib/api";
import { one } from "@/lib/db";
import { PROCTOR_TYPES } from "@/lib/proctorTypes";

const MAX_EVENTS = 80; // per attempt, so the table cannot be flooded
const MAX_SNAPSHOT_CHARS = 60_000; // about 45 KB JPEG

// POST /api/student/attempts/:id/proctor  { type, detail?, snapshot? }
// The test page reports a suspicious event (left the tab, camera off, ...).
export const POST = route(["student"], async ({ user, params, req }) => {
  const id = toId(params.id);
  const b = await body(req);
  if (!PROCTOR_TYPES[b.type]) throw new HttpError(400, "Unknown event type.");
  const detail = typeof b.detail === "string" ? b.detail.slice(0, 200) : "";
  const snapshot =
    typeof b.snapshot === "string" && b.snapshot.startsWith("data:image/jpeg;base64,") && b.snapshot.length <= MAX_SNAPSHOT_CHARS
      ? b.snapshot
      : null;

  // only for my own attempt, only while it is running, and only up to the cap
  const saved = await one(
    `INSERT INTO proctor_events (attempt_id, type, detail, snapshot)
     SELECT at.id, $3, $4, $5
       FROM attempts at
      WHERE at.id = $1 AND at.student_id = $2 AND at.status = 'in_progress'
        AND (SELECT COUNT(*) FROM proctor_events pe WHERE pe.attempt_id = at.id) < $6
     RETURNING id`,
    [id, user.id, b.type, detail, snapshot, MAX_EVENTS],
  );
  const total = await one(
    `SELECT COUNT(*)::int AS n FROM proctor_events pe JOIN attempts at ON at.id = pe.attempt_id
      WHERE pe.attempt_id = $1 AND at.student_id = $2`,
    [id, user.id],
  );
  return { recorded: Boolean(saved), flags: total.n };
});

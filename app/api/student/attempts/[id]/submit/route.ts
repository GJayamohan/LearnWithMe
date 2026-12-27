import { route, toId, HttpError } from "@/lib/api";
import { one, tx } from "@/lib/db";
import { finalizeAttempt } from "@/lib/grading";

// POST /api/student/attempts/:id/submit
// Grades the attempt. A second submit (double click, second tab, replayed
// request) gets 409 because finalizeAttempt only succeeds once.
export const POST = route(["student"], async ({ user, params }) => {
  const id = toId(params.id);
  const attempt = await one(
    `SELECT id, (deadline_at < now()) AS expired FROM attempts WHERE id = $1 AND student_id = $2`,
    [id, user.id],
  );
  if (!attempt) throw new HttpError(404, "Attempt not found.");
  const done = await tx((c) => finalizeAttempt(c, id, attempt.expired));
  if (!done) throw new HttpError(409, "This assessment has already been submitted.");
  return { ok: true, attemptId: id };
});

import bcrypt from "bcryptjs";
import { route, body, HttpError } from "@/lib/api";
import { one, query } from "@/lib/db";

const DEMO_ACCOUNTS = ["admin@studylab.test", "instructor@studylab.test", "student@studylab.test"];

// POST /api/auth/password  { currentPassword, newPassword }  change own password
export const POST = route(["admin", "instructor", "student"], async ({ req, user }) => {
  // The three shared demo logins are published in the README; keep them usable for everyone.
  if (DEMO_ACCOUNTS.includes(user.email)) {
    throw new HttpError(403, "Password changes are switched off for the shared demo accounts.");
  }
  const b = await body(req);
  const current = String(b.currentPassword ?? "");
  const next = String(b.newPassword ?? "");
  if (next.length < 6) throw new HttpError(400, "The new password must be at least 6 characters.");
  const row = await one(`SELECT password_hash FROM users WHERE id = $1`, [user.id]);
  if (!row || !bcrypt.compareSync(current, row.password_hash)) {
    throw new HttpError(400, "The current password is incorrect.");
  }
  await query(`UPDATE users SET password_hash = $2 WHERE id = $1`, [user.id, bcrypt.hashSync(next, 10)]);
  return { ok: true };
});

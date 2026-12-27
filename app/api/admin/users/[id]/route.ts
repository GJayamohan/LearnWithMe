import bcrypt from "bcryptjs";
import { route, body, str, toId, HttpError } from "@/lib/api";
import { one, query } from "@/lib/db";

// PATCH /api/admin/users/:id  edit details, reset password, activate/deactivate
export const PATCH = route(["admin"], async ({ req, params, user }) => {
  const id = toId(params.id);
  const b = await body(req);
  const existing = await one(`SELECT * FROM users WHERE id = $1`, [id]);
  if (!existing) throw new HttpError(404, "User not found.");

  const name = b.name !== undefined ? str(b.name, "Name", 100) : existing.name;
  const email = b.email !== undefined ? str(b.email, "Email", 200).toLowerCase() : existing.email;
  const rollNo = b.rollNo !== undefined ? (b.rollNo || null) : existing.roll_no;
  const active = b.active !== undefined ? Boolean(b.active) : existing.active;
  if (id === user.id && !active) throw new HttpError(400, "You cannot deactivate your own account.");
  if (email !== existing.email && (await one(`SELECT 1 FROM users WHERE lower(email) = $1 AND id <> $2`, [email, id]))) {
    throw new HttpError(409, "A user with this email already exists.");
  }
  let hash = existing.password_hash;
  if (b.password) {
    if (String(b.password).length < 6) throw new HttpError(400, "Password must be at least 6 characters.");
    hash = bcrypt.hashSync(String(b.password), 10);
  }
  await query(
    `UPDATE users SET name = $2, email = $3, roll_no = $4, active = $5, password_hash = $6 WHERE id = $1`,
    [id, name, email, rollNo, active, hash],
  );
  return { ok: true };
});

// DELETE /api/admin/users/:id
export const DELETE = route(["admin"], async ({ params, user }) => {
  const id = toId(params.id);
  if (id === user.id) throw new HttpError(400, "You cannot delete your own account.");
  const rows = await query(`DELETE FROM users WHERE id = $1 RETURNING id`, [id]);
  if (!rows.length) throw new HttpError(404, "User not found.");
  return { ok: true };
});

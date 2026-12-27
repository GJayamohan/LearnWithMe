import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server";
import { one } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";

// POST /api/auth/login  { email, password }
export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || typeof password !== "string") {
    return Response.json({ error: "Email and password are required." }, { status: 400 });
  }
  const user = await one(
    `SELECT id, name, email, role, password_hash, active FROM users WHERE lower(email) = lower($1)`,
    [email.trim()],
  );
  // Same message for unknown email and wrong password, so emails cannot be probed.
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return Response.json({ error: "Incorrect email or password." }, { status: 401 });
  }
  if (!user.active) {
    return Response.json({ error: "This account has been deactivated." }, { status: 403 });
  }
  const session = { id: user.id, name: user.name, email: user.email, role: user.role };
  await setSessionCookie(session);
  return Response.json({ user: session });
}

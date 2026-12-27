import bcrypt from "bcryptjs";
import { route, body, str, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";

// GET /api/admin/users?q=&role=   search + filter
export const GET = route(["admin"], async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const role = sp.get("role") ?? "";
  const users = await query(
    `SELECT u.id, u.name, u.email, u.role, u.roll_no AS "rollNo", u.active, u.created_at AS "createdAt",
            (SELECT COUNT(*)::int FROM enrollments e WHERE e.student_id = u.id) AS "enrolledCourses",
            (SELECT COUNT(*)::int FROM courses c WHERE c.instructor_id = u.id) AS "taughtCourses",
            (SELECT COUNT(*)::int FROM attempts at WHERE at.student_id = u.id AND at.status = 'submitted') AS attempts,
            (SELECT ROUND(AVG(at.percent), 1)::float FROM attempts at WHERE at.student_id = u.id AND at.status = 'submitted') AS "avgPercent"
       FROM users u
      WHERE ($1 = '' OR u.name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%' OR u.roll_no ILIKE '%' || $1 || '%')
        AND ($2 = '' OR u.role = $2)
      ORDER BY u.role, u.name`,
    [q, role],
  );
  return { users };
});

// POST /api/admin/users  create a student, instructor or admin
export const POST = route(["admin"], async ({ req }) => {
  const b = await body(req);
  const name = str(b.name, "Name", 100);
  const email = str(b.email, "Email", 200).toLowerCase();
  const password = str(b.password, "Password", 100);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  if (password.length < 6) throw new HttpError(400, "Password must be at least 6 characters.");
  if (!["admin", "instructor", "student"].includes(b.role)) throw new HttpError(400, "Choose a role.");
  if (await one(`SELECT 1 FROM users WHERE lower(email) = $1`, [email])) {
    throw new HttpError(409, "A user with this email already exists.");
  }
  const user = await one(
    `INSERT INTO users (name, email, password_hash, role, roll_no)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [name, email, bcrypt.hashSync(password, 10), b.role, b.role === "student" ? (b.rollNo || null) : null],
  );
  return { id: user.id };
});

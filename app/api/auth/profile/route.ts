import { route } from "@/lib/api";
import { one, query } from "@/lib/db";

// GET /api/auth/profile  the logged-in user's own details
export const GET = route(["admin", "instructor", "student"], async ({ user }) => {
  const me = await one(
    `SELECT id, name, email, role, roll_no AS "rollNo", created_at AS "createdAt" FROM users WHERE id = $1`,
    [user.id],
  );
  let courses: unknown[] = [];
  if (user.role === "student") {
    courses = await query(
      `SELECT c.id, c.code, c.title, u.name AS instructor, e.created_at AS "since"
         FROM enrollments e JOIN courses c ON c.id = e.course_id
         LEFT JOIN users u ON u.id = c.instructor_id
        WHERE e.student_id = $1 ORDER BY c.code`,
      [user.id],
    );
  } else if (user.role === "instructor") {
    courses = await query(
      `SELECT c.id, c.code, c.title,
              (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students
         FROM courses c WHERE c.instructor_id = $1 ORDER BY c.code`,
      [user.id],
    );
  }
  return { user: me, courses };
});

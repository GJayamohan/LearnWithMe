import { route, csv } from "@/lib/api";
import { query, one } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";

// GET /api/admin/stats           platform-wide dashboard numbers
// GET /api/admin/stats?format=csv  course report as a CSV download
export const GET = route(["admin"], async ({ req }) => {
  await finalizeExpired();
  const courses = await query(
    `SELECT c.id, c.code, c.title, u.name AS instructor,
            (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students,
            (SELECT COUNT(*)::int FROM assessments a WHERE a.course_id = c.id) AS assessments,
            s.attempts, s."avgPercent", s."passRate"
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS attempts,
                ROUND(AVG(at.percent), 1)::float AS "avgPercent",
                ROUND(100.0 * COUNT(*) FILTER (WHERE at.passed) / NULLIF(COUNT(*), 0), 1)::float AS "passRate"
           FROM attempts at JOIN assessments a ON a.id = at.assessment_id
          WHERE a.course_id = c.id AND at.status = 'submitted'
       ) s ON TRUE
      ORDER BY c.code`,
  );

  if (req.nextUrl.searchParams.get("format") === "csv") {
    return csv(
      "course-report.csv",
      ["Code", "Course", "Instructor", "Students", "Assessments", "Submissions", "Average %", "Pass rate %"],
      courses.map((c) => [c.code, c.title, c.instructor ?? "", c.students, c.assessments, c.attempts, c.avgPercent ?? "", c.passRate ?? ""]),
    );
  }

  const totals = await one(
    `SELECT (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS students,
            (SELECT COUNT(*)::int FROM users WHERE role = 'instructor') AS instructors,
            (SELECT COUNT(*)::int FROM courses) AS courses,
            (SELECT COUNT(*)::int FROM assessments) AS assessments,
            (SELECT COUNT(*)::int FROM attempts WHERE status = 'submitted') AS submissions,
            (SELECT COUNT(DISTINCT attempt_id)::int FROM proctor_events) AS "flaggedAttempts",
            (SELECT ROUND(AVG(percent), 1)::float FROM attempts WHERE status = 'submitted') AS "avgPercent"`,
  );
  const recentUsers = await query(
    `SELECT id, name, email, role, created_at AS "createdAt" FROM users ORDER BY created_at DESC, id DESC LIMIT 6`,
  );
  return { totals, courses, recentUsers };
});

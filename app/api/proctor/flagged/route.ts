import { route, csv } from "@/lib/api";
import { query } from "@/lib/db";
import { PROCTOR_TYPES } from "@/lib/proctorTypes";

// GET /api/proctor/flagged             attempts that have integrity flags
// GET /api/proctor/flagged?format=csv   the same as a CSV report
// Instructor: their own courses. Admin: the whole platform.
export const GET = route(["admin", "instructor"], async ({ user, req }) => {
  const rows = await query(
    `SELECT at.id AS "attemptId", u.id AS "studentId", u.name AS student, u.roll_no AS "rollNo",
            c.code AS "courseCode", a.id AS "assessmentId", a.title AS assessment, ins.name AS instructor,
            at.status, at.percent::float AS percent, at.passed,
            COUNT(pe.id)::int AS flags,
            (SELECT jsonb_object_agg(t.type, t.n) FROM (
               SELECT type, COUNT(*)::int AS n FROM proctor_events WHERE attempt_id = at.id GROUP BY type
             ) t) AS types,
            MAX(pe.created_at) AS "lastEventAt"
       FROM proctor_events pe
       JOIN attempts at ON at.id = pe.attempt_id
       JOIN users u ON u.id = at.student_id
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
       LEFT JOIN users ins ON ins.id = c.instructor_id
      WHERE ($1 = 'admin' OR c.instructor_id = $2)
      GROUP BY at.id, u.id, c.code, a.id, ins.name
      ORDER BY COUNT(pe.id) DESC, MAX(pe.created_at) DESC`,
    [user.role, user.id],
  );
  const list = rows;

  if (req.nextUrl.searchParams.get("format") === "csv") {
    return csv(
      "integrity-report.csv",
      ["Student", "Roll no", "Course", "Assessment", "Flags", "Details", "Score %", "Last event"],
      list.map((r) => [
        r.student, r.rollNo ?? "", r.courseCode, r.assessment, r.flags,
        Object.entries(r.types as Record<string, number>).map(([t, n]) => `${PROCTOR_TYPES[t] ?? t} x${n}`).join("; "),
        r.percent ?? "", r.lastEventAt ? new Date(r.lastEventAt).toISOString() : "",
      ]),
    );
  }
  return {
    attempts: list,
    totals: {
      attempts: list.length,
      flags: list.reduce((n, r) => n + r.flags, 0),
      students: new Set(list.map((r) => r.studentId)).size,
    },
    labels: PROCTOR_TYPES,
  };
});

import { route } from "@/lib/api";
import { query, one } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";
import { topicPerformance } from "@/lib/stats";

// GET /api/instructor/dashboard  numbers for the instructor's own courses
export const GET = route(["instructor"], async ({ user }) => {
  await finalizeExpired();
  const totals = await one(
    `SELECT (SELECT COUNT(*)::int FROM courses WHERE instructor_id = $1) AS courses,
            (SELECT COUNT(DISTINCT e.student_id)::int FROM enrollments e
               JOIN courses c ON c.id = e.course_id WHERE c.instructor_id = $1) AS students,
            (SELECT COUNT(*)::int FROM assessments a
               JOIN courses c ON c.id = a.course_id WHERE c.instructor_id = $1) AS assessments,
            (SELECT COUNT(*)::int FROM questions q
               JOIN courses c ON c.id = q.course_id
              WHERE c.instructor_id = $1 AND q.status = 'draft') AS "pendingReview",
            (SELECT COUNT(DISTINCT pe.attempt_id)::int FROM proctor_events pe
               JOIN attempts at ON at.id = pe.attempt_id
               JOIN assessments a ON a.id = at.assessment_id
               JOIN courses c ON c.id = a.course_id WHERE c.instructor_id = $1) AS "flaggedAttempts",
            s.submissions, s."avgPercent", s."passRate"
       FROM (SELECT COUNT(*)::int AS submissions,
                    ROUND(AVG(at.percent), 1)::float AS "avgPercent",
                    ROUND(100.0 * COUNT(*) FILTER (WHERE at.passed) / NULLIF(COUNT(*), 0), 1)::float AS "passRate"
               FROM attempts at
               JOIN assessments a ON a.id = at.assessment_id
               JOIN courses c ON c.id = a.course_id
              WHERE c.instructor_id = $1 AND at.status = 'submitted') s`,
    [user.id],
  );

  const topics = await topicPerformance({ instructorId: user.id });

  const assessments = await query(
    `SELECT a.id, a.title, c.code AS "courseCode", a.status, a.results_released AS "resultsReleased",
            COUNT(at.id)::int AS submissions,
            ROUND(AVG(at.percent), 1)::float AS "avgPercent",
            ROUND(100.0 * COUNT(*) FILTER (WHERE at.passed) / NULLIF(COUNT(at.id), 0), 1)::float AS "passRate"
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       LEFT JOIN attempts at ON at.assessment_id = a.id AND at.status = 'submitted'
      WHERE c.instructor_id = $1
      GROUP BY a.id, c.code
      ORDER BY a.created_at DESC`,
    [user.id],
  );

  // students whose average across this instructor's assessments is below 50%
  const atRisk = await query(
    `SELECT u.id, u.name, u.roll_no AS "rollNo",
            COUNT(*)::int AS attempts, ROUND(AVG(at.percent), 1)::float AS "avgPercent"
       FROM attempts at
       JOIN users u ON u.id = at.student_id
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
      WHERE c.instructor_id = $1 AND at.status = 'submitted'
      GROUP BY u.id
     HAVING AVG(at.percent) < 50
      ORDER BY AVG(at.percent)`,
    [user.id],
  );

  const recent = await query(
    `SELECT at.id, u.name AS student, a.title AS assessment, at.percent::float AS percent,
            at.passed, at.submitted_at AS "submittedAt"
       FROM attempts at
       JOIN users u ON u.id = at.student_id
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
      WHERE c.instructor_id = $1 AND at.status = 'submitted'
      ORDER BY at.submitted_at DESC LIMIT 8`,
    [user.id],
  );
  return { totals, topics, assessments, atRisk, recent };
});

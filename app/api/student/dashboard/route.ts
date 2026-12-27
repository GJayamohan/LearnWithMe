import { route } from "@/lib/api";
import { one } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";
import { topicPerformance } from "@/lib/stats";
import { studentAssessments, studentRecommendations } from "@/lib/student";

// GET /api/student/dashboard
export const GET = route(["student"], async ({ user }) => {
  await finalizeExpired();
  const [assessments, courses, avg, topics, recommendations] = await Promise.all([
    studentAssessments(user.id),
    one(`SELECT COUNT(*)::int AS n FROM enrollments WHERE student_id = $1`, [user.id]),
    // average over released results only
    one(
    `SELECT ROUND(AVG(at.percent), 1)::float AS "avgPercent", COUNT(*)::int AS released,
            COUNT(*) FILTER (WHERE at.passed)::int AS passed
       FROM attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = at.student_id
      WHERE at.student_id = $1 AND at.status = 'submitted' AND a.results_released`,
      [user.id],
    ),
    topicPerformance({ studentId: user.id, releasedOnly: true }),
    studentRecommendations(user.id),
  ]);
  return {
    totals: {
      courses: courses.n,
      available: assessments.filter((a) => a.assessmentStatus === "published" && a.attemptStatus !== "submitted").length,
      completed: assessments.filter((a) => a.attemptStatus === "submitted").length,
      avgPercent: avg.avgPercent,
      passed: avg.passed,
      released: avg.released,
    },
    assessments,
    topics,
    recommendations,
  };
});

// Queries shared by several student endpoints.
import { query } from "./db";
import { topicPerformance, WEAK_TOPIC_THRESHOLD } from "./stats";

/**
 * Assessments visible to a student: only from ENROLLED courses, only published
 * or closed ones. Score fields are returned only when results are released.
 */
export async function studentAssessments(studentId: number, courseId = 0) {
  return query(
    `SELECT a.id, a.title, a.description, a.course_id AS "courseId", c.code AS "courseCode",
            a.duration_minutes AS "durationMinutes", a.pass_percent AS "passPercent",
            a.status AS "assessmentStatus", a.results_released AS "resultsReleased", a.proctored,
            (SELECT COUNT(*)::int FROM assessment_questions aq WHERE aq.assessment_id = a.id) AS questions,
            at.id AS "attemptId",
            COALESCE(at.status, 'not_started') AS "attemptStatus",
            at.submitted_at AS "submittedAt",
            CASE WHEN a.results_released THEN at.score END AS score,
            CASE WHEN a.results_released THEN at.total END AS total,
            CASE WHEN a.results_released THEN at.percent::float END AS percent,
            CASE WHEN a.results_released THEN at.passed END AS passed
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       JOIN enrollments e ON e.course_id = c.id AND e.student_id = $1
       LEFT JOIN attempts at ON at.assessment_id = a.id AND at.student_id = $1
      WHERE a.status IN ('published', 'closed')
        AND ($2 = 0 OR a.course_id = $2)
      ORDER BY a.created_at DESC`,
    [studentId, courseId],
  );
}

/**
 * Business rule: a student scoring below 50% in a topic gets learning
 * recommendations. They are computed live from graded answers (released
 * results only) and point at that topic's learning materials.
 */
export async function studentRecommendations(studentId: number) {
  const weak = (await topicPerformance({ studentId, releasedOnly: true })).filter(
    (t) => t.percent < WEAK_TOPIC_THRESHOLD,
  );
  if (!weak.length) return [];
  const topicIds = weak.map((t) => t.topicId);
  const materials = await query(
    `SELECT id, title, kind, url, topic_id AS "topicId" FROM materials
      WHERE topic_id = ANY($1::int[]) ORDER BY created_at`,
    [topicIds],
  );
  const tips = await query(
    `SELECT topic_id AS "topicId", tip FROM recommendation_tips
      WHERE student_id = $1 AND topic_id = ANY($2::int[])`,
    [studentId, topicIds],
  );
  return weak.map((t) => ({
    ...t,
    message:
      `You scored ${t.percent}% in ${t.topic} (${t.correct} of ${t.total} questions correct). ` +
      `Revise the material below and try the practice questions again.`,
    materials: materials.filter((m) => m.topicId === t.topicId),
    aiTip: tips.find((x) => x.topicId === t.topicId)?.tip ?? null,
  }));
}

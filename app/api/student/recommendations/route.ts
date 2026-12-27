import { route } from "@/lib/api";
import { query } from "@/lib/db";
import { generateStudyTips } from "@/lib/ai";
import { studentRecommendations } from "@/lib/student";

export const maxDuration = 60;

// GET /api/student/recommendations  weak topics (< 50%) with materials to revise
export const GET = route(["student"], async ({ user }) => {
  return { recommendations: await studentRecommendations(user.id) };
});

// POST /api/student/recommendations  ask the AI for a study tip for every weak
// topic that does not have one yet. Tips are cached in recommendation_tips.
export const POST = route(["student"], async ({ user }) => {
  const recs = await studentRecommendations(user.id);
  const missing = recs.filter((r) => !r.aiTip);
  if (missing.length) {
    // questions the student got wrong in those topics give the AI some context
    const missed = await query<{ topicId: number; text: string }>(
      `SELECT q.topic_id AS "topicId", q.text
         FROM attempts at
         JOIN assessments a ON a.id = at.assessment_id AND a.results_released
         JOIN assessment_questions aq ON aq.assessment_id = a.id
         JOIN questions q ON q.id = aq.question_id
         LEFT JOIN answers an ON an.attempt_id = at.id AND an.question_id = q.id
        WHERE at.student_id = $1 AND at.status = 'submitted'
          AND q.topic_id = ANY($2::int[]) AND COALESCE(an.is_correct, FALSE) = FALSE`,
      [user.id, missing.map((m) => m.topicId)],
    );
    const tips = await generateStudyTips(
      missing.map((m) => ({
        topicId: m.topicId,
        course: m.courseTitle,
        topic: m.topic,
        percent: m.percent,
        missed: missed.filter((x) => x.topicId === m.topicId).map((x) => x.text),
      })),
    );
    for (const m of missing) {
      if (!tips[m.topicId]) continue;
      await query(
        `INSERT INTO recommendation_tips (student_id, topic_id, tip) VALUES ($1, $2, $3)
         ON CONFLICT (student_id, topic_id) DO UPDATE SET tip = EXCLUDED.tip, created_at = now()`,
        [user.id, m.topicId, tips[m.topicId]],
      );
    }
  }
  return { recommendations: await studentRecommendations(user.id) };
});

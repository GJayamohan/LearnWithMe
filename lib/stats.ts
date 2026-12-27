// Performance statistics. Everything here is calculated with SQL from the
// attempts/answers tables; nothing is hard-coded or stored separately.
import { query } from "./db";

export type TopicStat = {
  topicId: number;
  topic: string;
  courseId: number;
  courseCode: string;
  courseTitle: string;
  total: number; // questions faced in this topic
  correct: number; // answered correctly
  percent: number;
};

/**
 * Topic-wise performance: for every topic, how many of the questions that
 * appeared in submitted attempts were answered correctly.
 * Unanswered questions count as wrong (LEFT JOIN answers).
 */
export async function topicPerformance(opts: {
  studentId?: number;
  courseId?: number;
  instructorId?: number;
  releasedOnly?: boolean; // students only see released results
}): Promise<TopicStat[]> {
  const where = ["at.status = 'submitted'"];
  const params: unknown[] = [];
  let enrollJoin = "";
  if (opts.studentId) {
    params.push(opts.studentId);
    where.push(`at.student_id = $${params.length}`);
    // only courses the student is still enrolled in
    enrollJoin = "JOIN enrollments e ON e.course_id = c.id AND e.student_id = at.student_id";
  }
  if (opts.courseId) {
    params.push(opts.courseId);
    where.push(`c.id = $${params.length}`);
  }
  if (opts.instructorId) {
    params.push(opts.instructorId);
    where.push(`c.instructor_id = $${params.length}`);
  }
  if (opts.releasedOnly) where.push("a.results_released");

  return query<TopicStat>(
    `SELECT t.id AS "topicId", t.name AS topic,
            c.id AS "courseId", c.code AS "courseCode", c.title AS "courseTitle",
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE an.is_correct)::int AS correct,
            ROUND(100.0 * COUNT(*) FILTER (WHERE an.is_correct) / COUNT(*), 1)::float AS percent
       FROM attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
       ${enrollJoin}
       JOIN assessment_questions aq ON aq.assessment_id = a.id
       JOIN questions q ON q.id = aq.question_id
       JOIN topics t ON t.id = q.topic_id
       LEFT JOIN answers an ON an.attempt_id = at.id AND an.question_id = q.id
      WHERE ${where.join(" AND ")}
      GROUP BY t.id, t.name, c.id, c.code, c.title
      ORDER BY c.code, t.id`,
    params,
  );
}

/** Business rule: below this topic score a student gets a recommendation. */
export const WEAK_TOPIC_THRESHOLD = 50;

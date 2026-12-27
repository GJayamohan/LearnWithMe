import { route, toId, ownCourse } from "@/lib/api";
import { query } from "@/lib/db";

// GET /api/instructor/courses/:id  topics, materials and student roster of one course
export const GET = route(["instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  const course = await ownCourse(user, id);
  const topics = await query(
    `SELECT t.id, t.name,
            (SELECT COUNT(*)::int FROM questions q WHERE q.topic_id = t.id AND q.status = 'approved') AS questions,
            (SELECT COUNT(*)::int FROM materials m WHERE m.topic_id = t.id) AS materials
       FROM topics t WHERE t.course_id = $1 ORDER BY t.id`,
    [id],
  );
  // file_data is deliberately not selected: files are downloaded separately
  const materials = await query(
    `SELECT m.id, m.title, m.kind, m.content, m.url, m.file_name AS "fileName",
            m.topic_id AS "topicId", t.name AS topic, m.created_at AS "createdAt"
       FROM materials m LEFT JOIN topics t ON t.id = m.topic_id
      WHERE m.course_id = $1 ORDER BY m.created_at DESC`,
    [id],
  );
  const students = await query(
    `SELECT u.id, u.name, u.email, u.roll_no AS "rollNo",
            COUNT(at.id)::int AS attempts,
            ROUND(AVG(at.percent), 1)::float AS "avgPercent",
            COUNT(at.id) FILTER (WHERE at.passed)::int AS passed,
            MAX(at.percent)::float AS "bestPercent",
            MAX(at.submitted_at) AS "lastSubmittedAt"
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       LEFT JOIN attempts at ON at.student_id = u.id AND at.status = 'submitted'
            AND at.assessment_id IN (SELECT id FROM assessments WHERE course_id = $1)
      WHERE e.course_id = $1
      GROUP BY u.id ORDER BY u.name`,
    [id],
  );
  return {
    course: { id: course.id, code: course.code, title: course.title, description: course.description },
    topics,
    materials,
    students,
  };
});

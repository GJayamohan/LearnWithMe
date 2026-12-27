import { route, toId, enrolledCourse } from "@/lib/api";
import { query, one } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";
import { studentAssessments } from "@/lib/student";

// GET /api/student/courses/:id  materials + assessments of an enrolled course
export const GET = route(["student"], async ({ user, params }) => {
  await finalizeExpired();
  const id = toId(params.id);
  const course = await enrolledCourse(user, id); // 404 if not enrolled
  const instructor = await one(`SELECT name FROM users WHERE id = $1`, [course.instructor_id]);
  const materials = await query(
    `SELECT m.id, m.title, m.kind, m.content, m.url, m.file_name AS "fileName",
            t.name AS topic, m.created_at AS "createdAt"
       FROM materials m LEFT JOIN topics t ON t.id = m.topic_id
      WHERE m.course_id = $1 ORDER BY t.id NULLS LAST, m.created_at`,
    [id],
  );
  return {
    course: { id: course.id, code: course.code, title: course.title, description: course.description, instructor: instructor?.name ?? null },
    materials,
    assessments: await studentAssessments(user.id, id),
  };
});

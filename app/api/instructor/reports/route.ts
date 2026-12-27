import { route, toId, ownCourse, csv } from "@/lib/api";
import { query } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";
import { topicPerformance } from "@/lib/stats";

// GET /api/instructor/reports?courseId=            course report: topic-wise + student-wise performance
// GET /api/instructor/reports?courseId=&format=csv  student x topic matrix as CSV
export const GET = route(["instructor"], async ({ user, req }) => {
  await finalizeExpired();
  const courseId = toId(req.nextUrl.searchParams.get("courseId"), "course");
  const course = await ownCourse(user, courseId);

  const topics = await topicPerformance({ courseId });

  // one row per student per topic
  const cells = await query(
    `SELECT u.id AS "studentId", t.id AS "topicId",
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE an.is_correct)::int AS correct
       FROM attempts at
       JOIN users u ON u.id = at.student_id
       JOIN assessments a ON a.id = at.assessment_id
       JOIN assessment_questions aq ON aq.assessment_id = a.id
       JOIN questions q ON q.id = aq.question_id
       JOIN topics t ON t.id = q.topic_id
       LEFT JOIN answers an ON an.attempt_id = at.id AND an.question_id = q.id
      WHERE a.course_id = $1 AND at.status = 'submitted'
      GROUP BY u.id, t.id`,
    [courseId],
  );

  const students = await query(
    `SELECT u.id, u.name, u.roll_no AS "rollNo",
            COUNT(at.id)::int AS attempts,
            ROUND(AVG(at.percent), 1)::float AS "avgPercent",
            COUNT(*) FILTER (WHERE at.passed)::int AS passed
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       LEFT JOIN attempts at ON at.student_id = u.id AND at.status = 'submitted'
            AND at.assessment_id IN (SELECT id FROM assessments WHERE course_id = $1)
      WHERE e.course_id = $1
      GROUP BY u.id ORDER BY u.name`,
    [courseId],
  );

  const topicList = await query<{ id: number; name: string }>(
    `SELECT id, name FROM topics WHERE course_id = $1 ORDER BY id`, [courseId],
  );

  // matrix[studentId][topicId] = percent
  const matrix: Record<number, Record<number, number>> = {};
  for (const c of cells) {
    (matrix[c.studentId] ??= {})[c.topicId] = Math.round((1000 * c.correct) / c.total) / 10;
  }

  if (req.nextUrl.searchParams.get("format") === "csv") {
    return csv(
      `${course.code}-performance-report.csv`,
      ["Roll no", "Student", "Assessments taken", "Average %", ...topicList.map((t) => `${t.name} %`)],
      students.map((s) => [
        s.rollNo ?? "", s.name, s.attempts, s.avgPercent ?? "",
        ...topicList.map((t) => matrix[s.id]?.[t.id] ?? ""),
      ]),
    );
  }
  return {
    course: { id: course.id, code: course.code, title: course.title },
    topics,
    topicList,
    students,
    matrix,
  };
});

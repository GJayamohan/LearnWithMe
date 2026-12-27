import { route, body, HttpError } from "@/lib/api";
import { one, query } from "@/lib/db";
import { generateChatReply } from "@/lib/ai";
import { topicPerformance } from "@/lib/stats";
import { studentAssessments, studentRecommendations } from "@/lib/student";
import type { Session } from "@/lib/auth";

export const maxDuration = 60;

type Msg = { role: "user" | "assistant"; text: string };

/**
 * Facts about the logged-in user, read from the database, that the assistant
 * may use. Each role only gets data it is already allowed to see in the app.
 */
async function buildContext(user: Session): Promise<string> {
  if (user.role === "student") {
    const [assessments, topics, recs, courses] = await Promise.all([
      studentAssessments(user.id),
      topicPerformance({ studentId: user.id, releasedOnly: true }),
      studentRecommendations(user.id),
      query(
        `SELECT c.code, c.title FROM courses c JOIN enrollments e ON e.course_id = c.id AND e.student_id = $1 ORDER BY c.code`,
        [user.id],
      ),
    ]);
    return [
      `Enrolled courses: ${courses.map((c) => `${c.code} ${c.title}`).join("; ") || "none"}`,
      `Topic scores (released results): ${topics.map((t) => `${t.courseCode} ${t.topic} ${t.percent}%`).join("; ") || "none yet"}`,
      `Weak topics (below 50%) and their study materials: ${
        recs.map((r) => `${r.topic} (${r.percent}%) -> ${r.materials.map((m) => m.title).join(", ") || "no materials"}`).join("; ") || "none"
      }`,
      `Assessments: ${
        assessments
          .map((a) => {
            const state =
              a.attemptStatus === "submitted"
                ? a.resultsReleased ? `scored ${a.percent}% (${a.passed ? "pass" : "fail"})` : "submitted, results not released yet"
                : a.assessmentStatus === "closed" ? "closed, not attempted" : "open, not attempted yet";
            return `${a.courseCode} "${a.title}" (${a.questions} questions, ${a.durationMinutes} min): ${state}`;
          })
          .join("; ") || "none"
      }`,
    ].join("\n");
  }

  if (user.role === "instructor") {
    const [courses, topics, pending, assessments] = await Promise.all([
      query(
        `SELECT c.code, c.title, (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students
           FROM courses c WHERE c.instructor_id = $1 ORDER BY c.code`,
        [user.id],
      ),
      topicPerformance({ instructorId: user.id }),
      one(
        `SELECT COUNT(*)::int AS n FROM questions q JOIN courses c ON c.id = q.course_id
          WHERE c.instructor_id = $1 AND q.status = 'draft'`,
        [user.id],
      ),
      query(
        `SELECT a.title, c.code, a.status, a.results_released AS released,
                COUNT(at.id)::int AS submissions, ROUND(AVG(at.percent), 1)::float AS avg
           FROM assessments a JOIN courses c ON c.id = a.course_id
           LEFT JOIN attempts at ON at.assessment_id = a.id AND at.status = 'submitted'
          WHERE c.instructor_id = $1 GROUP BY a.id, c.code ORDER BY a.created_at DESC`,
        [user.id],
      ),
    ]);
    return [
      `Courses taught: ${courses.map((c) => `${c.code} ${c.title} (${c.students} students)`).join("; ") || "none"}`,
      `Class topic scores: ${topics.map((t) => `${t.courseCode} ${t.topic} ${t.percent}%`).join("; ") || "none yet"}`,
      `AI draft questions waiting for review: ${pending.n}`,
      `Assessments: ${assessments.map((a) => `${a.code} "${a.title}" ${a.status}, results ${a.released ? "released" : "hidden"}, ${a.submissions} submissions, average ${a.avg ?? "-"}%`).join("; ") || "none"}`,
    ].join("\n");
  }

  const [totals, courses] = await Promise.all([
    one(
      `SELECT (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS students,
              (SELECT COUNT(*)::int FROM users WHERE role = 'instructor') AS instructors,
              (SELECT COUNT(*)::int FROM courses) AS courses,
              (SELECT COUNT(*)::int FROM attempts WHERE status = 'submitted') AS submissions`,
    ),
    query(
      `SELECT c.code, c.title, u.name AS instructor,
              (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students,
              (SELECT ROUND(AVG(at.percent), 1)::float FROM attempts at JOIN assessments a ON a.id = at.assessment_id
                WHERE a.course_id = c.id AND at.status = 'submitted') AS avg
         FROM courses c LEFT JOIN users u ON u.id = c.instructor_id ORDER BY c.code`,
    ),
  ]);
  return [
    `Platform totals: ${totals.students} students, ${totals.instructors} instructors, ${totals.courses} courses, ${totals.submissions} submissions`,
    `Courses: ${courses.map((c) => `${c.code} ${c.title}, instructor ${c.instructor ?? "unassigned"}, ${c.students} students, average ${c.avg ?? "-"}%`).join("; ")}`,
  ].join("\n");
}

const HOW_TO: Record<string, string> = {
  student:
    "My courses: read learning materials. Assessments: start or resume timed tests (one attempt each; the timer keeps running on refresh). " +
    "Scores and correct answers appear only after the instructor releases results. Performance: topic-wise scores. " +
    "Recommendations: topics below 50% with materials to revise. My profile: change password.",
  instructor:
    "Courses & materials: add topics, notes, links or files. Question bank & AI: 'Generate with AI' creates draft questions from a topic, " +
    "difficulty or a material; drafts must be approved before use. Assessments: create a test, pick approved questions, set duration and pass mark, " +
    "publish, then 'Release results'. Reports: topic-wise and student-wise performance with CSV export.",
  admin:
    "Users: add, edit, deactivate or delete students, instructors and admins. Courses: create courses, assign an instructor and use " +
    "'Enrol students'. Dashboard: platform totals and a CSV course report.",
};

// POST /api/chat  { messages: [{ role, text }] }  ->  { reply }
export const POST = route(["admin", "instructor", "student"], async ({ req, user }) => {
  const b = await body(req);
  const raw: Msg[] = Array.isArray(b.messages) ? b.messages : [];
  const history = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    .slice(-10) // only the recent conversation is sent to the model
    .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") throw new HttpError(400, "Type a question first.");

  // Exam integrity: no AI help while the student has a test running.
  if (user.role === "student") {
    const running = await one(
      `SELECT 1 FROM attempts WHERE student_id = $1 AND status = 'in_progress' AND deadline_at > now()`,
      [user.id],
    );
    if (running) {
      return { reply: "The assistant is switched off while you have an assessment in progress. Finish and submit your test, then ask me again." };
    }
  }

  const system =
    `You are the Learn with me Assistant, the helper inside "Learn with me", a learning and assessment platform. ` +
    `You are talking to ${user.name}, whose role is ${user.role}.\n` +
    `Help with two things: (1) using the platform and understanding the user's own data below, (2) explaining study concepts clearly with short examples.\n` +
    `Rules: answer in plain text without markdown symbols; keep answers under 150 words unless asked for more; ` +
    `use only the data below for facts about the user and say so when something is not in it; never invent scores; ` +
    `you cannot perform actions, only explain where to do them; ` +
    (user.role === "student"
      ? `if the user pastes what looks like a live test question, explain the concept instead of giving the option letter. `
      : ``) +
    `Politely decline anything unrelated to learning or this platform.\n\n` +
    `HOW THE PLATFORM WORKS FOR THIS ROLE:\n${HOW_TO[user.role]}\n\n` +
    `DATA FOR THIS USER (from the database):\n${await buildContext(user)}`;

  return { reply: await generateChatReply(history, system) };
});

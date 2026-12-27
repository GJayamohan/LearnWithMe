// Resets the database and loads fictional demonstration data.
// Usage: npm run db:seed   (reads DATABASE_URL from .env)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import bcrypt from "bcryptjs";
import {
  PASSWORDS, admins, instructors, students, courses, aiDrafts, assessments, demoStudentSkill, demoTips,
} from "./seed-data.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

// Small seeded random generator so every seed run produces the same data.
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261227);

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const q = async (text, params = []) => (await client.query(text, params)).rows;

try {
  await client.query("BEGIN");
  await client.query(readFileSync(path.join(dir, "..", "db", "schema.sql"), "utf8"));

  // ---- users ----
  const addUser = async (u, role, roll = null) =>
    (await q(
      `INSERT INTO users (name, email, password_hash, role, roll_no, created_at)
       VALUES ($1, $2, $3, $4, $5, now() - interval '40 days') RETURNING id`,
      [u.name, u.email, bcrypt.hashSync(PASSWORDS[role], 10), role, roll],
    ))[0].id;

  for (const a of admins) await addUser(a, "admin");
  const instructorIds = [];
  for (const i of instructors) instructorIds.push(await addUser(i, "instructor"));
  const studentIds = [];
  for (const s of students) studentIds.push(await addUser(s, "student", s.roll));

  // ---- courses, topics, materials, questions ----
  const courseIds = {};          // code -> id
  const topicIds = {};           // "CODE|Topic" -> id
  const topicQuestions = {};     // "CODE|Topic" -> [{id, correct}]
  for (const c of courses) {
    const teacher = instructorIds[c.instructor];
    const courseId = (await q(
      `INSERT INTO courses (code, title, description, instructor_id, created_at)
       VALUES ($1, $2, $3, $4, now() - interval '35 days') RETURNING id`,
      [c.code, c.title, c.description, teacher],
    ))[0].id;
    courseIds[c.code] = courseId;

    for (const s of c.students) {
      await q(`INSERT INTO enrollments (course_id, student_id) VALUES ($1, $2)`, [courseId, studentIds[s]]);
    }

    for (const t of c.topics) {
      const key = `${c.code}|${t.name}`;
      const topicId = (await q(
        `INSERT INTO topics (course_id, name) VALUES ($1, $2) RETURNING id`, [courseId, t.name],
      ))[0].id;
      topicIds[key] = topicId;

      await q(
        `INSERT INTO materials (course_id, topic_id, title, kind, content, created_by, created_at)
         VALUES ($1, $2, $3, 'text', $4, $5, now() - interval '30 days')`,
        [courseId, topicId, t.material.title, t.material.content, teacher],
      );
      if (t.link) {
        await q(
          `INSERT INTO materials (course_id, topic_id, title, kind, url, created_by, created_at)
           VALUES ($1, $2, $3, 'link', $4, $5, now() - interval '29 days')`,
          [courseId, topicId, t.link.title, t.link.url, teacher],
        );
      }

      topicQuestions[key] = [];
      for (const [difficulty, text, options, correct, explanation] of t.questions) {
        const id = (await q(
          `INSERT INTO questions (course_id, topic_id, text, options, correct_index, explanation,
                                  difficulty, source, status, created_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', 'approved', $8, now() - interval '28 days') RETURNING id`,
          [courseId, topicId, text, JSON.stringify(options), correct, explanation, difficulty, teacher],
        ))[0].id;
        topicQuestions[key].push({ id, correct });
      }
    }
  }

  // ---- AI drafts waiting for review ----
  for (const [difficulty, text, options, correct, explanation, status] of aiDrafts) {
    await q(
      `INSERT INTO questions (course_id, topic_id, text, options, correct_index, explanation,
                              difficulty, source, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ai', $8, $9)`,
      [courseIds.CS101, topicIds["CS101|React Fundamentals"], text, JSON.stringify(options),
       correct, explanation, difficulty, status, instructorIds[0]],
    );
  }

  // ---- assessments and completed attempts ----
  for (const a of assessments) {
    const course = courses.find((c) => c.code === a.course);
    const assessmentId = (await q(
      `INSERT INTO assessments (course_id, title, description, duration_minutes, pass_percent,
                                status, results_released, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() - ($9 || ' days')::interval - interval '1 day')
       RETURNING id`,
      [courseIds[a.course], a.title, a.description, a.duration, a.pass, a.status, a.released,
       instructorIds[course.instructor], a.daysAgo],
    ))[0].id;

    // pick questions: the first `perTopic` questions of each listed topic
    const picked = []; // {id, correct, topicKey, indexInTopic}
    for (const ti of a.topics) {
      const key = `${a.course}|${course.topics[ti].name}`;
      topicQuestions[key].slice(0, a.perTopic).forEach((qq, i) => picked.push({ ...qq, key, i, n: a.perTopic }));
    }
    for (let p = 0; p < picked.length; p++) {
      await q(`INSERT INTO assessment_questions (assessment_id, question_id, position) VALUES ($1, $2, $3)`,
        [assessmentId, picked[p].id, p]);
    }

    for (const s of a.takers) {
      const minutesUsed = Math.round(a.duration * (0.4 + rand() * 0.5));
      const hoursOffset = Math.round(rand() * 20);
      const attemptId = (await q(
        `INSERT INTO attempts (assessment_id, student_id, started_at, deadline_at, submitted_at, status)
         VALUES ($1, $2,
                 now() - ($3 || ' days')::interval + ($4 || ' hours')::interval,
                 now() - ($3 || ' days')::interval + ($4 || ' hours')::interval + ($5 || ' minutes')::interval,
                 now() - ($3 || ' days')::interval + ($4 || ' hours')::interval + ($6 || ' minutes')::interval,
                 'submitted') RETURNING id`,
        [assessmentId, studentIds[s], a.daysAgo, hoursOffset, a.duration, minutesUsed],
      ))[0].id;

      // each student has a slightly different strength per topic
      const topicSkill = {};
      let score = 0;
      for (const qq of picked) {
        let isCorrect;
        if (s === 0 && demoStudentSkill[qq.key] !== undefined) {
          isCorrect = qq.i < Math.round(demoStudentSkill[qq.key] * qq.n); // fixed pattern for the demo login
        } else {
          topicSkill[qq.key] ??= Math.min(0.97, Math.max(0.12, students[s].base + (rand() - 0.5) * 0.5));
          isCorrect = rand() < topicSkill[qq.key];
        }
        const skipped = !isCorrect && rand() < 0.08;
        const selected = skipped ? null : isCorrect ? qq.correct : (qq.correct + 1 + Math.floor(rand() * 3)) % 4;
        if (isCorrect) score++;
        await q(`INSERT INTO answers (attempt_id, question_id, selected_index, is_correct) VALUES ($1, $2, $3, $4)`,
          [attemptId, qq.id, selected, isCorrect]);
      }
      const percent = Math.round((10000 * score) / picked.length) / 100;
      await q(`UPDATE attempts SET score = $2, total = $3, percent = $4, passed = $5 WHERE id = $1`,
        [attemptId, score, picked.length, percent, percent >= a.pass]);
    }
  }

  // ---- cached AI tips for the demo student's weak topics ----
  for (const [key, tip] of Object.entries(demoTips)) {
    await q(`INSERT INTO recommendation_tips (student_id, topic_id, tip) VALUES ($1, $2, $3)`,
      [studentIds[0], topicIds[key], tip]);
  }

  // ---- demo integrity flags ----
  await client.query(readFileSync(path.join(dir, "..", "db", "demo-proctor.sql"), "utf8"));

  await client.query("COMMIT");
  const counts = await q(`SELECT
    (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM courses) AS courses,
    (SELECT COUNT(*) FROM questions) AS questions, (SELECT COUNT(*) FROM assessments) AS assessments,
    (SELECT COUNT(*) FROM attempts) AS attempts, (SELECT COUNT(*) FROM answers) AS answers`);
  console.log("Seed complete:", counts[0]);
} catch (e) {
  await client.query("ROLLBACK");
  console.error("Seed failed:", e);
  process.exitCode = 1;
} finally {
  await client.end();
}

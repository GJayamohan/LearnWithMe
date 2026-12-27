# Learn with me

**Student Learning and Performance Analytics Platform** — DIGIT IT Internship Technical Assignment (December 2026)

| | |
|---|---|
| **Name** | Gyana Jaya Mohan |
| **Roll number** | 2311CS020086 |
| **Deployed application** | https://ai-study-lab-drab.vercel.app |
| **Demonstration video** | https://drive.google.com/file/d/1kyowg59PGAFQTm7N7_hTZZTHhqLMMQaW/view?usp=sharing |
| **Repository** | https://github.com/GJayamohan/AI-StudyLab |

A full-stack web application where admins manage users and courses, instructors upload learning
materials, generate MCQ questions with AI, build timed assessments and monitor performance, and
students study, take assessments and receive personalised learning recommendations.

## Test login credentials

All accounts are fictional and are created by the seed script. The login page also has one-click
buttons for these three accounts.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@studylab.test` | `Admin@123` |
| Instructor | `instructor@studylab.test` | `Instructor@123` |
| Student | `student@studylab.test` | `Student@123` |

Other seeded users: instructor `vikram.menon@studylab.test` (`Instructor@123`) and nine more
students such as `priya.nair@studylab.test` (`Student@123`).

### Suggested five-minute tour

1. **Student** (Rahul Sharma): the dashboard shows two weak topics (below 50%). Open
   *Recommendations* to see the materials and AI study tip. Open *My courses* — only CS101 and
   CS202 appear (he is not enrolled in CS303). Start *Web Development Final Practice Test*, answer
   a few questions, refresh the page (timer and answers continue), submit. The result page shows
   "submitted" without a score, because results are not released yet.
2. **Instructor** (Dr. Ananya Rao): *Question bank & AI* → *Generate with AI*, then edit, approve
   or reject the drafts. *Assessments* → open the practice test → *Release results*. The student
   can now see the score, the correct answers and updated recommendations. *Reports* has the
   topic-wise class report and CSV export.
3. **Admin**: add or edit users, create courses, assign instructors, enrol students, download the
   course report.

## Technology

| Component | Choice |
|---|---|
| Frontend | Next.js 16 (App Router) with React 19 and TypeScript, Tailwind CSS 4, Recharts |
| Backend | Node.js — Next.js Route Handlers (`app/api/**`), a REST-style JSON API |
| Database | PostgreSQL (Neon), accessed with `pg` and hand-written SQL |
| Authentication | Email + password (bcrypt hashes), JWT session in an httpOnly cookie (`jose`) |
| AI | Google Gemini API (free tier), called only from the server |
| Hosting | Vercel (application) + Neon (database) |

## Architecture

```
Browser (React client pages)
   │  fetch JSON
   ▼
proxy.ts ── redirects by login state / role (convenience only)
   ▼
app/api/**/route.ts ── every handler is wrapped by route([...roles]) in lib/api.ts,
   │                    which verifies the session cookie and the role again
   ├── lib/db.ts        PostgreSQL pool, query helpers, transactions
   ├── lib/grading.ts   automatic grading + auto-submit of expired attempts
   ├── lib/stats.ts     topic-wise performance (SQL aggregation)
   ├── lib/student.ts   student assessment list + recommendations
   └── lib/ai.ts        Gemini calls with model fallback and output validation
   ▼
PostgreSQL (db/schema.sql)
```

Project layout:

```
app/
  login/                 login page
  admin/                 dashboard, users, courses
  instructor/            dashboard, courses, questions, assessments, reports
  student/               dashboard, courses, assessments, start (proctoring check), attempt, results, performance,
                         recommendations, profile
  api/                   backend (auth, admin, instructor, student, materials)
components/              Shell (navigation), ChatWidget (AI assistant), ui kit, charts, shared lists
lib/                     server-side logic (see above)
db/schema.sql            database schema
scripts/seed.mjs         resets the database and loads demo data
proxy.ts                 role-based page redirects
```

### Database design

| Table | Purpose |
|---|---|
| `users` | All accounts; `role` is `admin`, `instructor` or `student` |
| `courses` | A course and its instructor |
| `enrollments` | Which student is in which course (primary key `course_id, student_id`) |
| `topics` | Topics of a course; questions, statistics and recommendations are grouped by topic |
| `materials` | Learning materials: typed notes, links or uploaded files (stored as `BYTEA`) |
| `questions` | MCQ bank: 4 options, correct index, difficulty, `source` (manual/ai), `status` (draft/approved/rejected) |
| `assessments` | Title, duration, pass percentage, `status` (draft/published/closed), `results_released` |
| `assessment_questions` | Questions chosen for an assessment |
| `attempts` | One row per student per assessment, with the server-side `deadline_at`, score and result |
| `answers` | The option a student picked for each question, and whether it was correct |
| `recommendation_tips` | Cache of AI-written study tips per student and topic |
| `proctor_events` | Integrity flags recorded during an attempt: type, detail, webcam snapshot, time |

### How each business rule is enforced

| Rule | Implementation |
|---|---|
| Students can access only their enrolled courses | Every student query joins `enrollments` on the logged-in student id (`enrolledCourse()` in `lib/api.ts`, `studentAssessments()` in `lib/student.ts`). Guessing a course, attempt or file id returns 404. |
| Timers continue after page refresh | `attempts.deadline_at` is set once by the database when the attempt starts. The browser only displays `deadline − now`, using the database clock as reference. Starting again returns the same attempt. Late answers are rejected by the server and expired attempts are graded automatically (`finalizeExpired()`). |
| Duplicate submissions are prevented | `UNIQUE (assessment_id, student_id)` allows one attempt. Submission runs `UPDATE attempts SET status='submitted' … WHERE status='in_progress'` inside a transaction (`lib/grading.ts`); only the first request changes a row, later ones get HTTP 409. |
| Correct answers stay hidden until results are released | The attempt API never selects `correct_index` or `explanation`. The result API returns only "submitted" until `assessments.results_released` is true; scores are also withheld from lists. |
| AI questions need approval before publishing | AI output is saved with `status='draft'`. The assessment API accepts only `approved` questions and re-checks on publish. |
| Statistics come from database records | All dashboard and report numbers are SQL aggregations over `attempts` and `answers` (`lib/stats.ts` and the dashboard routes). Nothing is stored pre-computed. |
| Below 50% in a topic → recommendations | `studentRecommendations()` computes each topic's score from graded answers, selects topics below 50% and attaches that topic's learning materials plus an AI study tip. |

### Proctoring (assessment integrity)

Assessments are proctored by default (the instructor can switch it off per assessment).

- **Before the test** (`/student/start/:id`, `components/ProctorGate.tsx`): the student must allow the
  camera, the microphone and sharing of the **entire screen**. The start button stays disabled
  until all three are on; the attempt and its timer are created only after that.
- **During the test** (`app/student/attempt/[id]/page.tsx`): the browser watches for leaving the
  tab, clicking into another window, stopping the camera, microphone or screen share, copy / cut /
  paste / right-click (which are also blocked), reloading the page and a second display. Each event
  is sent to `POST /api/student/attempts/:id/proctor` with a small webcam picture and stored in
  `proctor_events`. If a stream is stopped or the page is reloaded, the questions are hidden until
  the permissions are given again, while the timer keeps running.
- **Instructor and admin**: an *Integrity* page lists every flagged attempt (searchable, filterable,
  CSV export) with a timeline and the webcam pictures. The instructor sees their own courses, the
  admin sees the whole platform. Flag counts also appear in the assessment results table and on
  both dashboards.
- **Student**: sees a live "proctoring on" indicator with the number of flags, a warning each time
  something is recorded, and a note on the result page.

### AI integration

- **Question generation** (`POST /api/instructor/questions/generate`): the instructor chooses a
  course, topic, difficulty and count, and optionally a learning material. Text notes are sent as
  text; PDF and image uploads are sent to Gemini as inline files. The model must return JSON that
  follows a schema; the server then validates every question (exactly four distinct options, a
  valid correct index) and stores the valid ones as drafts for review.
- **Study tips** (`POST /api/student/recommendations`): for each weak topic the model writes a
  short personalised tip using the topic, the score and the questions the student missed.
- **Learn with me Assistant chatbot** (`POST /api/chat`): a floating chat on every page for all three
  roles. The server adds the user's own data from the database to the prompt (a student's topic
  scores, weak topics and assessments; an instructor's class performance; platform totals for the
  admin), so it can answer questions such as "which topics should I revise first?" as well as
  explain concepts and how to use the platform. It is hidden on the test screen and the API
  refuses to answer while a student has an assessment in progress.
- The API key is read from a server environment variable and never reaches the browser, so
  evaluators do not need their own key.
- Several Gemini models are tried in order with a time limit, so a busy or rate-limited model
  does not break the feature. If all fail, the user sees a clear "try again" message and the rest
  of the application keeps working (recommendations still show materials and a rule-based message).

## Installation and execution

Requirements: Node.js 20 or newer, a PostgreSQL database (a free Neon project works) and a Google
Gemini API key (free at https://aistudio.google.com/apikey).

```bash
git clone https://github.com/GJayamohan/AI-StudyLab.git
cd AI-StudyLab
npm install

# 1. configure
cp .env.example .env        # then fill in DATABASE_URL, GEMINI_API_KEY and JWT_SECRET

# 2. create the tables and load the demo data (this RESETS the database)
npm run db:seed

# (for a database created before proctoring was added: npm run db:migrate adds the
#  new column and table without deleting anything)

# 3. run
npm run dev                 # http://localhost:3000
```

Production build: `npm run build` then `npm start`.

Environment variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `GEMINI_API_KEY` | Google Gemini API key |
| `JWT_SECRET` | Long random string used to sign login sessions |
| `GEMINI_MODELS` | Optional comma-separated list of model names to try, in order |

### Deployment (Vercel)

1. Import the GitHub repository in Vercel (framework: Next.js, no extra settings).
2. Add `DATABASE_URL`, `GEMINI_API_KEY` and `JWT_SECRET` under *Settings → Environment Variables*.
3. Deploy. `vercel.json` runs the functions in Singapore, next to the database.
4. Run `npm run db:seed` once from a local machine against the same `DATABASE_URL`.

## Requirement completion checklist

**User roles**

- [x] Admin: manage students, instructors and courses (create, edit, deactivate, delete, assign instructor, enrol students)
- [x] Instructor: upload learning materials, create assessments, generate AI questions, monitor performance
- [x] Student: access learning materials, attempt assessments, track progress

**Functional requirements**

- [x] User authentication and role-based access
- [x] Course and learning material management (notes, links, file uploads)
- [x] AI-generated questions based on topic, difficulty level or learning material
- [x] Instructor review, editing and approval of AI-generated questions
- [x] Online MCQ assessments with configurable duration and passing marks
- [x] Automatic grading and result generation
- [x] Student and instructor dashboards, topic-wise performance analysis, personalised recommendations
- [x] Search, filtering and reporting (search and filters on users, courses, questions, assessments, materials and reports; CSV exports)

**Business rules**

- [x] Students can access only their enrolled courses
- [x] Assessment timers continue after page refresh
- [x] Duplicate assessment submissions are prevented
- [x] Correct answers remain hidden until results are released
- [x] AI-generated questions must be approved by the instructor before publishing
- [x] Performance statistics are calculated from actual database records
- [x] Students scoring below 50% in a topic receive relevant learning recommendations

**Technology and submission**

- [x] React / Next.js frontend, Node.js backend, PostgreSQL database, AI API, responsive design
- [x] Additional feature: proctored assessments (camera, microphone and screen-share check, cheating detection, integrity reports for instructor and admin)
- [x] Additional features: AI assistant chatbot for all roles, "My profile" page with password change, student assessments overview
- [x] Demonstration data: users for all three roles, 3 courses, 12 topics, 52 questions, 7 assessments, 43 completed attempts
- [x] README with installation and execution instructions, assumptions, limitations and AI usage declaration
- [x] Deployed application URL
- [ ] Demonstration video link (add above)

## Assumptions

- Accounts are created by the admin; there is no public sign-up.
- A course has one instructor. Enrolment is managed by the admin; the instructor sees the roster.
- Each student gets one attempt per assessment.
- An unanswered question counts as wrong. All questions carry one mark.
- "Releasing results" is a per-assessment switch controlled by the instructor. Until then students
  see neither the score nor the correct answers, and unreleased results are not included in the
  student's own statistics or recommendations.
- Topic performance is the share of questions answered correctly in that topic across all of the
  student's graded attempts in the course (not only the latest attempt).
- Once an assessment is published its questions, duration and pass mark are locked, and questions
  used by it cannot be edited, so every student is graded on the same paper.

## Known limitations

- Uploaded files are limited to 3 MB and stored in the database; a production system would use
  object storage.
- AI generation can read text notes, PDF, TXT, MD and image materials. DOCX and PPTX files can be
  uploaded and downloaded but not used as an AI source. Linked web pages are not fetched.
- The AI runs on a free tier with rate limits. When the limit is reached, generation shows a
  "try again in a minute" message.
- A session stays valid until it expires (7 days) even if the admin deactivates the account in
  the meantime; deactivation blocks the next login.
- Proctoring runs in the browser. The camera, microphone and screen are checked to be **on**, and
  a webcam picture is saved with each flag, but video, audio and the screen are not recorded or
  streamed to the instructor, and there is no face or voice recognition. A technical student could
  bypass browser-side checks, so flags are indicators for the instructor to review, not proof.
- Proctored assessments need a laptop or desktop browser, because phones and tablets cannot share
  their screen. The instructor can switch proctoring off for an assessment.
- Questions are not shuffled per student.
- No password reset by email; users change their own password on *My profile* and the admin can
  reset anyone's. Password change is switched off for the three shared demo accounts so that every
  evaluator can keep logging in.
- The chatbot keeps the conversation only in the open browser tab; it is not stored. Its answers
  are AI-generated and can contain mistakes.
- No automated test suite; the business rules were verified manually through the API and the UI.

## AI usage declaration

AI tools were used during development, as permitted by the assignment rules.

- **Claude Code (Anthropic)** was used as a coding assistant to scaffold the project and to help
  write and debug the application code, database schema, seed data and this README.
- **Google Gemini API** is used at runtime inside the application for question generation, study
  tips and the assistant chatbot, as described above.
- The seeded demonstration questions and learning notes are fictional teaching content written
  for this project.

I have reviewed the code and can explain, debug and modify it.

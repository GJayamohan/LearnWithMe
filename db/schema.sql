-- Learn with me database schema (PostgreSQL)
-- Run by scripts/seed.mjs. Drops and recreates everything.

DROP TABLE IF EXISTS proctor_events, recommendation_tips, answers, attempts, assessment_questions,
  assessments, questions, materials, topics, enrollments, courses, users CASCADE;

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin', 'instructor', 'student')),
  roll_no       TEXT,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id            SERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  instructor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A student can see a course only if a row exists here.
CREATE TABLE enrollments (
  course_id  INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);

CREATE TABLE topics (
  id        SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  UNIQUE (course_id, name)
);

-- kind: 'text' (notes typed in), 'link' (external URL) or 'file' (uploaded, stored in file_data)
CREATE TABLE materials (
  id         SERIAL PRIMARY KEY,
  course_id  INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  topic_id   INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  title      TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('text', 'link', 'file')),
  content    TEXT,
  url        TEXT,
  file_name  TEXT,
  file_mime  TEXT,
  file_data  BYTEA,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- status: AI questions start as 'draft' and must be 'approved' by the instructor
-- before they can be used in an assessment.
CREATE TABLE questions (
  id            SERIAL PRIMARY KEY,
  course_id     INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  topic_id      INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  text          TEXT NOT NULL,
  options       JSONB NOT NULL,            -- array of 4 strings
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation   TEXT NOT NULL DEFAULT '',
  difficulty    TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  source        TEXT NOT NULL CHECK (source IN ('manual', 'ai')),
  status        TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'rejected')),
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE assessments (
  id               SERIAL PRIMARY KEY,
  course_id        INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 1 AND 300),
  pass_percent     INTEGER NOT NULL CHECK (pass_percent BETWEEN 1 AND 100),
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
  results_released BOOLEAN NOT NULL DEFAULT FALSE,
  proctored        BOOLEAN NOT NULL DEFAULT TRUE,   -- camera, microphone and screen share required
  created_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE assessment_questions (
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  question_id   INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (assessment_id, question_id)
);

-- One attempt per student per assessment (UNIQUE) = no duplicate submissions.
-- deadline_at is fixed on the server when the attempt starts, so the timer
-- keeps running across page refreshes.
CREATE TABLE attempts (
  id             SERIAL PRIMARY KEY,
  assessment_id  INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  deadline_at    TIMESTAMPTZ NOT NULL,
  submitted_at   TIMESTAMPTZ,
  status         TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  score          INTEGER,
  total          INTEGER,
  percent        NUMERIC(5, 2),
  passed         BOOLEAN,
  auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (assessment_id, student_id)
);

CREATE TABLE answers (
  attempt_id     INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id    INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  selected_index INTEGER CHECK (selected_index BETWEEN 0 AND 3),
  is_correct     BOOLEAN,                  -- filled in when the attempt is graded
  PRIMARY KEY (attempt_id, question_id)
);

-- Cache of AI-written study tips. The recommendations themselves are computed
-- live from answers; only the tip text is stored.
CREATE TABLE recommendation_tips (
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id   INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  tip        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, topic_id)
);

CREATE INDEX idx_questions_course ON questions(course_id, topic_id, status);
CREATE INDEX idx_attempts_student ON attempts(student_id);
CREATE INDEX idx_attempts_assessment ON attempts(assessment_id);
CREATE INDEX idx_materials_course ON materials(course_id);

-- Proctoring: suspicious events recorded while a student takes a test
-- (left the tab, stopped the camera or screen share, tried to copy, ...).
-- snapshot is a small webcam frame (JPEG data URL) taken at that moment.
CREATE TABLE proctor_events (
  id         SERIAL PRIMARY KEY,
  attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  snapshot   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_proctor_attempt ON proctor_events(attempt_id);

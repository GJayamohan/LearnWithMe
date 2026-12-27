-- Fictional integrity flags for a few seeded attempts, so the instructor and
-- admin integrity pages have something to show. Used by seed.mjs and migrate.mjs.
INSERT INTO proctor_events (attempt_id, type, detail, created_at)
SELECT at.id, v.type, v.detail, at.started_at + v.mins * interval '1 minute'
  FROM attempts at
  JOIN users u ON u.id = at.student_id
  JOIN assessments a ON a.id = at.assessment_id
  JOIN (VALUES
    ('karthik.varma@studylab.test', 'Quiz 1: HTML, CSS & JavaScript', 'tab_hidden', 'Left the test tab for 14 seconds', 2),
    ('karthik.varma@studylab.test', 'Quiz 1: HTML, CSS & JavaScript', 'tab_hidden', 'Left the test tab for 31 seconds', 4),
    ('karthik.varma@studylab.test', 'Quiz 1: HTML, CSS & JavaScript', 'copy_attempt', 'Tried to copy text from the test', 5),
    ('karthik.varma@studylab.test', 'Quiz 1: HTML, CSS & JavaScript', 'screen_share_stopped', 'Screen sharing was stopped during the test', 6),
    ('rohan.gupta@studylab.test', 'Quiz 1: HTML, CSS & JavaScript', 'camera_stopped', 'The camera was switched off during the test', 3),
    ('rohan.gupta@studylab.test', 'Quiz 1: HTML, CSS & JavaScript', 'window_blur', 'Clicked outside the test window', 5),
    ('arjun.reddy@studylab.test', 'Normalization & Transactions Quiz', 'tab_hidden', 'Left the test tab for 8 seconds', 3),
    ('aditya.singh@studylab.test', 'Quiz 2: HTTP & React', 'page_reloaded', 'Reloaded or reopened the test page', 4),
    ('aditya.singh@studylab.test', 'Quiz 2: HTTP & React', 'copy_attempt', 'Tried to paste text into the test', 6),
    ('rohan.gupta@studylab.test', 'DSA Midterm Quiz', 'tab_hidden', 'Left the test tab for 52 seconds', 7),
    ('rohan.gupta@studylab.test', 'DSA Midterm Quiz', 'tab_hidden', 'Left the test tab for 19 seconds', 11),
    ('rohan.gupta@studylab.test', 'DSA Midterm Quiz', 'multiple_displays', 'More than one display was connected', 0)
  ) AS v(email, title, type, detail, mins) ON v.email = u.email AND v.title = a.title;

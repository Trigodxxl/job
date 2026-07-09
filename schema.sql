CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  age INTEGER,
  job_applied TEXT,
  desired_salary TEXT,
  resume_key TEXT,
  id_card_key TEXT,
  income_proof_keys TEXT, -- JSON array of R2 keys
  status TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | rejected
  visa_stage TEXT NOT NULL DEFAULT 'not_started', -- not_started | in_progress | approved
  stage_note TEXT,
  reference_code TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_applications_email_code ON applications(email, reference_code);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

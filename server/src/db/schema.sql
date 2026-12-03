CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS schemes (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  ministry TEXT,
  department TEXT,
  level TEXT NOT NULL DEFAULT 'State/ UT',
  state TEXT NOT NULL DEFAULT 'Central',
  categories TEXT[] NOT NULL DEFAULT '{}',
  beneficiary_types TEXT[] NOT NULL DEFAULT '{}',
  application_mode TEXT NOT NULL DEFAULT 'Online',
  benefit_type TEXT NOT NULL DEFAULT 'Financial / Welfare',
  occupation_tags TEXT[] NOT NULL DEFAULT '{}',
  is_student_scheme BOOLEAN NOT NULL DEFAULT FALSE,
  benefits TEXT NOT NULL DEFAULT '',
  eligibility_text TEXT NOT NULL DEFAULT '',
  application_process TEXT NOT NULL DEFAULT '',
  documents_required TEXT[] NOT NULL DEFAULT '{}',
  documents_required_raw TEXT NOT NULL DEFAULT '',
  apply_url TEXT,
  official_url TEXT NOT NULL,
  eligibility_age_min INTEGER,
  eligibility_age_max INTEGER,
  eligibility_gender TEXT NOT NULL DEFAULT 'all',
  eligibility_caste TEXT[] NOT NULL DEFAULT '{}',
  eligibility_income_max BIGINT,
  eligibility_residence TEXT NOT NULL DEFAULT 'both',
  eligibility_states TEXT[] NOT NULL DEFAULT '{}',
  eligibility_disability BOOLEAN NOT NULL DEFAULT FALSE,
  eligibility_bpl BOOLEAN NOT NULL DEFAULT FALSE,
  scraped_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(ministry, '') || ' ' || coalesce(department, '') || ' ' || coalesce(state, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(description, '') || ' ' || coalesce(benefits, '') || ' ' || coalesce(eligibility_text, '')), 'C')
  ) STORED
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id SERIAL PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'running',
  total_rows INTEGER NOT NULL DEFAULT 0,
  upserted_rows INTEGER NOT NULL DEFAULT 0,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_schemes_search_vector ON schemes USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_schemes_name_trgm ON schemes USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_schemes_categories ON schemes USING GIN (categories);
CREATE INDEX IF NOT EXISTS idx_schemes_caste ON schemes USING GIN (eligibility_caste);
CREATE INDEX IF NOT EXISTS idx_schemes_states ON schemes USING GIN (eligibility_states);
CREATE INDEX IF NOT EXISTS idx_schemes_occupation_tags ON schemes USING GIN (occupation_tags);
CREATE INDEX IF NOT EXISTS idx_schemes_level ON schemes (level);
CREATE INDEX IF NOT EXISTS idx_schemes_state ON schemes (state);
CREATE INDEX IF NOT EXISTS idx_schemes_gender ON schemes (eligibility_gender);
CREATE INDEX IF NOT EXISTS idx_schemes_residence ON schemes (eligibility_residence);
CREATE INDEX IF NOT EXISTS idx_schemes_age_range ON schemes (eligibility_age_min, eligibility_age_max);
CREATE INDEX IF NOT EXISTS idx_schemes_income ON schemes (eligibility_income_max);
CREATE INDEX IF NOT EXISTS idx_schemes_app_mode ON schemes (application_mode);
CREATE INDEX IF NOT EXISTS idx_schemes_benefit_type ON schemes (benefit_type);
CREATE INDEX IF NOT EXISTS idx_schemes_disability ON schemes (eligibility_disability);
CREATE INDEX IF NOT EXISTS idx_schemes_bpl ON schemes (eligibility_bpl);
CREATE INDEX IF NOT EXISTS idx_schemes_student ON schemes (is_student_scheme);

-- Phase 2 upgrades: Semantic RAG embeddings, Jev calibrated enrichments, and ephemeral PKCE state
ALTER TABLE schemes ADD COLUMN IF NOT EXISTS jev_tags JSONB;
ALTER TABLE schemes ADD COLUMN IF NOT EXISTS embedding REAL[];
ALTER TABLE schemes ADD COLUMN IF NOT EXISTS embedding_model TEXT;

CREATE INDEX IF NOT EXISTS idx_schemes_jev_tags ON schemes USING GIN (jev_tags);

DROP TABLE IF EXISTS digilocker_oauth_states;

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE TABLE IF NOT EXISTS user_documents (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_key TEXT NOT NULL,
  doc_label TEXT NOT NULL,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, doc_key)
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  profile_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_documents_user ON user_documents (user_id);

CREATE TABLE IF NOT EXISTS scheme_translations (
  scheme_id INTEGER NOT NULL REFERENCES schemes(id) ON DELETE CASCADE,
  lang TEXT NOT NULL CHECK (lang IN ('hi', 'mr')),
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  ministry TEXT,
  department TEXT,
  benefits TEXT NOT NULL DEFAULT '',
  eligibility_text TEXT NOT NULL DEFAULT '',
  application_process TEXT NOT NULL DEFAULT '',
  documents_required TEXT[] NOT NULL DEFAULT '{}',
  documents_required_raw TEXT NOT NULL DEFAULT '',
  is_full BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (scheme_id, lang)
);

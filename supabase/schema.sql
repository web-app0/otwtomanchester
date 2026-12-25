-- =============================================================================
-- OTW TO MANCHESTER — Skema Database Supabase (Non-Destruktif & Idempoten)
-- Jalankan skrip ini di SQL Editor Supabase Anda.
-- Catatan: Nama tabel bebas karakter underscore (_) sesuai standar arsitektur.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabel Profil Pembelajar & Peta Pemahaman
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  profilekey text UNIQUE NOT NULL DEFAULT 'personal-primary',
  name text NOT NULL DEFAULT 'Learner',
  level text NOT NULL DEFAULT 'A0',
  assessmentdone boolean NOT NULL DEFAULT false,
  vocabscore integer NOT NULL DEFAULT 0,
  pronunciationscore integer NOT NULL DEFAULT 0,
  listeningscore integer NOT NULL DEFAULT 0,
  fluencyscore integer NOT NULL DEFAULT 0,
  focusnote text NOT NULL DEFAULT 'Belum melakukan Tes Suara Awal. Mulai tes suara agar AI tahu level pemahaman Anda.',
  streakdays integer NOT NULL DEFAULT 0,
  lastactivedate text,
  updatedat timestamptz NOT NULL DEFAULT now(),
  createdat timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabel Misi Belajar Adaptif dari AI
CREATE TABLE IF NOT EXISTS missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profileid uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  code text UNIQUE NOT NULL,
  title text NOT NULL,
  topic text NOT NULL DEFAULT 'Daily Survival',
  targetlevel text NOT NULL DEFAULT 'A0',
  aireason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  progresspct integer NOT NULL DEFAULT 0,
  createdat timestamptz NOT NULL DEFAULT now()
);

-- 3. Tabel Riwayat Sesi Suara
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profileid uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  missionid uuid REFERENCES missions(id) ON DELETE SET NULL,
  code text UNIQUE NOT NULL,
  mode text NOT NULL DEFAULT 'coaching',
  summary text NOT NULL DEFAULT '',
  scoreearned integer NOT NULL DEFAULT 0,
  turncount integer NOT NULL DEFAULT 0,
  createdat timestamptz NOT NULL DEFAULT now()
);

-- 4. Tabel Giliran Percakapan Suara
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sessionid uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  speaker text NOT NULL,
  transcript text NOT NULL DEFAULT '',
  correction text NOT NULL DEFAULT '',
  indonesianhint text NOT NULL DEFAULT '',
  createdat timestamptz NOT NULL DEFAULT now()
);

-- 5. Tabel Buku Kosakata & Koreksi Pengucapan
CREATE TABLE IF NOT EXISTS vocabularies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profileid uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  code text UNIQUE NOT NULL,
  word text NOT NULL,
  phonetic text NOT NULL DEFAULT '',
  meaning text NOT NULL DEFAULT '',
  example text NOT NULL DEFAULT '',
  mistakenote text NOT NULL DEFAULT '',
  mastered boolean NOT NULL DEFAULT false,
  createdat timestamptz NOT NULL DEFAULT now()
);

-- Indeks untuk query pencarian, filter, dan pagination cepat di backend
CREATE INDEX IF NOT EXISTS idx_missions_profile_status ON missions(profileid, status, createdat DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_profile_created ON sessions(profileid, createdat DESC);
CREATE INDEX IF NOT EXISTS idx_messages_session_created ON messages(sessionid, createdat ASC);
CREATE INDEX IF NOT EXISTS idx_vocabularies_profile_mastered ON vocabularies(profileid, mastered, createdat DESC);

-- Chess Knight Club (CKC) — Hardened Supabase PostgreSQL Schema
-- Run this script in your Supabase Dashboard -> SQL Editor.

-- 1. Sequence table & hardened atomic function for permanent CKC Player IDs (e.g. CKC-2026-000001)
CREATE TABLE IF NOT EXISTS public.player_id_sequences (
  year INTEGER PRIMARY KEY CHECK (year >= 2024 AND year <= 2100),
  last_seq INTEGER NOT NULL DEFAULT 0 CHECK (last_seq >= 0)
);

CREATE OR REPLACE FUNCTION public.allocate_ckc_player_id(p_year INTEGER DEFAULT 2026)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  IF p_year < 2024 OR p_year > 2100 THEN
    RAISE EXCEPTION 'Invalid CKC Player ID sequence year: %', p_year;
  END IF;

  INSERT INTO public.player_id_sequences (year, last_seq)
  VALUES (p_year, 1)
  ON CONFLICT (year)
  DO UPDATE SET last_seq = public.player_id_sequences.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN 'CKC-' || p_year::TEXT || '-' || LPAD(v_seq::TEXT, 6, '0');
END;
$$;

-- Restrict SECURITY DEFINER function execution strictly to service_role (never callable by anon/authenticated)
REVOKE ALL ON FUNCTION public.allocate_ckc_player_id(INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.allocate_ckc_player_id(INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.allocate_ckc_player_id(INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_ckc_player_id(INTEGER) TO service_role;

-- 2. Club Users & Player Profiles
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE,
  full_name TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  father_name TEXT,
  mother_name TEXT,
  date_of_birth TEXT CHECK (date_of_birth IS NULL OR date_of_birth ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$'),
  aadhaar_masked TEXT,
  aadhaar_hash TEXT UNIQUE,
  district TEXT,
  state TEXT,
  address TEXT,
  photo_path TEXT,
  aadhaar_photo_path TEXT,
  agreed_to_club_terms BOOLEAN NOT NULL DEFAULT FALSE,
  agreed_at TIMESTAMPTZ,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  birth_year INTEGER CHECK (birth_year IS NULL OR (birth_year >= 1920 AND birth_year <= 2025)),
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin', 'finance', 'marketing', 'coach')),
  panel_permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ckc_player_id TEXT NOT NULL UNIQUE CHECK (ckc_player_id ~ '^CKC-[0-9]{4}-[0-9]{6}$'),
  player_id_status TEXT NOT NULL DEFAULT 'verified' CHECK (player_id_status IN ('pending_verification', 'verified')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tournament Registrations
CREATE TABLE IF NOT EXISTS public.tournament_registrations (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  ckc_player_id TEXT CHECK (ckc_player_id IS NULL OR ckc_player_id ~ '^CKC-[0-9]{4}-[0-9]{6}$'),
  tournament_id TEXT NOT NULL,
  category_id TEXT NOT NULL CHECK (category_id IN ('u19', 'u15', 'u13', 'open')),
  category_name TEXT NOT NULL,
  entry_fee_inr INTEGER NOT NULL CHECK (entry_fee_inr > 0),
  player_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  preferred_gateway TEXT NOT NULL CHECK (preferred_gateway IN ('razorpay', 'cashfree', 'phonepe', 'payu')),
  order_id TEXT,
  payment_id TEXT,
  payment_status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (payment_status IN ('pending_payment', 'paid_verified', 'cancelled')),
  verification_mode TEXT NOT NULL DEFAULT 'awaiting_gateway_credentials',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

-- 4. Finance Ledger
CREATE TABLE IF NOT EXISTS public.finance_ledger (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES public.tournament_registrations(id) ON DELETE CASCADE,
  gateway TEXT NOT NULL CHECK (gateway IN ('razorpay', 'cashfree', 'phonepe', 'payu')),
  order_id TEXT NOT NULL,
  payment_id TEXT,
  amount_inr INTEGER NOT NULL CHECK (amount_inr > 0),
  status TEXT NOT NULL CHECK (status IN ('pending_payment', 'paid_verified', 'cancelled')),
  verified_by_server BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. CKC Academy Waitlist
CREATE TABLE IF NOT EXISTS public.academy_waitlist (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  program_id TEXT NOT NULL DEFAULT 'ckc-beginner-4week',
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'waitlisted' CHECK (status IN ('waitlisted', 'enrolled', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Contact & Partnership Inquiries
CREATE TABLE IF NOT EXISTS public.inquiries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  organization TEXT,
  category TEXT NOT NULL,
  target_mailbox TEXT NOT NULL,
  message TEXT NOT NULL,
  mail_status TEXT NOT NULL CHECK (mail_status IN ('sent_zoho_smtp', 'stored_smtp_unconfigured', 'smtp_error')),
  mail_error TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'contacted', 'resolved')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Dynamic Club Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('Tournaments', 'Academy', 'Platform')),
  title TEXT NOT NULL,
  date_label TEXT NOT NULL,
  status_tag TEXT NOT NULL,
  summary TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security on all tables in exposed public schema
ALTER TABLE public.player_id_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Force RLS and revoke direct Data API table privileges from anon/authenticated
-- (All writes/reads are mediated by the Express API using service_role)
REVOKE ALL ON TABLE public.player_id_sequences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.tournament_registrations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.finance_ledger FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.academy_waitlist FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.inquiries FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.announcements FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.player_id_sequences TO service_role;
GRANT ALL ON TABLE public.users TO service_role;
GRANT ALL ON TABLE public.tournament_registrations TO service_role;
GRANT ALL ON TABLE public.finance_ledger TO service_role;
GRANT ALL ON TABLE public.academy_waitlist TO service_role;
GRANT ALL ON TABLE public.inquiries TO service_role;
GRANT ALL ON TABLE public.announcements TO service_role;

-- Explicit service_role-only RLS policies (anon & authenticated remain denied)
CREATE POLICY "service_role_only_player_id_sequences"
  ON public.player_id_sequences FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_only_users"
  ON public.users FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_only_tournament_registrations"
  ON public.tournament_registrations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_only_finance_ledger"
  ON public.finance_ledger FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_only_academy_waitlist"
  ON public.academy_waitlist FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_only_inquiries"
  ON public.inquiries FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_only_announcements"
  ON public.announcements FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Explicit Indexes (including all Foreign Key columns & lookup keys)
CREATE INDEX IF NOT EXISTS idx_users_ckc_player_id ON public.users (ckc_player_id);
CREATE INDEX IF NOT EXISTS idx_users_username ON public.users (username);
CREATE INDEX IF NOT EXISTS idx_users_aadhaar_hash ON public.users (aadhaar_hash);
CREATE INDEX IF NOT EXISTS idx_registrations_user_id ON public.tournament_registrations (user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_ckc_player_id ON public.tournament_registrations (ckc_player_id);
CREATE INDEX IF NOT EXISTS idx_registrations_order_id ON public.tournament_registrations (order_id);
CREATE INDEX IF NOT EXISTS idx_registrations_email ON public.tournament_registrations (email);
CREATE INDEX IF NOT EXISTS idx_registrations_created_at ON public.tournament_registrations (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_finance_ledger_registration_id ON public.finance_ledger (registration_id);
CREATE INDEX IF NOT EXISTS idx_academy_waitlist_user_id ON public.academy_waitlist (user_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON public.inquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_created_by ON public.announcements (created_by);
CREATE INDEX IF NOT EXISTS idx_announcements_created_at ON public.announcements (created_at DESC);

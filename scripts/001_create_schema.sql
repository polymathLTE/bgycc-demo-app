-- BGYCC Platform Database Schema
-- This script creates all the necessary tables for the Christian leadership community platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text,
  pathway text CHECK (pathway IN ('leadership', 'public_speaking')) DEFAULT 'leadership',
  assigned_leader uuid REFERENCES public.profiles(id),
  status text CHECK (status IN ('active', 'off', 'paused')) DEFAULT 'active',
  verification_code text,
  is_verified boolean DEFAULT false,
  is_leader boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- User progress tracking
CREATE TABLE IF NOT EXISTS public.user_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  cycle_number int NOT NULL DEFAULT 1,
  day_number int NOT NULL DEFAULT 1,
  last_report_at timestamptz,
  started_at timestamptz DEFAULT now(),
  status text CHECK (status IN ('in_progress', 'off', 'completed')) DEFAULT 'in_progress',
  restart_reason text,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id) -- One progress record per user
);

-- Daily reports
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  progress_id uuid REFERENCES public.user_progress(id) ON DELETE CASCADE,
  cycle_number int NOT NULL,
  day_number int NOT NULL,
  content text NOT NULL,
  char_count int NOT NULL,
  typing_duration_ms bigint,
  paste_detected boolean DEFAULT false,
  audio_url text,
  audio_duration_seconds int,
  is_flagged boolean DEFAULT false,
  flag_reason text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Draft reports for autosave functionality
CREATE TABLE IF NOT EXISTS public.report_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text,
  char_count int DEFAULT 0,
  typing_duration_ms bigint DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id) -- One draft per user
);

-- Feedback from leaders and accountability partners
CREATE TABLE IF NOT EXISTS public.feedbacks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.reports(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  char_count int NOT NULL,
  typing_duration_ms bigint,
  paste_detected boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Accountability partnerships
CREATE TABLE IF NOT EXISTS public.accountability_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text CHECK (status IN ('active', 'inactive')) DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, partner_id)
);

-- Pathways and books configuration
CREATE TABLE IF NOT EXISTS public.pathways (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  first_book_title text DEFAULT 'Miracle Morning by Hal Elrod',
  requires_voice_notes boolean DEFAULT true,
  min_voice_duration_seconds int DEFAULT 240, -- 4 minutes
  created_at timestamptz DEFAULT now()
);

-- Insert default pathways
INSERT INTO public.pathways (name, description, requires_voice_notes, min_voice_duration_seconds)
VALUES 
  ('leadership', 'Leadership Development Pathway', true, 240),
  ('public_speaking', 'Public Speaking Mastery Pathway', true, 240)
ON CONFLICT (name) DO NOTHING;

-- Verification codes for email verification
CREATE TABLE IF NOT EXISTS public.verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  used boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Analytics events
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  event_data jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_assigned_leader ON public.profiles(assigned_leader);
CREATE INDEX IF NOT EXISTS idx_user_progress_user_id ON public.user_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON public.reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON public.reports(created_at);
CREATE INDEX IF NOT EXISTS idx_feedbacks_report_id ON public.feedbacks(report_id);
CREATE INDEX IF NOT EXISTS idx_verification_codes_user_id ON public.verification_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_verification_codes_code ON public.verification_codes(code);
CREATE INDEX IF NOT EXISTS idx_analytics_events_user_id ON public.analytics_events(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON public.analytics_events(created_at);

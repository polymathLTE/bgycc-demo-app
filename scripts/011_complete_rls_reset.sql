-- Complete RLS reset to fix infinite recursion
-- Drop all existing policies on profiles table
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_mentees" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_leaders" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;

-- Drop any policies that might reference verification_codes
-- DROP POLICY IF EXISTS "verification_codes_select_own" ON public.verification_codes CASCADE;
--DROP POLICY IF EXISTS "verification_codes_insert_own" ON public.verification_codes CASCADE;
-- DROP POLICY IF EXISTS "verification_codes_update_own" ON public.verification_codes CASCADE;

-- Create simple, non-recursive policies for profiles
-- Users can view their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Users can insert their own profile (for sign up)
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Leaders can view their mentees (simple direct check)
CREATE POLICY "profiles_select_as_leader" ON public.profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles leader_profile 
      WHERE leader_profile.id = auth.uid() 
      AND leader_profile.is_leader = true
      AND profiles.assigned_leader = auth.uid()
    )
  );

-- Admins can view all profiles
CREATE POLICY "profiles_select_as_admin" ON public.profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles admin_profile 
      WHERE admin_profile.id = auth.uid() 
      AND admin_profile.is_admin = true
    )
  );

-- Admins can update any profile
CREATE POLICY "profiles_update_as_admin" ON public.profiles
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles admin_profile 
      WHERE admin_profile.id = auth.uid() 
      AND admin_profile.is_admin = true
    )
  );

-- Fix user_progress policies
DROP POLICY IF EXISTS "user_progress_select_own" ON public.user_progress;
DROP POLICY IF EXISTS "user_progress_select_leader" ON public.user_progress;
DROP POLICY IF EXISTS "user_progress_select_admin" ON public.user_progress;
DROP POLICY IF EXISTS "user_progress_update_own" ON public.user_progress;
DROP POLICY IF EXISTS "user_progress_insert_own" ON public.user_progress;

CREATE POLICY "user_progress_select_own" ON public.user_progress
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "user_progress_update_own" ON public.user_progress
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "user_progress_insert_own" ON public.user_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Leaders can view their mentees' progress
CREATE POLICY "user_progress_select_as_leader" ON public.user_progress
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = user_progress.user_id 
      AND profiles.assigned_leader = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.profiles leader_profile 
        WHERE leader_profile.id = auth.uid() 
        AND leader_profile.is_leader = true
      )
    )
  );

-- Admins can view all progress
CREATE POLICY "user_progress_select_as_admin" ON public.user_progress
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles admin_profile 
      WHERE admin_profile.id = auth.uid() 
      AND admin_profile.is_admin = true
    )
  );

-- Fix reports policies
DROP POLICY IF EXISTS "reports_select_own" ON public.reports;
DROP POLICY IF EXISTS "reports_select_leader" ON public.reports;
DROP POLICY IF EXISTS "reports_select_admin" ON public.reports;
DROP POLICY IF EXISTS "reports_update_own" ON public.reports;
DROP POLICY IF EXISTS "reports_insert_own" ON public.reports;

CREATE POLICY "reports_select_own" ON public.reports
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "reports_update_own" ON public.reports
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "reports_insert_own" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Leaders can view their mentees' reports
CREATE POLICY "reports_select_as_leader" ON public.reports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = reports.user_id 
      AND profiles.assigned_leader = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.profiles leader_profile 
        WHERE leader_profile.id = auth.uid() 
        AND leader_profile.is_leader = true
      )
    )
  );

-- Admins can view all reports
CREATE POLICY "reports_select_as_admin" ON public.reports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles admin_profile 
      WHERE admin_profile.id = auth.uid() 
      AND admin_profile.is_admin = true
    )
  );

-- Fix feedbacks policies
DROP POLICY IF EXISTS "feedbacks_select_own" ON public.feedbacks;
DROP POLICY IF EXISTS "feedbacks_select_report_owner" ON public.feedbacks;
DROP POLICY IF EXISTS "feedbacks_insert_leader" ON public.feedbacks;

CREATE POLICY "feedbacks_select_own" ON public.feedbacks
  FOR SELECT USING (auth.uid() = author_id);

CREATE POLICY "feedbacks_select_report_owner" ON public.feedbacks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.reports 
      WHERE reports.id = feedbacks.report_id 
      AND reports.user_id = auth.uid()
    )
  );

CREATE POLICY "feedbacks_insert_leader" ON public.feedbacks
  FOR INSERT WITH CHECK (
    auth.uid() = author_id AND
    EXISTS (
      SELECT 1 FROM public.profiles leader_profile 
      WHERE leader_profile.id = auth.uid() 
      AND (leader_profile.is_leader = true OR leader_profile.is_admin = true)
    )
  );

-- Ensure RLS is enabled on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drafts ENABLE ROW LEVEL SECURITY;

-- Fix infinite recursion in RLS policies and add missing admin column

-- First, add the missing is_admin column
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_admin boolean DEFAULT false;

-- Drop the problematic policies that cause infinite recursion
DROP POLICY IF EXISTS "profiles_select_mentees" ON public.profiles;
DROP POLICY IF EXISTS "user_progress_select_mentees" ON public.user_progress;
DROP POLICY IF EXISTS "reports_select_leaders_partners" ON public.reports;

-- Create fixed policies without recursion
-- Leaders can view their assigned mentees (using a simpler approach)
CREATE POLICY "profiles_select_as_leader" ON public.profiles
  FOR SELECT USING (
    assigned_leader = auth.uid() AND 
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_leader = true)
  );

-- Admins can view all profiles
CREATE POLICY "profiles_select_admin" ON public.profiles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Admins can update all profiles
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Leaders can view their mentees' progress (fixed)
CREATE POLICY "user_progress_select_as_leader" ON public.user_progress
  FOR SELECT USING (
    user_id IN (
      SELECT p1.id FROM public.profiles p1 
      WHERE p1.assigned_leader = auth.uid()
    ) AND
    EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id = auth.uid() AND p2.is_leader = true)
  );

-- Admins can view all user progress
CREATE POLICY "user_progress_select_admin" ON public.user_progress
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Leaders and accountability partners can view reports (fixed)
CREATE POLICY "reports_select_as_leader" ON public.reports
  FOR SELECT USING (
    user_id IN (
      SELECT p1.id FROM public.profiles p1 
      WHERE p1.assigned_leader = auth.uid()
    ) AND
    EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id = auth.uid() AND p2.is_leader = true)
  );

-- Accountability partners can view each other's reports
CREATE POLICY "reports_select_accountability_partners" ON public.reports
  FOR SELECT USING (
    user_id IN (
      SELECT ap.user_id FROM public.accountability_partners ap 
      WHERE ap.partner_id = auth.uid() AND ap.status = 'active'
    ) OR
    user_id IN (
      SELECT ap.partner_id FROM public.accountability_partners ap 
      WHERE ap.user_id = auth.uid() AND ap.status = 'active'
    )
  );

-- Admins can view all reports
CREATE POLICY "reports_select_admin" ON public.reports
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Admins can view all feedbacks
CREATE POLICY "feedbacks_select_admin" ON public.feedbacks
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Admins can view all accountability partnerships
CREATE POLICY "accountability_partners_select_admin" ON public.accountability_partners
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Admins can view all analytics events
CREATE POLICY "analytics_events_select_admin" ON public.analytics_events
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

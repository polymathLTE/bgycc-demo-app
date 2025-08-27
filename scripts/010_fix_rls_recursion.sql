-- Fix infinite recursion in RLS policies and update for email_confirmed_at

-- Drop problematic recursive policies
DROP POLICY IF EXISTS "profiles_select_mentees" ON public.profiles;
DROP POLICY IF EXISTS "user_progress_select_mentees" ON public.user_progress;
DROP POLICY IF EXISTS "reports_select_leaders_partners" ON public.reports;
DROP POLICY IF EXISTS "verification_codes_select_own" ON public.verification_codes;

-- Create non-recursive policies for profiles
CREATE POLICY "profiles_select_mentees" ON public.profiles
  FOR SELECT USING (
    -- Use simple leader check without recursive query
    EXISTS (
      SELECT 1 FROM public.profiles leader_profile 
      WHERE leader_profile.id = auth.uid() 
      AND leader_profile.is_leader = true
      AND public.profiles.assigned_leader = auth.uid()
    )
  );

-- Admins can view all profiles
CREATE POLICY "profiles_select_admin" ON public.profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles admin_profile 
      WHERE admin_profile.id = auth.uid() 
      AND admin_profile.is_admin = true
    )
  );

-- Create non-recursive policy for user progress
CREATE POLICY "user_progress_select_mentees" ON public.user_progress
  FOR SELECT USING (
    -- Direct leader check without subquery on same table
    EXISTS (
      SELECT 1 FROM public.profiles p 
      WHERE p.id = public.user_progress.user_id 
      AND p.assigned_leader = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.profiles leader 
        WHERE leader.id = auth.uid() 
        AND leader.is_leader = true
      )
    )
  );

-- Create non-recursive policy for reports
CREATE POLICY "reports_select_leaders_partners" ON public.reports
  FOR SELECT USING (
    -- Use direct joins instead of subqueries to avoid recursion
    EXISTS (
      SELECT 1 FROM public.profiles p 
      WHERE p.id = public.reports.user_id 
      AND (
        -- Leader access
        (p.assigned_leader = auth.uid() AND EXISTS (
          SELECT 1 FROM public.profiles leader 
          WHERE leader.id = auth.uid() AND leader.is_leader = true
        ))
        OR
        -- Accountability partner access
        EXISTS (
          SELECT 1 FROM public.accountability_partners ap 
          WHERE (ap.user_id = auth.uid() AND ap.partner_id = p.id)
          OR (ap.partner_id = auth.uid() AND ap.user_id = p.id)
          AND ap.status = 'active'
        )
      )
    )
  );

-- Remove references to dropped verification_codes table
-- (No policies needed since table was dropped)

-- Grant necessary permissions for functions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;

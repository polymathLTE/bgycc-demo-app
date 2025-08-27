-- Enable Row Level Security (RLS) for all tables
-- This ensures users can only access their own data

-- Profiles table RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Leaders can view their assigned mentees
CREATE POLICY "profiles_select_mentees" ON public.profiles
  FOR SELECT USING (
    auth.uid() IN (
      SELECT assigned_leader FROM public.profiles WHERE assigned_leader = auth.uid()
    )
  );

-- User progress RLS
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_progress_select_own" ON public.user_progress
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "user_progress_insert_own" ON public.user_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_progress_update_own" ON public.user_progress
  FOR UPDATE USING (auth.uid() = user_id);

-- Leaders can view their mentees' progress
CREATE POLICY "user_progress_select_mentees" ON public.user_progress
  FOR SELECT USING (
    user_id IN (
      SELECT id FROM public.profiles WHERE assigned_leader = auth.uid()
    )
  );

-- Reports RLS
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports_select_own" ON public.reports
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "reports_insert_own" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reports_update_own" ON public.reports
  FOR UPDATE USING (auth.uid() = user_id);

-- Leaders and accountability partners can view reports
CREATE POLICY "reports_select_leaders_partners" ON public.reports
  FOR SELECT USING (
    user_id IN (
      SELECT id FROM public.profiles WHERE assigned_leader = auth.uid()
    ) OR
    user_id IN (
      SELECT user_id FROM public.accountability_partners WHERE partner_id = auth.uid() AND status = 'active'
    ) OR
    user_id IN (
      SELECT partner_id FROM public.accountability_partners WHERE user_id = auth.uid() AND status = 'active'
    )
  );

-- Report drafts RLS
ALTER TABLE public.report_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "report_drafts_all_own" ON public.report_drafts
  FOR ALL USING (auth.uid() = user_id);

-- Feedbacks RLS
ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feedbacks_select_own" ON public.feedbacks
  FOR SELECT USING (auth.uid() = author_id);

CREATE POLICY "feedbacks_insert_own" ON public.feedbacks
  FOR INSERT WITH CHECK (auth.uid() = author_id);

-- Users can view feedback on their own reports
CREATE POLICY "feedbacks_select_own_reports" ON public.feedbacks
  FOR SELECT USING (
    report_id IN (
      SELECT id FROM public.reports WHERE user_id = auth.uid()
    )
  );

-- Accountability partners RLS
ALTER TABLE public.accountability_partners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "accountability_partners_select_own" ON public.accountability_partners
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() = partner_id);

CREATE POLICY "accountability_partners_insert_own" ON public.accountability_partners
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "accountability_partners_update_own" ON public.accountability_partners
  FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = partner_id);

-- Pathways - public read access
ALTER TABLE public.pathways ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pathways_select_all" ON public.pathways
  FOR SELECT USING (true);

-- Verification codes RLS
ALTER TABLE public.verification_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "verification_codes_select_own" ON public.verification_codes
  FOR SELECT USING (auth.uid() = user_id);

-- Analytics events RLS
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "analytics_events_insert_own" ON public.analytics_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "analytics_events_select_own" ON public.analytics_events
  FOR SELECT USING (auth.uid() = user_id);

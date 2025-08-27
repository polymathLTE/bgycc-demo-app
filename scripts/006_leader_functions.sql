-- Leader assignment and management functions for BGYCC platform

-- Function to get leader dashboard stats
CREATE OR REPLACE FUNCTION public.get_leader_stats(leader_id_param uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  stats jsonb;
  total_mentees int;
  active_mentees int;
  pending_feedback int;
  avg_progress numeric;
BEGIN
  -- Verify user is a leader
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = leader_id_param AND is_leader = true) THEN
    RAISE EXCEPTION 'User is not a leader';
  END IF;

  -- Count total mentees
  SELECT COUNT(*) INTO total_mentees
  FROM public.profiles
  WHERE assigned_leader = leader_id_param;

  -- Count active mentees
  SELECT COUNT(*) INTO active_mentees
  FROM public.profiles
  WHERE assigned_leader = leader_id_param AND status = 'active';

  -- Count reports pending feedback from this leader
  SELECT COUNT(*) INTO pending_feedback
  FROM public.reports r
  JOIN public.profiles p ON p.id = r.user_id
  WHERE p.assigned_leader = leader_id_param
    AND NOT EXISTS (
      SELECT 1 FROM public.feedbacks f
      WHERE f.report_id = r.id AND f.author_id = leader_id_param
    );

  -- Calculate average progress
  SELECT COALESCE(AVG(up.day_number), 0) INTO avg_progress
  FROM public.user_progress up
  JOIN public.profiles p ON p.id = up.user_id
  WHERE p.assigned_leader = leader_id_param AND p.status = 'active';

  -- Build stats object
  stats := jsonb_build_object(
    'total_mentees', total_mentees,
    'active_mentees', active_mentees,
    'pending_feedback', pending_feedback,
    'avg_progress', ROUND(avg_progress, 1)
  );

  RETURN stats;
END;
$$;

-- Function to reassign mentee to different leader
CREATE OR REPLACE FUNCTION public.reassign_mentee(
  mentee_id_param uuid,
  new_leader_id_param uuid,
  admin_id_param uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY definer
AS $$
BEGIN
  -- Verify admin permissions (for now, any leader can reassign)
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = admin_id_param AND is_leader = true) THEN
    RAISE EXCEPTION 'Insufficient permissions';
  END IF;

  -- Verify new leader exists and is active
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = new_leader_id_param AND is_leader = true AND status = 'active') THEN
    RAISE EXCEPTION 'Invalid leader assignment';
  END IF;

  -- Update mentee assignment
  UPDATE public.profiles
  SET assigned_leader = new_leader_id_param
  WHERE id = mentee_id_param;

  -- Log analytics event
  INSERT INTO public.analytics_events (user_id, event_type, event_data)
  VALUES (mentee_id_param, 'leader_reassigned', jsonb_build_object(
    'new_leader_id', new_leader_id_param,
    'admin_id', admin_id_param,
    'reassigned_at', now()
  ));
END;
$$;

-- Function to create accountability partnership
CREATE OR REPLACE FUNCTION public.create_accountability_partnership(
  user1_id uuid,
  user2_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  partnership_id uuid;
BEGIN
  -- Verify both users exist and are active
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user1_id AND status = 'active') OR
     NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user2_id AND status = 'active') THEN
    RAISE EXCEPTION 'One or both users are not active';
  END IF;

  -- Check if partnership already exists
  IF EXISTS (
    SELECT 1 FROM public.accountability_partners ap
    WHERE (ap.user_id = user1_id AND ap.partner_id = user2_id)
       OR (ap.user_id = user2_id AND ap.partner_id = user1_id)
  ) THEN
    RAISE EXCEPTION 'Partnership already exists';
  END IF;

  -- Create partnership (bidirectional)
  INSERT INTO public.accountability_partners (user_id, partner_id)
  VALUES (user1_id, user2_id)
  RETURNING id INTO partnership_id;

  INSERT INTO public.accountability_partners (user_id, partner_id)
  VALUES (user2_id, user1_id);

  -- Log analytics events
  INSERT INTO public.analytics_events (user_id, event_type, event_data)
  VALUES 
    (user1_id, 'accountability_partnership_created', jsonb_build_object('partner_id', user2_id)),
    (user2_id, 'accountability_partnership_created', jsonb_build_object('partner_id', user1_id));

  RETURN partnership_id;
END;
$$;

-- Function to auto-pair accountability partners
CREATE OR REPLACE FUNCTION public.auto_pair_accountability_partners()
RETURNS int
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  unpaired_users uuid[];
  user1_id uuid;
  user2_id uuid;
  pairs_created int := 0;
  i int;
BEGIN
  -- Get users without accountability partners in the same pathway
  SELECT ARRAY_AGG(p.id) INTO unpaired_users
  FROM public.profiles p
  WHERE p.status = 'active'
    AND p.email_confirmed_at IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.accountability_partners ap
      WHERE ap.user_id = p.id AND ap.status = 'active'
    )
  ORDER BY p.created_at;

  -- Pair users (simple sequential pairing)
  IF array_length(unpaired_users, 1) >= 2 THEN
    FOR i IN 1..array_length(unpaired_users, 1) BY 2 LOOP
      IF i + 1 <= array_length(unpaired_users, 1) THEN
        user1_id := unpaired_users[i];
        user2_id := unpaired_users[i + 1];
        
        -- Create partnership
        PERFORM public.create_accountability_partnership(user1_id, user2_id);
        pairs_created := pairs_created + 1;
      END IF;
    END LOOP;
  END IF;

  RETURN pairs_created;
END;
$$;

-- Function to promote user to leader
CREATE OR REPLACE FUNCTION public.promote_to_leader(
  user_id_param uuid,
  admin_id_param uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY definer
AS $$
BEGIN
  -- Verify admin permissions (for now, any leader can promote)
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = admin_id_param AND is_leader = true) THEN
    RAISE EXCEPTION 'Insufficient permissions';
  END IF;

  -- Verify user exists and is verified
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user_id_param AND email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'User not found or email not confirmed';
  END IF;

  -- Promote to leader
  UPDATE public.profiles
  SET is_leader = true
  WHERE id = user_id_param;

  -- Log analytics event
  INSERT INTO public.analytics_events (user_id, event_type, event_data)
  VALUES (user_id_param, 'promoted_to_leader', jsonb_build_object(
    'promoted_by', admin_id_param,
    'promoted_at', now()
  ));
END;
$$;

-- Function to get mentee progress summary
CREATE OR REPLACE FUNCTION public.get_mentee_progress_summary(
  leader_id_param uuid,
  mentee_id_param uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  progress_data jsonb;
BEGIN
  -- Verify leader has access to this mentee
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = mentee_id_param AND assigned_leader = leader_id_param
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Get comprehensive progress data
  SELECT jsonb_build_object(
    'current_progress', jsonb_build_object(
      'cycle_number', up.cycle_number,
      'day_number', up.day_number,
      'last_report_at', up.last_report_at,
      'status', up.status
    ),
    'total_reports', (
      SELECT COUNT(*) FROM public.reports WHERE user_id = mentee_id_param
    ),
    'reports_this_cycle', (
      SELECT COUNT(*) FROM public.reports r
      WHERE r.user_id = mentee_id_param AND r.cycle_number = up.cycle_number
    ),
    'avg_report_length', (
      SELECT COALESCE(AVG(char_count), 0) FROM public.reports WHERE user_id = mentee_id_param
    ),
    'feedback_given', (
      SELECT COUNT(*) FROM public.feedbacks f
      JOIN public.reports r ON r.id = f.report_id
      WHERE r.user_id = mentee_id_param AND f.author_id = leader_id_param
    ),
    'days_since_last_report', (
      CASE 
        WHEN up.last_report_at IS NULL THEN NULL
        ELSE EXTRACT(DAY FROM (now() - up.last_report_at))
      END
    )
  ) INTO progress_data
  FROM public.user_progress up
  WHERE up.user_id = mentee_id_param;

  RETURN progress_data;
END;
$$;

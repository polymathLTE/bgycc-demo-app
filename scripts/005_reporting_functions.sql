-- Reporting and validation functions for BGYCC platform

-- Function to submit daily report with validation
CREATE OR REPLACE FUNCTION public.submit_daily_report(
  report_content text,
  report_char_count int,
  report_typing_duration_ms bigint,
  report_paste_detected boolean,
  report_audio_url text DEFAULT NULL,
  report_audio_duration_seconds int DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  user_id_val uuid;
  progress_record record;
  pathway_record record;
  report_id uuid;
  should_restart boolean;
  typing_speed_chars_per_ms numeric;
  min_typing_duration_ms bigint;
BEGIN
  -- Get current user
  user_id_val := auth.uid();
  IF user_id_val IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Validate character count
  IF report_char_count < 350 THEN
    RAISE EXCEPTION 'Report must be at least 350 characters long';
  END IF;

  -- Get user progress
  SELECT * INTO progress_record
  FROM public.user_progress
  WHERE user_id = user_id_val;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User progress not found';
  END IF;

  -- Get pathway requirements
  SELECT p.* INTO pathway_record
  FROM public.pathways p
  JOIN public.profiles pr ON pr.pathway = p.name
  WHERE pr.id = user_id_val;

  -- Validate voice note if required
  IF pathway_record.requires_voice_notes THEN
    IF report_audio_url IS NULL OR report_audio_duration_seconds IS NULL THEN
      RAISE EXCEPTION 'Voice note is required for your pathway';
    END IF;
    
    IF report_audio_duration_seconds < pathway_record.min_voice_duration_seconds THEN
      RAISE EXCEPTION 'Voice note must be at least % seconds long', pathway_record.min_voice_duration_seconds;
    END IF;
  END IF;

  -- Anti-paste validation
  IF report_paste_detected THEN
    RAISE EXCEPTION 'Copy-paste is not allowed. Please type your report manually';
  END IF;

  -- Typing speed heuristic (generous threshold: ~30ms per character)
  min_typing_duration_ms := report_char_count * 30;
  IF report_typing_duration_ms > 0 AND report_typing_duration_ms < min_typing_duration_ms THEN
    -- Flag as suspicious but don't reject
    INSERT INTO public.analytics_events (user_id, event_type, event_data)
    VALUES (user_id_val, 'suspicious_typing_speed', jsonb_build_object(
      'char_count', report_char_count,
      'typing_duration_ms', report_typing_duration_ms,
      'expected_min_ms', min_typing_duration_ms
    ));
  END IF;

  -- Check if user should restart cycle due to missed days
  should_restart := public.check_cycle_restart(user_id_val);

  -- Refresh progress record after potential restart
  SELECT * INTO progress_record
  FROM public.user_progress
  WHERE user_id = user_id_val;

  -- Check if already submitted today
  IF EXISTS (
    SELECT 1 FROM public.reports
    WHERE user_id = user_id_val
      AND cycle_number = progress_record.cycle_number
      AND day_number = progress_record.day_number
      AND DATE(created_at) = CURRENT_DATE
  ) THEN
    RAISE EXCEPTION 'Report already submitted for today';
  END IF;

  -- Create report
  INSERT INTO public.reports (
    user_id,
    progress_id,
    cycle_number,
    day_number,
    content,
    char_count,
    typing_duration_ms,
    paste_detected,
    audio_url,
    audio_duration_seconds
  ) VALUES (
    user_id_val,
    progress_record.id,
    progress_record.cycle_number,
    progress_record.day_number,
    report_content,
    report_char_count,
    report_typing_duration_ms,
    report_paste_detected,
    report_audio_url,
    report_audio_duration_seconds
  ) RETURNING id INTO report_id;

  -- Advance user progress
  PERFORM public.advance_user_progress(user_id_val);

  -- Log analytics event
  INSERT INTO public.analytics_events (user_id, event_type, event_data)
  VALUES (user_id_val, 'report_submitted', jsonb_build_object(
    'report_id', report_id,
    'cycle_number', progress_record.cycle_number,
    'day_number', progress_record.day_number,
    'char_count', report_char_count,
    'has_audio', report_audio_url IS NOT NULL,
    'restart_occurred', should_restart
  ));

  RETURN report_id;
END;
$$;

-- Function to check for text similarity (basic fuzzy matching)
CREATE OR REPLACE FUNCTION public.check_text_similarity(
  user_id_param uuid,
  new_content text,
  similarity_threshold numeric DEFAULT 0.8
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  similar_report record;
  similarity_score numeric;
BEGIN
  -- Get recent reports from the same user
  FOR similar_report IN
    SELECT content
    FROM public.reports
    WHERE user_id = user_id_param
      AND created_at > now() - INTERVAL '30 days'
    ORDER BY created_at DESC
    LIMIT 10
  LOOP
    -- Calculate similarity using PostgreSQL's similarity function
    -- Note: This requires pg_trgm extension
    SELECT similarity(new_content, similar_report.content) INTO similarity_score;
    
    IF similarity_score > similarity_threshold THEN
      RETURN true; -- Similar content found
    END IF;
  END LOOP;

  RETURN false; -- No similar content found
END;
$$;

-- Function to handle missed days and cycle resets
CREATE OR REPLACE FUNCTION public.handle_missed_days()
RETURNS void
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  user_record record;
  days_since_last_report int;
BEGIN
  -- Process all active users
  FOR user_record IN
    SELECT 
      up.user_id,
      up.last_report_at,
      up.cycle_number,
      up.day_number,
      p.status
    FROM public.user_progress up
    JOIN public.profiles p ON p.id = up.user_id
    WHERE p.status = 'active'
      AND up.status = 'in_progress'
  LOOP
    -- Calculate days since last report
    IF user_record.last_report_at IS NULL THEN
      days_since_last_report := 1; -- First day
    ELSE
      days_since_last_report := EXTRACT(DAY FROM (CURRENT_DATE - DATE(user_record.last_report_at)));
    END IF;

    -- If missed more than 1 day, restart current cycle
    IF days_since_last_report > 1 THEN
      UPDATE public.user_progress
      SET 
        day_number = 1,
        restart_reason = 'missed_day',
        updated_at = now()
      WHERE user_id = user_record.user_id;

      -- Log analytics event
      INSERT INTO public.analytics_events (user_id, event_type, event_data)
      VALUES (user_record.user_id, 'cycle_restarted', jsonb_build_object(
        'reason', 'missed_day',
        'days_missed', days_since_last_report,
        'previous_cycle', user_record.cycle_number,
        'previous_day', user_record.day_number
      ));
    END IF;

    -- If inactive for 30+ days, reset to cycle 1
    IF days_since_last_report >= 30 THEN
      UPDATE public.user_progress
      SET 
        cycle_number = 1,
        day_number = 1,
        restart_reason = 'long_inactivity',
        updated_at = now()
      WHERE user_id = user_record.user_id;

      -- Log analytics event
      INSERT INTO public.analytics_events (user_id, event_type, event_data)
      VALUES (user_record.user_id, 'full_reset', jsonb_build_object(
        'reason', 'long_inactivity',
        'days_inactive', days_since_last_report
      ));
    END IF;
  END LOOP;
END;
$$;

-- Enable pg_trgm extension for text similarity
CREATE EXTENSION IF NOT EXISTS pg_trgm;

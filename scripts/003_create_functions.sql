-- Database functions and triggers for BGYCC platform

-- Function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY definer
SET search_path = public
AS $$
BEGIN
  -- Insert profile for new user
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data ->> 'full_name', '')
  );
  
  -- Create initial user progress
  INSERT INTO public.user_progress (user_id)
  VALUES (new.id);
  
  RETURN new;
END;
$$;

-- Trigger for new user creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Add update triggers to tables with updated_at columns
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_progress_updated_at
  BEFORE UPDATE ON public.user_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_report_drafts_updated_at
  BEFORE UPDATE ON public.report_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Function to generate 6-digit verification code
CREATE OR REPLACE FUNCTION public.generate_verification_code()
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN LPAD(FLOOR(RANDOM() * 1000000)::text, 6, '0');
END;
$$;

-- Function to assign leader with load balancing
CREATE OR REPLACE FUNCTION public.assign_leader_to_user(user_id_param uuid, pathway_param text DEFAULT 'leadership')
RETURNS uuid
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  assigned_leader_id uuid;
BEGIN
  -- Find leader with minimum active mentees in the same pathway
  SELECT p.id INTO assigned_leader_id
  FROM public.profiles p
  WHERE p.is_leader = true
    AND p.pathway = pathway_param
    AND p.status = 'active'
  ORDER BY (
    SELECT COUNT(*)
    FROM public.profiles mentees
    WHERE mentees.assigned_leader = p.id
      AND mentees.status = 'active'
  ) ASC
  LIMIT 1;
  
  -- If no leader found in same pathway, find any available leader
  IF assigned_leader_id IS NULL THEN
    SELECT p.id INTO assigned_leader_id
    FROM public.profiles p
    WHERE p.is_leader = true
      AND p.status = 'active'
    ORDER BY (
      SELECT COUNT(*)
      FROM public.profiles mentees
      WHERE mentees.assigned_leader = p.id
        AND mentees.status = 'active'
    ) ASC
    LIMIT 1;
  END IF;
  
  -- Update user with assigned leader
  IF assigned_leader_id IS NOT NULL THEN
    UPDATE public.profiles
    SET assigned_leader = assigned_leader_id
    WHERE id = user_id_param;
  END IF;
  
  RETURN assigned_leader_id;
END;
$$;

-- Function to check if user should restart cycle
CREATE OR REPLACE FUNCTION public.check_cycle_restart(user_id_param uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  last_report_date date;
  current_date_val date := CURRENT_DATE;
  should_restart boolean := false;
BEGIN
  -- Get last report date
  SELECT DATE(last_report_at) INTO last_report_date
  FROM public.user_progress
  WHERE user_id = user_id_param;
  
  -- If no previous report or missed a day, restart cycle
  IF last_report_date IS NULL OR last_report_date < current_date_val - INTERVAL '1 day' THEN
    should_restart := true;
    
    -- Update progress to restart current cycle
    UPDATE public.user_progress
    SET 
      day_number = 1,
      restart_reason = CASE 
        WHEN last_report_date IS NULL THEN 'first_report'
        ELSE 'missed_day'
      END,
      updated_at = now()
    WHERE user_id = user_id_param;
  END IF;
  
  RETURN should_restart;
END;
$$;

-- Function to advance user progress
CREATE OR REPLACE FUNCTION public.advance_user_progress(user_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY definer
AS $$
DECLARE
  current_day int;
  current_cycle int;
BEGIN
  -- Get current progress
  SELECT day_number, cycle_number INTO current_day, current_cycle
  FROM public.user_progress
  WHERE user_id = user_id_param;
  
  -- Advance to next day or cycle
  IF current_day >= 30 THEN
    -- Move to next cycle
    UPDATE public.user_progress
    SET 
      cycle_number = current_cycle + 1,
      day_number = 1,
      last_report_at = now(),
      updated_at = now()
    WHERE user_id = user_id_param;
  ELSE
    -- Move to next day
    UPDATE public.user_progress
    SET 
      day_number = current_day + 1,
      last_report_at = now(),
      updated_at = now()
    WHERE user_id = user_id_param;
  END IF;
END;
$$;

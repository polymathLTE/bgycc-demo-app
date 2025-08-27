-- Remove custom verification system and switch to Supabase native email auth

-- Drop custom verification functions and triggers
DROP TRIGGER IF EXISTS ensure_leader_assignment_trigger ON public.profiles;
DROP FUNCTION IF EXISTS public.ensure_leader_assignment();
DROP FUNCTION IF EXISTS public.verify_email_code(text);
DROP FUNCTION IF EXISTS public.generate_and_send_verification_code(uuid, text);

-- Remove verification_codes table
DROP TABLE IF EXISTS public.verification_codes;

-- Update profiles table to remove custom verification fields
ALTER TABLE public.profiles 
DROP COLUMN IF EXISTS verification_code,
DROP COLUMN IF EXISTS is_verified;

-- Add email_confirmed_at to track Supabase email confirmation
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS email_confirmed_at timestamptz;

-- Create function to handle new user setup after email confirmation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY definer
AS $$
BEGIN
  -- Insert profile for new user
  INSERT INTO public.profiles (id, email, full_name, pathway, email_confirmed_at)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'pathway',
    NEW.email_confirmed_at
  )
  ON CONFLICT (id) DO UPDATE SET
    email_confirmed_at = NEW.email_confirmed_at;

  -- Auto-assign leader if email is confirmed
  IF NEW.email_confirmed_at IS NOT NULL THEN
    PERFORM public.assign_leader_to_user(
      NEW.id, 
      COALESCE(NEW.raw_user_meta_data->>'pathway', 'leadership')
    );
    
    -- Log analytics event
    INSERT INTO public.analytics_events (user_id, event_type, event_data)
    VALUES (NEW.id, 'email_confirmed', jsonb_build_object('confirmed_at', NEW.email_confirmed_at));
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for new user setup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Update RLS policies to use email_confirmed_at instead of is_verified
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;  
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

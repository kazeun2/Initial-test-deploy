-- supabase_users_insert_policy.sql
-- Create a safe RLS policy to allow users to insert their own profile rows
-- Run this in Supabase SQL editor (admin) or include in your deployment process

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Allow authenticated clients to insert a user row where the JWT subject equals the new row id
CREATE POLICY "Users can insert own profile"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Note: This policy allows the client (with a valid JWT for the user) to insert a row
-- where auth.uid() (the authenticated user's id) equals the inserted id. Supabase
-- auth sign-up process should be able to insert the profile when the auth context
-- provides the user's id. If your sign-up flow still fails, consider running the
-- auth create + profile insert from a server with the service_role key, or adjust
-- your auth trigger to perform an insert using a SECURITY DEFINER function.
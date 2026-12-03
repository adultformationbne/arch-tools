-- Point RLS at the module names that actually exist.
--
-- The platform-admin module was renamed `users` -> `platform.admin` in the app, but
-- the policies were never updated. No profile holds `users` (or the even older
-- `user_management` / `accf_admin`), so every clause that checked them was dead:
-- platform admins got nothing from these policies. The server uses the service-role
-- client for nearly everything, which is why it went unnoticed.
--
-- is_admin_user() also referenced user_profiles.role, which no longer exists, so it
-- raised on every call — breaking the four "Admins can …" policies on
-- courses_community_feed. It now matches the community-feed API's own definition of
-- an admin (platform.admin or courses.admin).
--
-- Found while doing this, and fixed here because every signed-in participant could
-- exploit them straight from the browser with the anon key + their own session:
--   - courses / courses_enrollments "ALL" policies passed has_module_prefix('courses.'),
--     which courses.participant satisfies, and the enrolment ones also passed
--     user_profile_id = auth.uid() for writes. A participant could edit every course,
--     read and rewrite all enrolments, and promote themselves to a course admin.
--     These are now staff-only; participants keep "Users can view own enrollments".
--   - user_profiles: authenticated had UPDATE on every column, so a user could append
--     'platform.admin' to their own `modules`. UPDATE is now limited to the
--     self-service profile columns; privileges, email and Stripe ids are server-only
--     (every server write uses the service-role client). INSERT is server-only too —
--     profiles are created by handle_new_user() and the service role.

CREATE OR REPLACE FUNCTION public.is_admin_user(user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN coalesce($1 = auth.uid(), false) AND EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = $1
    AND modules && ARRAY['platform.admin', 'courses.admin']
  );
END;
$function$;

ALTER POLICY admin_settings_read ON public.admin_settings USING (has_module(auth.uid(), 'platform.admin'::text));
ALTER POLICY admin_settings_update ON public.admin_settings USING (has_module(auth.uid(), 'platform.admin'::text)) WITH CHECK (has_module(auth.uid(), 'platform.admin'::text));
ALTER POLICY admin_settings_write ON public.admin_settings WITH CHECK (has_module(auth.uid(), 'platform.admin'::text));

ALTER POLICY "Courses are manageable by admins" ON public.courses USING ((has_module(auth.uid(), 'platform.admin'::text) OR has_module(auth.uid(), 'courses.admin'::text) OR has_module(auth.uid(), 'courses.manager'::text)));
ALTER POLICY courses_manage_by_module ON public.courses USING ((has_module(auth.uid(), 'platform.admin'::text) OR has_module(auth.uid(), 'courses.admin'::text) OR has_module(auth.uid(), 'courses.manager'::text))) WITH CHECK ((has_module(auth.uid(), 'platform.admin'::text) OR has_module(auth.uid(), 'courses.admin'::text) OR has_module(auth.uid(), 'courses.manager'::text)));

ALTER POLICY cohorts_insert_update_delete ON public.courses_cohorts USING ((has_module('platform.admin'::text) OR has_module('courses.admin'::text)));
ALTER POLICY cohorts_select ON public.courses_cohorts USING ((has_module('platform.admin'::text) OR has_module('courses.admin'::text) OR ((has_module('courses.manager'::text) OR has_module('courses.participant'::text)) AND (id = ANY (get_user_cohorts())))));

ALTER POLICY "Module users have full access to enrollments" ON public.courses_enrollments USING ((has_module(auth.uid(), 'platform.admin'::text) OR has_module(auth.uid(), 'courses.admin'::text) OR has_module(auth.uid(), 'courses.manager'::text)));
ALTER POLICY courses_enrollments_manage_by_module ON public.courses_enrollments USING ((has_module(auth.uid(), 'platform.admin'::text) OR has_module(auth.uid(), 'courses.admin'::text) OR has_module(auth.uid(), 'courses.manager'::text))) WITH CHECK ((has_module(auth.uid(), 'platform.admin'::text) OR has_module(auth.uid(), 'courses.admin'::text) OR has_module(auth.uid(), 'courses.manager'::text)));

-- was `accf_admin`
ALTER POLICY "Admins can manage all reflection responses" ON public.courses_reflection_responses USING (has_module_access(auth.uid(), 'platform.admin'::text));

ALTER POLICY "Allow dgr module DELETE on lectionary" ON public.lectionary USING ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY "Allow dgr module INSERT on lectionary" ON public.lectionary WITH CHECK ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY "Allow dgr module UPDATE on lectionary" ON public.lectionary USING ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY lectionary_manage_by_module ON public.lectionary USING (has_module(auth.uid(), 'platform.admin'::text)) WITH CHECK (has_module(auth.uid(), 'platform.admin'::text));

ALTER POLICY "Allow dgr module DELETE on ordo_calendar" ON public.ordo_calendar USING ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY "Allow dgr module INSERT on ordo_calendar" ON public.ordo_calendar WITH CHECK ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY "Allow dgr module UPDATE on ordo_calendar" ON public.ordo_calendar USING ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY ordo_calendar_manage_by_module ON public.ordo_calendar USING (has_module(auth.uid(), 'platform.admin'::text)) WITH CHECK (has_module(auth.uid(), 'platform.admin'::text));

ALTER POLICY "Allow dgr module DELETE on ordo_lectionary_mapping" ON public.ordo_lectionary_mapping USING ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY "Allow dgr module INSERT on ordo_lectionary_mapping" ON public.ordo_lectionary_mapping WITH CHECK ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY "Allow dgr module UPDATE on ordo_lectionary_mapping" ON public.ordo_lectionary_mapping USING ((has_module(auth.uid(), 'dgr'::text) OR has_module(auth.uid(), 'platform.admin'::text)));
ALTER POLICY ordo_lectionary_mapping_manage ON public.ordo_lectionary_mapping USING (has_module(auth.uid(), 'platform.admin'::text)) WITH CHECK (has_module(auth.uid(), 'platform.admin'::text));

ALTER POLICY "Platform admins can manage email log" ON public.platform_email_log USING ((EXISTS ( SELECT 1 FROM user_profiles WHERE ((user_profiles.id = auth.uid()) AND ('platform.admin'::text = ANY (user_profiles.modules)))))) WITH CHECK ((EXISTS ( SELECT 1 FROM user_profiles WHERE ((user_profiles.id = auth.uid()) AND ('platform.admin'::text = ANY (user_profiles.modules))))));
ALTER POLICY "Users module can update platform settings" ON public.platform_settings USING ((EXISTS ( SELECT 1 FROM user_profiles WHERE ((user_profiles.id = auth.uid()) AND ('platform.admin'::text = ANY (user_profiles.modules))))));
ALTER POLICY "Platform admins can manage scheduled tasks" ON public.scheduled_tasks USING ((EXISTS ( SELECT 1 FROM user_profiles WHERE ((user_profiles.id = auth.uid()) AND ('platform.admin'::text = ANY (user_profiles.modules)))))) WITH CHECK ((EXISTS ( SELECT 1 FROM user_profiles WHERE ((user_profiles.id = auth.uid()) AND ('platform.admin'::text = ANY (user_profiles.modules))))));
ALTER POLICY "Platform admins can view scheduled tasks" ON public.scheduled_tasks USING ((EXISTS ( SELECT 1 FROM user_profiles WHERE ((user_profiles.id = auth.uid()) AND ('platform.admin'::text = ANY (user_profiles.modules))))));

-- was `user_management`
ALTER POLICY "Only user management admins can delete profiles" ON public.user_profiles USING (has_module_access(auth.uid(), 'platform.admin'::text));
ALTER POLICY "Users can view all profiles" ON public.user_profiles USING ((has_module(auth.uid(), 'platform.admin'::text) OR (id = auth.uid())));

-- user_profiles: no self-service writes to privilege or identity columns.
REVOKE INSERT, UPDATE ON public.user_profiles FROM anon, authenticated;
GRANT UPDATE (
  full_name, display_name, first_name, last_name, avatar_url, bio, phone, organization,
  address, parish_community, parish_role, parish_id, parish_other, referral_source,
  profile_completed_at, updated_at
) ON public.user_profiles TO authenticated;

-- Lock down SECURITY DEFINER functions that the anon key could call via /rest/v1/rpc.
--
-- Every function below ran as the table owner and was executable by anon and
-- authenticated, so anyone holding the public key could:
--   - switch the live DGR template (activate_template_version)
--   - burn an enrolment link's uses cap (increment_enrollment_link_uses)
--   - look up any user's modules / admin status by id (get_user_modules,
--     is_admin_user, has_module_access, has_module_prefix)
--
-- is_admin_user / has_module_access / has_module_prefix are referenced by RLS
-- policies, some of which apply to the `public` role (anon included), so their
-- EXECUTE grants must stay. Every policy passes auth.uid() as the user, so they
-- now only answer for the caller — policy behaviour is unchanged, but probing
-- another user's id returns false.

-- Server-only (called via the service-role client, if at all)
REVOKE EXECUTE ON FUNCTION public.increment_enrollment_link_uses(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_modules(uuid) FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.get_user_modules(uuid) SET search_path = public, pg_temp;

-- Called from the browser on /dgr/templates, so keep `authenticated` but
-- require the dgr module.
CREATE OR REPLACE FUNCTION public.activate_template_version(p_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  result_count INTEGER;
BEGIN
  IF NOT coalesce(public.has_module('dgr'), false) THEN
    RAISE EXCEPTION 'Not authorised to activate DGR templates' USING ERRCODE = '42501';
  END IF;

  -- Deactivate ALL templates first
  UPDATE dgr_templates
  SET is_active = false
  WHERE TRUE;

  -- Activate only the specified template
  UPDATE dgr_templates
  SET is_active = true
  WHERE id = p_id;

  GET DIAGNOSTICS result_count = ROW_COUNT;

  IF result_count = 0 THEN
    RETURN json_build_object('success', false, 'message', 'Template not found');
  END IF;

  RETURN json_build_object('success', true, 'message', 'Template activated');
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.activate_template_version(uuid) FROM PUBLIC, anon;

-- RLS helpers: only answer for the caller.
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
    AND role = 'admin'
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.has_module_access(user_id uuid, module_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce($1 = auth.uid(), false) AND EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = $1
    AND $2 = ANY(modules)
  );
$function$;
-- Only referenced by policies scoped to `authenticated`.
REVOKE EXECUTE ON FUNCTION public.has_module_access(uuid, text) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.has_module_prefix(user_id uuid, module_prefix text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce($1 = auth.uid(), false) AND EXISTS (
    SELECT 1
    FROM user_profiles up,
         unnest(up.modules) AS module
    WHERE up.id = $1
      AND module LIKE $2 || '%'
  );
$function$;

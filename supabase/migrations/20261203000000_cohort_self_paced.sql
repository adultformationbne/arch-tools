-- Self-paced cohorts: every session is open to participants from the day they
-- enrol, instead of unlocking as an admin advances current_session.
-- Used for rolling, solo cohorts (e.g. ACCF Module 3 self-paced).
ALTER TABLE public.courses_cohorts
	ADD COLUMN IF NOT EXISTS self_paced boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.courses_cohorts.self_paced IS
	'When true, participants (role student) can open every session of the module immediately; current_session no longer gates their access.';

-- Saved NRSV gospel text, one row per lectionary reference.
--
-- Publishing used to fetch the gospel from bible.oremus.org at the moment of
-- publishing, so an oremus outage meant posts went out without the gospel
-- (9-10 Dec 2026). The text is now read from here first; oremus, when it
-- answers, only fills gaps, and an admin can paste text for any reference.
--
-- reference_key is the reference in a canonical form (see gospelKey() in
-- src/lib/server/gospel-text.ts) so "Luke 7:36 – 8:3" and "Luke 7:36-8:3", or
-- "John 1:6-8.19-28" and "John 1:6-8, 19-28", share a row.
--
-- Server-only: RLS on with no policies; reached through supabaseAdmin.

CREATE TABLE public.dgr_gospel_texts (
	reference_key text PRIMARY KEY,
	reference text NOT NULL,
	text text NOT NULL CHECK (length(btrim(text)) > 0),
	source text NOT NULL CHECK (source IN ('wordpress_archive', 'oremus', 'manual')),
	updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dgr_gospel_texts ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.dgr_gospel_texts IS
	'Saved NRSV gospel text by lectionary reference; read before oremus when publishing DGR. Server-only.';

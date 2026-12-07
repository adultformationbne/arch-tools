/**
 * Gospel text for DGR posts, saved by lectionary reference.
 *
 * Publishing used to fetch the NRSV gospel from bible.oremus.org at the moment
 * of publishing, so when oremus went down (Dec 2026) posts went out without the
 * gospel. Now the text is read from dgr_gospel_texts first. Oremus, when it
 * answers, only fills gaps, and whatever it returns is saved so the same
 * reference never needs it again. Admins can paste text for any reference
 * (Edit Readings in the DGR dashboard), which is the route for passages we have
 * never published.
 */

import { supabaseAdmin } from '$lib/server/supabase.js';
import {
	cleanGospelText,
	expandGospelReference,
	normalizeScriptureReference
} from '$lib/utils/dgr-common.js';

const TABLE = 'dgr_gospel_texts';

export type GospelTextSource = 'wordpress_archive' | 'oremus' | 'manual';

export interface GospelTextResult {
	text: string;
	/** Where the text came from on this call; absent when there is no text. */
	from?: 'saved' | 'oremus';
	/** Why there is no text. Set only when text is empty. */
	error?: string;
}

/**
 * Canonical form of a reference, so spelling variants share one row:
 * "Luke 7:36 – 8:3" / "Luke 7:36-8:3", "John 1:6-8.19-28" / "John 1:6-8, 19-28",
 * "Mt 11:28-30" / "Matthew 11:28-30".
 */
export function gospelKey(reference: string): string {
	const expanded = expandGospelReference((reference || '').trim()).replace(/[\u2010-\u2015\u2212]/g, '-');
	return normalizeScriptureReference(expanded).replace(/\s+/g, '').toLowerCase();
}

/**
 * Text that is safe to publish as the gospel: plain prose of some length, with
 * nothing that looks like markup or script. An oremus error page once reached a
 * published reflection; this is the last check against that.
 */
export function isPublishableGospelText(text: string): boolean {
	const t = (text || '').trim();
	if (t.length < 40) return false;
	if (/[<>{}]/.test(t)) return false;
	if (/\b(function|overlib|var |return nd)\b/i.test(t)) return false;
	return true;
}

/** Saved text for a reference, or null. */
export async function getSavedGospelText(
	reference: string
): Promise<{ text: string; source: GospelTextSource; reference: string; updated_at: string } | null> {
	const key = gospelKey(reference);
	if (!key) return null;

	const { data, error } = await supabaseAdmin
		.from(TABLE)
		.select('text, source, reference, updated_at')
		.eq('reference_key', key)
		.maybeSingle();

	if (error) {
		console.error('[gospel-text] lookup failed:', error.message);
		return null;
	}
	return data as any;
}

/** Saved texts for many references at once, keyed by gospelKey(). */
export async function getSavedGospelTexts(references: string[]): Promise<Map<string, string>> {
	const keys = [...new Set(references.map(gospelKey).filter(Boolean))];
	const map = new Map<string, string>();
	if (keys.length === 0) return map;

	const { data, error } = await supabaseAdmin
		.from(TABLE)
		.select('reference_key, text')
		.in('reference_key', keys);

	if (error) {
		console.error('[gospel-text] bulk lookup failed:', error.message);
		return map;
	}
	for (const row of data || []) map.set(row.reference_key, row.text);
	return map;
}

/**
 * Save text for a reference. 'manual' overwrites whatever is there; the other
 * sources only fill an empty slot, so they never replace text an admin entered.
 */
export async function saveGospelText(
	reference: string,
	text: string,
	source: GospelTextSource,
	userId?: string | null
): Promise<{ success: boolean; error?: string }> {
	const key = gospelKey(reference);
	const clean = (text || '').replace(/\s+/g, ' ').trim();

	if (!key) return { success: false, error: 'No reference given' };
	if (!isPublishableGospelText(clean)) {
		return {
			success: false,
			error: 'That does not look like gospel text (too short, or it contains markup)'
		};
	}

	const row = {
		reference_key: key,
		reference: reference.trim(),
		text: clean,
		source,
		updated_by: userId || null,
		updated_at: new Date().toISOString()
	};

	const { error } = await supabaseAdmin
		.from(TABLE)
		.upsert(row, { onConflict: 'reference_key', ignoreDuplicates: source !== 'manual' });

	if (error) {
		console.error('[gospel-text] save failed:', error.message);
		return { success: false, error: error.message };
	}
	return { success: true };
}

/**
 * Pull the scripture out of an oremus page, or return null.
 *
 * Returning null matters more than the extraction does: oremus answers an
 * unparseable reference with a normal 200 whose body is its own error page.
 */
export function extractOremusScripture(html: string): string | null {
	if (html.includes('<blockquote>')) {
		const start = html.indexOf('<blockquote>');
		const end = html.indexOf('</blockquote>');
		if (start !== -1 && end > start) return html.substring(start, end + 13);
	}

	if (html.includes('class="bibletext"')) {
		const start = html.indexOf('<div class="bibletext"');
		const end = html.indexOf('</div>', start);
		if (start !== -1 && end > start) return html.substring(start, end + 6);
	}

	if (html.includes('<div class="passage">')) {
		const start = html.indexOf('<div class="passage">');
		const end = html.indexOf('</div>', start);
		if (start !== -1 && end > start) return html.substring(start, end + 6);
	}

	return null;
}

export const OREMUS_HEADERS = {
	'User-Agent':
		'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
	Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
	'Accept-Language': 'en-AU,en;q=0.9'
};

/**
 * Fetch and clean one passage from oremus. A dead oremus server hangs for over
 * a minute before the connection fails, so every attempt has a timeout.
 */
export async function fetchGospelTextFromOremus(
	reference: string,
	{ attempts = 2, timeoutMs = 10_000 }: { attempts?: number; timeoutMs?: number } = {}
): Promise<GospelTextResult> {
	const passage = encodeURIComponent(normalizeScriptureReference(expandGospelReference(reference)));
	const url = `https://bible.oremus.org/?version=NRSVAE&passage=${passage}&vnum=yes&fnote=no&show_ref=no&headings=no`;
	let lastError = 'oremus did not answer';

	for (let attempt = 1; attempt <= attempts; attempt++) {
		try {
			const response = await fetch(url, {
				headers: OREMUS_HEADERS,
				signal: AbortSignal.timeout(timeoutMs)
			});
			if (!response.ok) {
				lastError = `oremus error ${response.status}`;
			} else {
				const scripture = extractOremusScripture(await response.text());
				if (!scripture) {
					// A parse failure will not fix itself on retry.
					return { text: '', error: `oremus returned no passage for ${reference}` };
				}
				const text = cleanGospelText(scripture);
				if (isPublishableGospelText(text)) return { text, from: 'oremus' };
				return { text: '', error: `oremus text for ${reference} was empty after cleaning` };
			}
		} catch (err) {
			const name = err instanceof Error ? err.name : '';
			lastError =
				name === 'TimeoutError' || name === 'AbortError'
					? `oremus timed out after ${timeoutMs / 1000}s`
					: `oremus unreachable (${err instanceof Error ? err.message : 'unknown error'})`;
		}
		if (attempt < attempts) await new Promise((r) => setTimeout(r, 1000));
	}

	return { text: '', error: lastError };
}

/**
 * The gospel text for a reference: saved copy first, then oremus (saving what
 * it returns). Never throws; an empty text comes with an error saying why.
 */
export async function getGospelText(
	reference: string,
	options?: { attempts?: number; timeoutMs?: number }
): Promise<GospelTextResult> {
	if (!reference) return { text: '', error: 'No gospel reference found in readings data' };

	const saved = await getSavedGospelText(reference);
	if (saved?.text) return { text: saved.text, from: 'saved' };

	const fetched = await fetchGospelTextFromOremus(reference, options);
	if (fetched.text) {
		await saveGospelText(reference, fetched.text, 'oremus');
		return fetched;
	}

	return {
		text: '',
		error: `No saved gospel text for ${reference}, and ${fetched.error}. Add it under Edit Readings in the DGR dashboard.`
	};
}

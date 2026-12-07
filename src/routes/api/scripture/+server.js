import { json, error } from '@sveltejs/kit';
import { normalizeScriptureReference, escapeHtml } from '$lib/utils/dgr-common.js';
import {
	extractOremusScripture,
	getSavedGospelText,
	OREMUS_HEADERS
} from '$lib/server/gospel-text';

export async function GET({ url }) {

	try {
		const passage = url.searchParams.get('passage');
		const version = url.searchParams.get('version') || 'NRSVAE';
		const vnum = url.searchParams.get('vnum') || 'yes';
		const fnote = url.searchParams.get('fnote') || 'no';
		const show_ref = url.searchParams.get('show_ref') || 'yes';
		const headings = url.searchParams.get('headings') || 'yes';


		if (!passage) {
			throw error(400, 'Passage parameter is required');
		}

		// Gospel text we have saved (NRSV) is served without asking oremus, which
		// may be down. It is plain text, so callers get it as one paragraph, without
		// verse numbers.
		if (version === 'NRSVAE') {
			const saved = await getSavedGospelText(passage);
			if (saved?.text) {
				return json({
					passage,
					normalizedPassage: normalizeScriptureReference(passage),
					version,
					content: `<p>${escapeHtml(saved.text)}</p>`,
					cached: true,
					success: true
				});
			}
		}

		// Lectionary references such as "Matthew 15:1-2.10-14" separate verse
		// groups with dots, which oremus rejects. Normalise before asking.
		const normalizedPassage = normalizeScriptureReference(passage);
		const encodedPassage = encodeURIComponent(normalizedPassage);
		const bibleUrl = `https://bible.oremus.org/?version=${version}&passage=${encodedPassage}&vnum=${vnum}&fnote=${fnote}&show_ref=${show_ref}&headings=${headings}`;


		// A dead oremus server hangs for over a minute before failing.
		const response = await fetch(bibleUrl, {
			headers: OREMUS_HEADERS,
			signal: AbortSignal.timeout(15_000)
		});

		if (!response.ok) {
			throw error(response.status, `Bible API error: ${response.statusText}`);
		}

		const html = await response.text();

		const scriptureContent = extractOremusScripture(html);

		// No container means oremus did not return a passage — most often because
		// it could not parse the reference, which it reports in a 200. Failing here
		// is the whole point: callers treat success as publishable scripture.
		if (!scriptureContent) {
			const reason = html.match(/invalid bible reference:\s*([^<]+)/i);
			console.error(
				`[scripture] no passage returned for "${normalizedPassage}"` +
					(reason ? ` — oremus: invalid bible reference: ${reason[1].trim()}` : '')
			);
			throw error(
				502,
				reason
					? `Bible reference not recognised: ${normalizedPassage}`
					: `No scripture text returned for: ${normalizedPassage}`
			);
		}

		const result = {
			passage,
			normalizedPassage,
			version,
			content: scriptureContent,
			success: true
		};

		return json(result);
	} catch (err) {
		console.error('❌ Scripture API error:', err);

		if (err.status) {
			throw err;
		}

		throw error(500, `Failed to fetch scripture: ${err.message}`);
	}
}

#!/usr/bin/env node
/**
 * Seed dgr_gospel_texts from the DGR posts already on WordPress.
 *
 * Every DGR post renders its gospel as a "Gospel Reading" heading with the
 * reference, an "NRSV" label, and the full text. This reads those back out so
 * publishing has the text without asking oremus. Rows only fill empty slots:
 * text an admin entered, or anything already saved, is never replaced.
 *
 * Usage:
 *   node scripts/seed-dgr-gospel-texts.js [--dry-run]
 *
 * Safe to re-run; it reads WordPress (public REST API) and inserts what is new.
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { expandGospelReference, normalizeScriptureReference } from '../src/lib/utils/dgr-common.js';

dotenv.config();

const DRY_RUN = process.argv.includes('--dry-run');
const WORDPRESS_URL = process.env.WORDPRESS_URL;

const supabase = createClient(process.env.PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Must match gospelKey() in src/lib/server/gospel-text.ts. */
function gospelKey(reference) {
	const expanded = expandGospelReference((reference || '').trim()).replace(/[\u2010-\u2015\u2212]/g, '-');
	return normalizeScriptureReference(expanded).replace(/\s+/g, '').toLowerCase();
}

/** Must match isPublishableGospelText() in src/lib/server/gospel-text.ts. */
function isPublishable(text) {
	const t = (text || '').trim();
	if (t.length < 40) return false;
	if (/[<>{}]/.test(t)) return false;
	if (/\b(function|overlib|var |return nd)\b/i.test(t)) return false;
	return true;
}

const ENTITIES = {
	amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
	lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
	mdash: '—', ndash: '–', hellip: '…'
};

function decode(html) {
	return html
		.replace(/<[^>]+>/g, ' ')
		.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
		.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
		.replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
		.replace(/\s+/g, ' ')
		.trim();
}

const GOSPEL_BLOCK = /Gospel Reading<\/div>\s*<h2[^>]*>\s*([\s\S]*?)\s*<\/h2>[\s\S]*?NRSV<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/;

async function fetchAllPosts() {
	const posts = [];
	for (let page = 1; ; page++) {
		const url = `${WORDPRESS_URL}/wp-json/wp/v2/posts?per_page=100&page=${page}&search=${encodeURIComponent('Daily Gospel')}&_fields=id,date,content`;
		const response = await fetch(url);
		if (response.status === 400) break; // past the last page
		if (!response.ok) throw new Error(`WordPress ${response.status} on page ${page}`);
		const batch = await response.json();
		posts.push(...batch);
		const totalPages = Number(response.headers.get('x-wp-totalpages') || page);
		console.log(`  page ${page}/${totalPages}: ${batch.length} posts`);
		if (page >= totalPages) break;
	}
	return posts;
}

async function main() {
	if (!WORDPRESS_URL) throw new Error('WORDPRESS_URL is not set');

	console.log(`Reading DGR posts from ${WORDPRESS_URL} ...`);
	const posts = await fetchAllPosts();

	// Newest first, so a passage published more than once keeps its latest text.
	posts.sort((a, b) => (a.date < b.date ? 1 : -1));

	const byKey = new Map();
	let withBlock = 0;
	let rejected = 0;
	for (const post of posts) {
		const match = post.content?.rendered?.match(GOSPEL_BLOCK);
		if (!match) continue;
		withBlock++;
		const reference = decode(match[1]);
		const text = decode(match[2]);
		if (!reference || !isPublishable(text)) {
			rejected++;
			continue;
		}
		const key = gospelKey(reference);
		if (!byKey.has(key)) byKey.set(key, { reference_key: key, reference, text, source: 'wordpress_archive' });
	}

	console.log(`${posts.length} posts, ${withBlock} with gospel text, ${rejected} rejected, ${byKey.size} distinct references`);

	const { data: existing, error } = await supabase.from('dgr_gospel_texts').select('reference_key');
	if (error) throw error;
	const have = new Set((existing || []).map((r) => r.reference_key));
	const rows = [...byKey.values()].filter((r) => !have.has(r.reference_key));

	console.log(`${have.size} already saved, ${rows.length} to insert`);
	if (DRY_RUN || rows.length === 0) return;

	for (let i = 0; i < rows.length; i += 100) {
		const chunk = rows.slice(i, i + 100);
		const { error: insertError } = await supabase
			.from('dgr_gospel_texts')
			.upsert(chunk, { onConflict: 'reference_key', ignoreDuplicates: true });
		if (insertError) throw insertError;
	}
	console.log('Done.');
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});

import { json } from '@sveltejs/kit';
import { supabaseAdmin } from '$lib/server/supabase.js';
import { findGospelReference, parseReadingsString } from '$lib/utils/dgr-common.js';
import { requireModule } from '$lib/server/auth';
import { getGospelText, getSavedGospelText, saveGospelText } from '$lib/server/gospel-text';
import { getReadingsForEntries, snapshotReadingsOnSubmit } from '$lib/server/dgr-readings.js';

export async function GET({ url, locals }) {
	const { user } = await locals.safeGetSession();
	if (!user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const days = parseInt(url.searchParams.get('days') || '90');
	const status = url.searchParams.get('status');

	try {
		const startDate = new Date().toISOString().split('T')[0];
		const endDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

		// 1. Fetch calendar metadata from ordo tables (no readings JOIN - readings come from dgr_schedule)
		const { data: calendarData, error: calendarError } = await supabaseAdmin
			.from('ordo_calendar')
			.select(`
				calendar_date,
				liturgical_name,
				liturgical_rank,
				liturgical_season,
				liturgical_week
			`)
			.gte('calendar_date', startDate)
			.lte('calendar_date', endDate)
			.order('calendar_date', { ascending: true });

		if (calendarError) {
			console.error('Failed to fetch calendar data:', calendarError);
			throw calendarError;
		}

		// 2. Fetch actual schedule entries (rows only exist when activity has occurred)
		let scheduleQuery = supabaseAdmin
			.from('dgr_schedule')
			.select(
				`
				*,
				contributor:dgr_contributors(name, title, email, access_token, schedule_pattern)
			`
			)
			.gte('date', startDate)
			.lte('date', endDate);

		if (status) {
			scheduleQuery = scheduleQuery.eq(
				'status',
				/** @type {'submitted' | 'pending' | 'approved' | 'published'} */ (status)
			);
		}

		const { data: scheduleEntries, error: scheduleError } = await scheduleQuery;

		if (scheduleError) throw scheduleError;

		// Create schedule lookup map
		const scheduleMap = new Map();
		scheduleEntries.forEach((entry) => {
			scheduleMap.set(entry.date, entry);
		});

		// 3. Fetch assignment rules
		const { data: rules, error: rulesError } = await supabaseAdmin
			.from('dgr_assignment_rules')
			.select('*')
			.eq('active', true)
			.order('priority', { ascending: true });

		if (rulesError) {
			console.error('Failed to fetch assignment rules:', rulesError);
		}

		// Build calendar season lookup for rule checking
		const calendarSeasonMap = new Map();
		calendarData.forEach((cal) => {
			calendarSeasonMap.set(cal.calendar_date, {
				season: cal.liturgical_season,
				rank: cal.liturgical_rank,
				name: cal.liturgical_name
			});
		});

		// Check if a date should skip patterns based on rules
		function shouldSkipPattern(date) {
			const calInfo = calendarSeasonMap.get(date);
			if (!calInfo || !rules) return false;

			for (const rule of rules) {
				if (rule.action_type !== 'skip_pattern') continue;

				// Check season condition
				if (rule.condition_season && calInfo.season) {
					if (calInfo.season.toLowerCase() === rule.condition_season.toLowerCase()) {
						return true;
					}
				}

				// Check day type condition
				if (rule.condition_day_type && calInfo.rank) {
					if (calInfo.rank.toLowerCase().includes(rule.condition_day_type.toLowerCase())) {
						return true;
					}
				}

				// Check liturgical day name contains
				if (rule.condition_liturgical_day_contains && calInfo.name) {
					if (calInfo.name.toLowerCase().includes(rule.condition_liturgical_day_contains.toLowerCase())) {
						return true;
					}
				}
			}

			return false;
		}

		// 4. Fetch contributors with patterns (for virtual assignments)
		const { data: contributors, error: contribError } = await supabaseAdmin
			.from('dgr_contributors')
			.select('id, name, email, access_token, schedule_pattern')
			.eq('active', true);

		if (contribError) throw contribError;

		// Build pattern lookup: date -> contributor (respecting rules)
		const patternMap = new Map();
		contributors.forEach((contrib) => {
			/** @type {{ type: string, value: any } | null} */
			const pattern = /** @type {any} */ (contrib.schedule_pattern) || null;
			if (!pattern || !pattern.type) return;
			const dates = calculatePatternDates(pattern, startDate, endDate);

			dates.forEach((date) => {
				// Skip if rules say to skip patterns for this date
				if (shouldSkipPattern(date)) return;

				// Only set if no pattern already exists for this date
				if (!patternMap.has(date)) {
					patternMap.set(date, {
						id: contrib.id,
						name: contrib.name,
						email: contrib.email,
						access_token: contrib.access_token,
						pattern_type: pattern.type,
						pattern_value: pattern.value
					});
				}
			});
		});

		// 4. Build calendar-first response
		// Use helper to get readings: pending = fresh from lectionary, non-pending = snapshot
		const scheduleEntriesArray = Array.from(scheduleMap.values());
		const readingsMap = await getReadingsForEntries(scheduleEntriesArray);

		const calendar = calendarData.map((cal) => {
			const date = cal.calendar_date;
			const patternContributor = patternMap.get(date) || null;
			// An empty row with no contributor (e.g. after an unassign) doesn't block the
			// pattern - matches get_contributor_assigned_dates(), so admin and contributor agree
			const rawEntry = scheduleMap.get(date) || null;
			const isEmptyPlaceholder =
				rawEntry && !rawEntry.contributor_id && !rawEntry.reflection_content?.trim();
			const scheduleEntry = isEmptyPlaceholder && patternContributor ? null : rawEntry;

			// Get readings from helper (respects pending vs non-pending status)
			let readings = null;
			let readingsSource = null;
			if (scheduleEntry) {
				const readingsResult = readingsMap.get(scheduleEntry.id);
				if (readingsResult?.reading) {
					readings = {
						first_reading: readingsResult.reading.first_reading || null,
						psalm: readingsResult.reading.psalm || null,
						second_reading: readingsResult.reading.second_reading || null,
						gospel: readingsResult.reading.gospel_reading || scheduleEntry?.gospel_reference || null
					};
					readingsSource = readingsResult.source;
				}
			}

			return {
				date,
				liturgical_day: cal.liturgical_name,
				liturgical_season: cal.liturgical_season,
				liturgical_week: cal.liturgical_week,
				liturgical_rank: cal.liturgical_rank,
				readings,
				readings_source: readingsSource, // 'snapshot' or 'lectionary' - useful for debugging
				// Actual schedule row (null if no activity yet)
				schedule: scheduleEntry
					? {
							id: scheduleEntry.id,
							contributor_id: scheduleEntry.contributor_id,
							contributor: scheduleEntry.contributor,
							status: scheduleEntry.status,
							submission_token: scheduleEntry.submission_token,
							reflection_title: scheduleEntry.reflection_title,
							reflection_content: scheduleEntry.reflection_content,
							gospel_quote: scheduleEntry.gospel_quote,
							gospel_reference: scheduleEntry.gospel_reference,
							readings_data: scheduleEntry.readings_data,
							liturgical_date: scheduleEntry.liturgical_date,
							reminder_history: scheduleEntry.reminder_history,
							approved_at: scheduleEntry.approved_at,
							published_at: scheduleEntry.published_at,
							created_at: scheduleEntry.created_at,
							updated_at: scheduleEntry.updated_at
						}
					: null,
				// Virtual pattern-based contributor (shown in UI but no row exists)
				pattern_contributor: patternContributor
			};
		});

		return json({ calendar });
	} catch (error) {
		console.error('Schedule fetch error:', error);
		return json({ error: error.message }, { status: 500 });
	}
}

// Helper function to calculate dates from pattern
// Supports both single value and array of values
function calculatePatternDates(pattern, startDate, endDate) {
	const dates = [];

	// Parse dates as UTC to avoid timezone issues
	const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
	const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
	const start = new Date(Date.UTC(startYear, startMonth - 1, startDay));
	const end = new Date(Date.UTC(endYear, endMonth - 1, endDay));

	// Support both 'value' (single) and 'values' (array) for backward compatibility
	const getValues = (pattern) => {
		if (pattern.values && Array.isArray(pattern.values)) {
			return pattern.values;
		}
		if (pattern.value !== undefined) {
			return [pattern.value];
		}
		return [];
	};

	// Helper to format date as YYYY-MM-DD
	const formatDate = (d) => {
		const year = d.getUTCFullYear();
		const month = String(d.getUTCMonth() + 1).padStart(2, '0');
		const day = String(d.getUTCDate()).padStart(2, '0');
		return `${year}-${month}-${day}`;
	};

	if (pattern.type === 'day_of_month') {
		const daysOfMonth = getValues(pattern);

		for (const dayOfMonth of daysOfMonth) {
			// Walk month by month from the 1st: stepping from the start day would stop
			// before a final partial month and skip months after a 29th-31st start.
			const current = new Date(Date.UTC(startYear, startMonth - 1, 1));

			while (current <= end) {
				// Check if this day exists in this month (e.g., 31st doesn't exist in Feb)
				const lastDayOfMonth = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 0)).getUTCDate();

				if (dayOfMonth <= lastDayOfMonth) {
					const testDate = new Date(Date.UTC(
						current.getUTCFullYear(),
						current.getUTCMonth(),
						dayOfMonth
					));

					if (testDate >= start && testDate <= end) {
						dates.push(formatDate(testDate));
					}
				}

				// Move to next month
				current.setUTCMonth(current.getUTCMonth() + 1);
			}
		}
	} else if (pattern.type === 'day_of_week') {
		const targetDays = getValues(pattern); // 0=Sunday, 6=Saturday
		const current = new Date(start);

		while (current <= end) {
			if (targetDays.includes(current.getUTCDay())) {
				dates.push(formatDate(current));
			}
			current.setUTCDate(current.getUTCDate() + 1);
		}
	}

	// Sort and deduplicate
	return [...new Set(dates)].sort();
}

export async function POST(event) {
	const { request, locals, url } = event;
	const { user } = await locals.safeGetSession();
	if (!user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const { action, ...data } = await request.json();

		switch (action) {
			case 'update_assignment':
				return await updateAssignment(data);
			case 'assign_contributor':
				return await assignContributor(data);
			case 'approve_reflection':
				return await approveReflection(data);
			case 'update_status':
				return await updateStatus(data);
			case 'create_with_status':
				return await createWithStatus(data);
			case 'update_readings':
				if (data.gospelText !== undefined) await requireModule(event, 'dgr');
				return await updateReadings({ ...data, userId: user.id });
			case 'get_gospel_text':
				await requireModule(event, 'dgr');
				return await getGospelTextForReference(data);
			case 'clear_reflection':
				return await clearReflection(data);
			case 'send_to_wordpress':
				return await sendToWordPress({ ...data, origin: url.origin, cookie: request.headers.get('cookie') });
			case 'save_reflection':
				return await saveReflection(data);
			default:
				return json({ error: 'Invalid action' }, { status: 400 });
		}
	} catch (error) {
		// requireModule() throws a SvelteKit HttpError (403); keep its status.
		if (error?.status && error?.body?.message) {
			return json({ error: error.body.message }, { status: error.status });
		}
		console.error('Schedule API error:', error);
		return json({ error: error.message }, { status: 500 });
	}
}

/**
 * Create a new schedule entry for a date with a contributor assignment.
 * Used when admin manually assigns a contributor to a calendar date.
 */
async function assignContributor({ date, contributorId }) {
	try {
		// Check if entry already exists for this date
		const { data: existing } = await supabaseAdmin
			.from('dgr_schedule')
			.select('id')
			.eq('date', date)
			.maybeSingle();

		if (existing) {
			// Update existing entry instead (handles unassign case too)
			return await updateAssignment({ scheduleId: existing.id, contributorId });
		}

		// Can't create a new entry without a contributor
		if (!contributorId) {
			return json({ success: true, message: 'No entry to unassign' });
		}

		// Get contributor details
		const { data: contributor } = await supabaseAdmin
			.from('dgr_contributors')
			.select('email')
			.eq('id', contributorId)
			.single();

		if (!contributor) {
			throw new Error('Contributor not found');
		}

		// Generate submission token
		const { data: token } = await supabaseAdmin.rpc('generate_submission_token');

		// SSOT pattern: Don't populate readings_data for pending entries
		// Readings will be fetched fresh from lectionary when displaying
		// and snapshotted only on submit

		// Create schedule entry (readings_data stays NULL for pending)
		/** @type {{ date: any, contributor_id: any, contributor_email: string | null, submission_token: string | null, status: 'pending' }} */
		const scheduleEntry = {
			date,
			contributor_id: contributorId,
			contributor_email: contributor.email,
			submission_token: token,
			status: 'pending'
			// readings_data: NULL - will be fetched from lectionary on display
		};

		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.insert(scheduleEntry)
			.select(`
				*,
				contributor:dgr_contributors(name, title, email, access_token, schedule_pattern)
			`)
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

async function updateAssignment({ scheduleId, contributorId }) {
	try {
		// Handle unassign case (empty string or null)
		if (!contributorId) {
			const { data, error } = await supabaseAdmin
				.from('dgr_schedule')
				.update({
					contributor_id: null,
					contributor_email: null
				})
				.eq('id', scheduleId)
				.select()
				.single();

			if (error) throw error;

			return json({ success: true, schedule: data });
		}

		// Normal assignment - look up contributor email
		const { data: contributor } = await supabaseAdmin
			.from('dgr_contributors')
			.select('email')
			.eq('id', contributorId)
			.single();

		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.update({
				contributor_id: contributorId,
				contributor_email: contributor?.email
			})
			.eq('id', scheduleId)
			.select()
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

async function approveReflection({ scheduleId }) {
	try {
		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.update({
				status: 'approved',
				approved_at: new Date().toISOString()
			})
			.eq('id', scheduleId)
			.select()
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

async function updateStatus({ scheduleId, status }) {
	try {
		// Validate status
		const validStatuses = ['pending', 'submitted', 'approved', 'published'];
		if (!validStatuses.includes(status)) {
			throw new Error('Invalid status value');
		}

		const updateData = { status };

		// Set timestamp based on status
		if (status === 'approved') {
			updateData.approved_at = new Date().toISOString();
		} else if (status === 'published') {
			updateData.published_at = new Date().toISOString();
		}

		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.update(updateData)
			.eq('id', scheduleId)
			.select()
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

/**
 * Create a new schedule entry with a specific status.
 * Used for pattern-based entries when status is changed in UI.
 */
async function createWithStatus({ date, contributorId, status }) {
	try {
		// Validate status
		const validStatuses = ['pending', 'submitted', 'approved', 'published'];
		if (!validStatuses.includes(status)) {
			throw new Error('Invalid status value');
		}

		// For new entries (pattern-based), only 'pending' makes sense
		// Can't mark as submitted/approved/published without content
		if (status !== 'pending') {
			throw new Error('Cannot set status to ' + status + ' without content. Assign the date first, then the contributor can submit.');
		}

		// Check if entry already exists for this date
		const { data: existing } = await supabaseAdmin
			.from('dgr_schedule')
			.select('id, contributor_id')
			.eq('date', date)
			.maybeSingle();

		if (existing) {
			// An empty placeholder row is shown as the pattern contributor, so claim it for them
			if (contributorId && !existing.contributor_id) {
				await assignContributor({ date, contributorId });
			}
			// Update existing entry instead
			return await updateStatus({ scheduleId: existing.id, status });
		}

		// Get contributor details if provided
		let contributor = null;
		if (contributorId) {
			const { data: contrib } = await supabaseAdmin
				.from('dgr_contributors')
				.select('email')
				.eq('id', contributorId)
				.single();
			contributor = contrib;
		}

		// Generate submission token
		const { data: token } = await supabaseAdmin.rpc('generate_submission_token');

		// SSOT pattern: Don't populate readings_data for pending entries
		// Readings will be fetched fresh from lectionary when displaying
		// and snapshotted only on submit

		// Create schedule entry (readings_data stays NULL for pending)
		const scheduleEntry = {
			date,
			contributor_id: contributorId || null,
			contributor_email: contributor?.email || null,
			submission_token: token,
			status
			// readings_data: NULL - will be fetched from lectionary on display
		};

		// Set timestamp based on status
		if (status === 'approved') {
			scheduleEntry.approved_at = new Date().toISOString();
		} else if (status === 'published') {
			scheduleEntry.published_at = new Date().toISOString();
		}

		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.insert(scheduleEntry)
			.select(`
				*,
				contributor:dgr_contributors(name, title, email, access_token, schedule_pattern)
			`)
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

/**
 * The saved gospel text for a reference, for the Edit Readings box.
 */
async function getGospelTextForReference({ reference }) {
	if (!reference || typeof reference !== 'string') {
		return json({ error: 'reference is required' }, { status: 400 });
	}
	const saved = await getSavedGospelText(reference);
	return json({
		success: true,
		text: saved?.text || '',
		source: saved?.source || null,
		updatedAt: saved?.updated_at || null
	});
}

async function updateReadings({ scheduleId, readings, gospelText, userId }) {
	try {
		// Gospel text pasted by an admin is saved by reference, so every date that
		// uses this gospel gets it. Check it first so a bad paste saves nothing.
		const pastedText = typeof gospelText === 'string' ? gospelText.trim() : '';
		if (pastedText && !readings?.gospel) {
			return json({ error: 'Enter the gospel reference for this text' }, { status: 400 });
		}
		if (pastedText) {
			const existing = await getSavedGospelText(readings.gospel);
			if (existing?.text !== pastedText.replace(/\s+/g, ' ')) {
				const saved = await saveGospelText(readings.gospel, pastedText, 'manual', userId);
				if (!saved.success) {
					return json({ error: `Gospel text not saved: ${saved.error}` }, { status: 400 });
				}
			}
		}

		// Build the readings_data JSONB object
		/** @type {Record<string, any>} */
		const readingsData = {};

		if (readings.firstReading) {
			readingsData.first_reading = {
				source: readings.firstReading,
				text: '',
				heading: ''
			};
		}

		if (readings.psalm) {
			readingsData.psalm = {
				source: readings.psalm,
				text: ''
			};
		}

		if (readings.secondReading) {
			readingsData.second_reading = {
				source: readings.secondReading,
				text: '',
				heading: ''
			};
		}

		if (readings.gospel) {
			readingsData.gospel = {
				source: readings.gospel,
				text: '',
				heading: ''
			};
		}

		// Build combined_sources string
		const sources = [];
		if (readings.firstReading) sources.push(readings.firstReading);
		if (readings.psalm) sources.push(readings.psalm);
		if (readings.secondReading) sources.push(readings.secondReading);
		if (readings.gospel) sources.push(readings.gospel);
		readingsData.combined_sources = sources.join('; ');

		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.update({
				gospel_reference: readings.gospel || null, // Keep for backward compatibility
				readings_data: readingsData,
				updated_at: new Date().toISOString()
			})
			.eq('id', scheduleId)
			.select()
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

async function saveReflection({
	scheduleId,
	contributorId,
	date,
	liturgicalDate,
	readings,
	title,
	gospelQuote,
	content,
	authorName,
	status,
	// Legacy parameters for backward compatibility
	id,
	reflection_title,
	gospel_quote,
	reflection_content
}) {
	try {
		// Handle legacy parameters
		if (id && !scheduleId) scheduleId = id;
		if (reflection_title && !title) title = reflection_title;
		if (gospel_quote && !gospelQuote) gospelQuote = gospel_quote;
		if (reflection_content && !content) content = reflection_content;

		// If scheduleId exists, update existing entry
		if (scheduleId) {
			const updateData = {
				reflection_title: title,
				gospel_quote: gospelQuote,
				reflection_content: content,
				updated_at: new Date().toISOString()
			};

			// Add optional fields if provided
			if (liturgicalDate) updateData.liturgical_date = liturgicalDate;
			if (status) updateData.status = status;
			if (status === 'approved') updateData.approved_at = new Date().toISOString();
			if (status === 'published') updateData.published_at = new Date().toISOString();

			// Parse readings string into JSONB structure (intelligently detects reading types)
			if (readings) {
				const readingsData = parseReadingsString(readings);
				if (readingsData) {
					updateData.readings_data = readingsData;
					updateData.gospel_reference = readingsData.gospel?.source || null;
				}
			}

			const { data, error } = await supabaseAdmin
				.from('dgr_schedule')
				.update(updateData)
				.eq('id', scheduleId)
				.select()
				.single();

			if (error) throw error;

			return json({ success: true, schedule: data });
		}

		// If contributorId exists (pattern-based entry), create new schedule entry
		if (contributorId && date) {
			// Get contributor details
			const { data: contributor } = await supabaseAdmin
				.from('dgr_contributors')
				.select('email')
				.eq('id', contributorId)
				.single();

			// Generate submission token
			const { data: token } = await supabaseAdmin.rpc('generate_submission_token');

			// Parse readings string into JSONB structure (intelligently detects reading types)
			const readingsData = parseReadingsString(readings);

			// Create new schedule entry with reflection content
			const scheduleEntry = {
				date,
				contributor_id: contributorId,
				contributor_email: contributor?.email,
				submission_token: token,
				liturgical_date: liturgicalDate,
				gospel_reference: readingsData?.gospel?.source || null,
				readings_data: readingsData,
				reflection_title: title,
				gospel_quote: gospelQuote,
				reflection_content: content,
				status: status || 'approved'
			};

			if (status === 'approved') {
				scheduleEntry.approved_at = new Date().toISOString();
			} else if (status === 'published') {
				scheduleEntry.published_at = new Date().toISOString();
			}

			const { data, error } = await supabaseAdmin
				.from('dgr_schedule')
				.insert(scheduleEntry)
				.select()
				.single();

			if (error) throw error;

			return json({ success: true, schedule: data });
		}

		throw new Error('Either scheduleId or contributorId with date is required');
	} catch (error) {
		throw error;
	}
}

async function clearReflection({ scheduleId }) {
	try {
		// Clear only the reflection content, keep contributor/readings/date
		const { data, error } = await supabaseAdmin
			.from('dgr_schedule')
			.update({
				reflection_title: null,
				reflection_content: null,
				gospel_quote: null,
				status: 'pending',
				submitted_at: null,
				approved_at: null,
				published_at: null,
				updated_at: new Date().toISOString()
			})
			.eq('id', scheduleId)
			.select()
			.single();

		if (error) throw error;

		return json({ success: true, schedule: data });
	} catch (error) {
		throw error;
	}
}

async function sendToWordPress({ scheduleId, origin, cookie }) {
	try {
		// Get the schedule entry with all data
		const { data: schedule, error: scheduleError } = await supabaseAdmin
			.from('dgr_schedule')
			.select(`
				*,
				contributor:dgr_contributors(name, title, email)
			`)
			.eq('id', scheduleId)
			.single();

		if (scheduleError) throw scheduleError;

		// Validate required fields
		if (!schedule.reflection_title || !schedule.gospel_quote || !schedule.reflection_content) {
			throw new Error('Missing required fields: title, gospel quote, and content are required');
		}

		/** @type {{ first_reading?: { source?: string }, psalm?: { source?: string }, second_reading?: { source?: string }, gospel?: { source?: string }, combined_sources?: string } | null} */
		const readingsData = /** @type {any} */ (schedule.readings_data);

		// Get gospel reference from readings_data (checks gospel, second_reading, combined_sources)
		const gospelReference = findGospelReference(readingsData, schedule.gospel_reference);

		// Track warnings to return to UI
		const warnings = [];

		// Saved text first; oremus only fills a gap (and its answer is saved).
		const gospel = await getGospelText(gospelReference);
		const gospelFullText = gospel.text;
		const gospelFetchError = gospel.text ? null : gospel.error;

		// Add warning if gospel text couldn't be fetched
		if (gospelFetchError) {
			warnings.push({
				type: 'gospel_text_missing',
				message: `Gospel text could not be fetched: ${gospelFetchError}`,
				details: `The reflection will be published without the full gospel reading. Reference: ${gospelReference || 'none'}`
			});
		}

		// Build readings array from individual sources (each = one pill)
		const readingsArray = [
			readingsData?.first_reading?.source,
			readingsData?.psalm?.source,
			readingsData?.second_reading?.source,
			readingsData?.gospel?.source
		].filter(Boolean);

		// Prepare data for WordPress publish API
		const publishData = {
			date: schedule.date,
			liturgicalDate: schedule.liturgical_date || '',
			readings: readingsData?.combined_sources || '',
			readingsArray,
			title: schedule.reflection_title,
			gospelQuote: schedule.gospel_quote,
			reflectionText: schedule.reflection_content,
			authorName: schedule.contributor?.title
				? `${schedule.contributor.title} ${schedule.contributor.name}`
				: (schedule.contributor?.name || 'Unknown'),
			gospelFullText,
			gospelReference,
			templateKey: 'default'
		};

		// Call the WordPress publish API
		const publishResponse = await fetch(`${origin}/api/dgr/publish`, {
			method: 'POST',
			// Forward the caller's auth cookie so the now-guarded publish route accepts
			// this internal server-to-server request.
			headers: { 'Content-Type': 'application/json', cookie: cookie || '' },
			body: JSON.stringify(publishData)
		});

		const publishResult = await publishResponse.json();

		if (!publishResult.success) {
			throw new Error(publishResult.error || 'WordPress publish failed');
		}

		// Update schedule status to published
		const { data: updated, error: updateError } = await supabaseAdmin
			.from('dgr_schedule')
			.update({
				status: 'published',
				published_at: new Date().toISOString()
			})
			.eq('id', scheduleId)
			.select()
			.single();

		if (updateError) throw updateError;

		return json({
			success: true,
			schedule: updated,
			wordpress: publishResult,
			warnings: warnings.length > 0 ? warnings : undefined
		});
	} catch (error) {
		throw error;
	}
}

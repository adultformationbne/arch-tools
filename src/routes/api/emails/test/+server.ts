/**
 * Unified Test Email API
 *
 * Handles test email sending for all contexts (course, dgr, platform).
 * Supports both sample data and real recipient data.
 *
 * POST /api/emails/test
 * Body: {
 *   context: 'course' | 'dgr' | 'platform',
 *   context_id: string | null,
 *   recipient_id: string | null,  // null = use sample data
 *   to: string,                   // email address to send test to
 *   subject_template: string,
 *   body_template: string,
 *   branding: { name, logo_url, accent_dark }
 * }
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { sendEmail, renderTemplate } from '$lib/utils/email-service.js';
import { createEmailButton } from '$lib/email/email-button';
import { getScheduleDayText } from '$lib/utils/dgr-helpers';
import { generateEmailFromMjml } from '$lib/email/compiler.js';
import { supabaseAdmin } from '$lib/server/supabase.js';
import { RESEND_API_KEY } from '$env/static/private';
import {
	buildCourseVariablesFromEnrollment,
	formatEmailDate,
	type EmailContext
} from '$lib/email/context-config';

// Sample data for each context (matches context-config.ts)
const SAMPLE_DATA: Record<EmailContext, Record<string, string>> = {
	course: {
		firstName: 'John',
		lastName: 'Smith',
		fullName: 'John Smith',
		email: 'john.smith@example.com',
		hubName: 'Sample Hub',
		courseName: 'Sample Course',
		courseSlug: 'sample-course',
		cohortName: 'Sample Cohort 2025',
		startDate: 'January 1, 2025',
		endDate: 'March 31, 2025',
		sessionNumber: '1',
		sessionTitle: 'Introduction',
		currentSession: '1',
		loginLink: 'https://example.com/courses/sample-course',
		loginButton: '',
		dashboardLink: 'https://example.com/courses/sample-course',
		materialsLink: 'https://example.com/courses/sample-course/materials',
		reflectionLink: 'https://example.com/courses/sample-course/reflections',
		supportEmail: 'accf@archdiocesanministries.org.au'
	},
	dgr: {
		contributor_name: 'Jane Doe',
		contributor_first_name: 'Jane',
		contributor_title: '',
		contributor_email: 'jane.doe@example.com',
		write_url: 'https://example.com/dgr/write/sample123',
		write_url_button: createEmailButton('Write Your Reflection', 'https://example.com/dgr/write/sample123', '#009199'),
		schedule_day: 'the 4th of each month',
		due_date: 'Monday, 5 January 2025',
		due_date_text: 'tomorrow',
		due_status: 'due tomorrow',
		publish_date: 'Thursday, 15 January 2025',
		submission_lead_days: '7',
		liturgical_date: 'Second Sunday in Ordinary Time',
		gospel_reference: 'John 2:1-11'
	},
	platform: {
		userName: 'Sample User',
		userEmail: 'sample@example.com',
		platformName: 'Archdiocesan Ministries',
		supportEmail: 'accf@archdiocesanministries.org.au'
	}
};

// Default branding colors
const DEFAULT_COLORS = {
	course: { accentDark: '#334642', accentLight: '#eae2d9', accentDarkest: '#1e2322' },
	dgr: { accentDark: '#009199', accentLight: '#e0f7f8', accentDarkest: '#006b70' },
	platform: { accentDark: '#334642', accentLight: '#eae2d9', accentDarkest: '#1e2322' }
};

export const POST: RequestHandler = async ({ request, locals, url }) => {
	// Auth check
	const { user } = await locals.safeGetSession();
	if (!user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const body = await request.json();
		const {
			context,
			context_id,
			recipient_id,
			to,
			subject_template,
			body_template,
			branding = {},
			preview_only = false // If true, return rendered HTML instead of sending
		} = body;

		// Validate required fields
		if (!context || !['course', 'dgr', 'platform'].includes(context)) {
			return json({ error: 'Invalid context' }, { status: 400 });
		}
		if (!preview_only && !to) {
			return json({ error: 'Missing recipient email (to)' }, { status: 400 });
		}
		if (!subject_template || !body_template) {
			return json({ error: 'Missing subject_template or body_template' }, { status: 400 });
		}

		const origin = url.origin;

		// Build variables - either from real recipient or sample data
		let variables: Record<string, string>;

		if (recipient_id) {
			// Fetch real recipient data
			variables = await fetchRecipientVariables(context, context_id, recipient_id, origin);
		} else {
			// Use sample data with origin for URLs
			variables = { ...SAMPLE_DATA[context as EmailContext] };

			// Update URLs with actual origin for sample data
			if (context === 'course' && context_id) {
				variables.loginLink = `${origin}/courses/${context_id}`;
				variables.dashboardLink = `${origin}/courses/${context_id}`;
				variables.materialsLink = `${origin}/courses/${context_id}/materials`;
				variables.reflectionLink = `${origin}/courses/${context_id}/reflections`;
				const btnColor = branding.accent_dark || DEFAULT_COLORS.course.accentDark;
				variables.loginButton = createEmailButton('Go to Course', variables.loginLink, btnColor);
				// Use the real course name instead of the sample placeholder
				const { data: courseRow } = await supabaseAdmin
					.from('courses')
					.select('name')
					.eq('slug', context_id)
					.single();
				if (courseRow?.name) {
					variables.courseName = courseRow.name;
					variables.courseSlug = context_id;
				}

				// Use a real cohort's schedule so the dates in a sample-data test aren't
				// disconnected from the (already real) course name and links above.
				const cohort = await getRepresentativeCohortForCourse(context_id);
				if (cohort) {
					variables.cohortName = cohort.name || variables.cohortName;
					variables.startDate = formatEmailDate(cohort.start_date) || variables.startDate;
					variables.endDate = formatEmailDate(cohort.end_date) || variables.endDate;
					variables.currentSession = String(cohort.current_session ?? variables.currentSession);
					variables.sessionNumber = String(cohort.current_session ?? variables.sessionNumber);
				}
			} else if (context === 'dgr') {
				variables.write_url = `${origin}/dgr/write/sample123`;
				variables.write_url_button = createEmailButton('Write Your Reflection', `${origin}/dgr/write/sample123`, '#009199');
			}
		}

		// Render templates
		const renderedSubject = renderTemplate(subject_template, variables);
		const renderedBody = renderTemplate(body_template, variables);

		// Get branding colors
		const colors = DEFAULT_COLORS[context as EmailContext];
		const accentDark = branding.accent_dark || colors.accentDark;

		// Compile with MJML
		const htmlBody = generateEmailFromMjml({
			bodyContent: renderedBody,
			courseName: branding.name || getDefaultBrandName(context),
			logoUrl: branding.logo_url || null,
			colors: {
				accentDark,
				accentLight: colors.accentLight,
				accentDarkest: colors.accentDarkest
			}
		});

		// If preview_only, return the rendered HTML without sending
		if (preview_only) {
			return json({
				success: true,
				preview: true,
				subject: renderedSubject,
				html: htmlBody
			});
		}

		// Get reply-to email for course context
		let replyTo: string | undefined = undefined;
		if (context === 'course' && context_id) {
			const { data: course } = await supabaseAdmin
				.from('courses')
				.select('email_branding_config')
				.eq('slug', context_id)
				.single();
			replyTo =
				(course?.email_branding_config as { reply_to_email?: string } | null)?.reply_to_email ||
				undefined;
		}

		// Send test email
		const result = await sendEmail({
			to,
			subject: `[TEST] ${renderedSubject}`,
			html: htmlBody,
			resendApiKey: RESEND_API_KEY,
			supabase: supabaseAdmin,
			emailType: `${context}_test_email`,
			replyTo,
			metadata: {
				sent_by: user.email,
				context,
				context_id,
				recipient_id,
				is_test: true
			}
		});

		if (result.success) {
			return json({ success: true, emailId: result.emailId });
		} else {
			console.error('[TEST EMAIL] Failed:', result.error);
			return json({ error: result.error || 'Failed to send test email' }, { status: 500 });
		}
	} catch (error) {
		console.error('[TEST EMAIL] Error:', error);
		return json(
			{ error: error instanceof Error ? error.message : 'Failed to send test email' },
			{ status: 500 }
		);
	}
};

/**
 * Fetch real recipient data and build variables
 */
async function fetchRecipientVariables(
	context: string,
	contextId: string | null,
	recipientId: string,
	origin: string
): Promise<Record<string, string>> {
	if (context === 'course') {
		return fetchCourseRecipientVariables(contextId, recipientId, origin);
	} else if (context === 'dgr') {
		return fetchDgrRecipientVariables(recipientId, origin);
	} else if (context === 'platform') {
		return fetchPlatformRecipientVariables(recipientId);
	}

	// Fallback to sample data
	return SAMPLE_DATA[context as EmailContext] || {};
}

/**
 * Fetch course enrollment data and build variables
 */
async function fetchCourseRecipientVariables(
	courseSlug: string | null,
	enrollmentId: string,
	origin: string
): Promise<Record<string, string>> {
	// Fetch enrollment with related data
	const { data: enrollment, error: enrollmentError } = await supabaseAdmin
		.from('courses_enrollments')
		.select(`
			*,
			courses_hubs ( name ),
			courses_cohorts (
				name,
				current_session,
				start_date,
				end_date,
				courses_modules!inner (
					course_id,
					courses!inner ( id, name, slug, settings, email_branding_config )
				)
			)
		`)
		.eq('id', enrollmentId)
		.single();

	if (enrollmentError || !enrollment) {
		console.error('[TEST EMAIL] Failed to fetch enrollment:', enrollmentError);
		return SAMPLE_DATA.course;
	}

	const course = enrollment.courses_cohorts?.courses_modules?.courses;
	const courseTheme = (course?.settings as { theme?: Record<string, string> } | null)?.theme;
	const accentDark = courseTheme?.accentDark || '#334642';

	return buildCourseVariablesFromEnrollment(
		enrollment,
		{ ...course, slug: course?.slug || courseSlug || '' },
		undefined,
		origin,
		{
			smartLogin: true,
			accentColor: accentDark
		}
	);
}

/**
 * Fetch DGR contributor data and build variables
 */
async function fetchDgrRecipientVariables(
	contributorId: string,
	origin: string
): Promise<Record<string, string>> {
	const { data: contributor, error } = await supabaseAdmin
		.from('dgr_contributors')
		.select('*')
		.eq('id', contributorId)
		.single();

	if (error || !contributor) {
		console.error('[TEST EMAIL] Failed to fetch contributor:', error);
		return SAMPLE_DATA.dgr;
	}

	const name = contributor.name || '';
	const title = contributor.title || '';
	const firstName = name.split(' ')[0] || '';
	// Build addressed name: "Fr Michael" or just "Michael" if no title
	const addressedFirstName = title ? `${title} ${firstName}` : firstName;
	const writeUrl = `${origin}/dgr/write/${contributor.access_token}`;

	return {
		contributor_name: name,
		contributor_first_name: addressedFirstName,
		contributor_title: title,
		contributor_email: contributor.email || '',
		write_url: writeUrl,
		write_url_button: createEmailButton('Write Your Reflection', writeUrl, '#009199'),
		schedule_day: getScheduleDayText(contributor.schedule_pattern as any),
		// Context-dependent vars - use sample values
		due_date: 'Monday, 5 January 2025',
		due_date_text: 'tomorrow',
		due_status: 'due tomorrow',
		publish_date: 'Thursday, 15 January 2025',
		submission_lead_days: '7',
		liturgical_date: 'Second Sunday in Ordinary Time',
		gospel_reference: 'John 2:1-11'
	};
}

/**
 * Fetch platform user data and build variables
 */
async function fetchPlatformRecipientVariables(userId: string): Promise<Record<string, string>> {
	const { data: profile, error } = await supabaseAdmin
		.from('user_profiles')
		.select('*')
		.eq('id', userId)
		.single();

	if (error || !profile) {
		console.error('[TEST EMAIL] Failed to fetch user profile:', error);
		return SAMPLE_DATA.platform;
	}

	return {
		userName: profile.full_name || '',
		userEmail: profile.email || '',
		platformName: 'Archdiocesan Ministries',
		supportEmail: 'accf@archdiocesanministries.org.au'
	};
}

/**
 * Picks a cohort to represent a course in sample-data test emails: the soonest
 * upcoming cohort if one exists, otherwise the most recently started one.
 */
async function getRepresentativeCohortForCourse(courseSlug: string) {
	const { data: course } = await supabaseAdmin
		.from('courses')
		.select('id')
		.eq('slug', courseSlug)
		.single();
	if (!course) return null;

	const { data: modules } = await supabaseAdmin
		.from('courses_modules')
		.select('id')
		.eq('course_id', course.id);
	if (!modules?.length) return null;

	const { data: cohorts } = await supabaseAdmin
		.from('courses_cohorts')
		.select('name, start_date, end_date, current_session')
		.in(
			'module_id',
			modules.map((m) => m.id)
		)
		.order('start_date', { ascending: true });
	if (!cohorts?.length) return null;

	const now = Date.now();
	const upcoming = cohorts.find((c) => c.start_date && new Date(c.start_date).getTime() >= now);
	if (upcoming) return upcoming;

	// No upcoming cohort - fall back to the most recently started one
	return cohorts[cohorts.length - 1];
}

function getDefaultBrandName(context: string): string {
	switch (context) {
		case 'dgr':
			return 'Daily Gospel Reflections';
		case 'course':
			return 'Course';
		default:
			return 'Archdiocesan Ministries';
	}
}

/**
 * Email Context Configuration
 *
 * SSOT for context-specific email functionality.
 * Each context (course, dgr, platform) defines how to:
 * - Load recipients
 * - Build template variables from recipient data
 * - Provide sample/test data
 *
 * @module email/context-config
 */

import { formatContributorName, getScheduleDayText, type SchedulePattern } from '$lib/utils/dgr-helpers';
import { createEmailButton } from '$lib/email/email-button';

export type EmailContext = 'course' | 'dgr' | 'platform';

export interface EmailRecipient {
	id: string;
	displayName: string;
	email: string;
	/** Raw data from the API - context-specific shape */
	raw: Record<string, unknown>;
}

export interface EmailVariable {
	name: string;
	description: string;
	/** If true, requires additional context (e.g., session selection) */
	contextDependent?: boolean;
}

export interface EmailContextConfig {
	/** Human-readable label for this context */
	label: string;

	/** API endpoint to fetch recipients. Returns function that takes contextId */
	getRecipientsUrl: (contextId?: string) => string;

	/** Transform API response into normalized EmailRecipient[] */
	normalizeRecipients: (apiResponse: unknown) => EmailRecipient[];

	/**
	 * Build template variables from a recipient
	 * @param recipient - Normalized recipient with raw data
	 * @param contextData - Additional context passed from parent (course, cohorts, etc.)
	 * @param origin - Site origin for building URLs
	 */
	buildVariables: (
		recipient: EmailRecipient,
		contextData: Record<string, unknown>,
		origin: string
	) => Record<string, string>;

	/** Sample data for "preview without selecting real recipient" */
	sampleRecipient: {
		displayName: string;
		email: string;
		variables: Record<string, string>;
	};

	/** Available variables for this context */
	variables: EmailVariable[];
}

// =====================================================
// COURSE CONTEXT
// =====================================================

/**
 * Build course email variables from a raw enrollment object.
 * Works with both raw API enrollment data and normalized EmailRecipient.raw.
 * Handles multiple data shapes: nested cohort (courses_cohorts/cohort) or separate cohort lookup.
 */
export interface BuildCourseVariablesOptions {
	/** Accent color for the login button. If provided, a loginButton is generated. */
	accentColor?: string;
	/** Custom button text. Default: 'Go to Course' */
	buttonText?: string;
	/** Session override data */
	session?: { session_number?: string | number; title?: string };
	/** Use smart login URL with email pre-fill + auto-OTP (&send=true) */
	smartLogin?: boolean;
	/** Fallback value for empty hubName (server-side uses 'N/A', client-side uses '') */
	hubNameFallback?: string;
}

const EMAIL_DATE_FORMAT: Intl.DateTimeFormatOptions = {
	weekday: 'long',
	year: 'numeric',
	month: 'long',
	day: 'numeric'
};

/** Formats a date the same way emails do everywhere (e.g. "Monday, 1 January 2025"). Returns '' for empty/invalid input. */
export function formatEmailDate(raw: unknown): string {
	if (!raw) return '';
	try {
		const d = new Date(raw as string);
		return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-AU', EMAIL_DATE_FORMAT);
	} catch {
		return '';
	}
}

export function buildCourseVariablesFromEnrollment(
	enrollment: Record<string, unknown>,
	courseData: Record<string, unknown> | undefined,
	cohortsList: Array<Record<string, unknown>> | undefined,
	origin: string,
	options?: BuildCourseVariablesOptions
): Record<string, string> {
	// Get cohort data - handles nested (courses_cohorts, cohort) or lookup by cohort_id
	const cohortData =
		(enrollment.courses_cohorts as Record<string, unknown>) ||
		(enrollment.cohort as Record<string, unknown>) ||
		cohortsList?.find((c) => c.id === enrollment.cohort_id) ||
		{};

	const fullName = (enrollment.full_name as string) || '';
	const nameParts = fullName.split(' ');
	const firstName = nameParts[0] || '';
	const lastName = nameParts.slice(1).join(' ') || '';
	const email = (enrollment.email as string) || '';

	const slug = (courseData?.slug as string) || '';
	const emailBrandingConfig = courseData?.email_branding_config as
		| Record<string, unknown>
		| undefined;
	const replyToEmail =
		(emailBrandingConfig?.reply_to_email as string) || 'accf@archdiocesanministries.org.au';

	const startDate = formatEmailDate(cohortData.start_date);
	const endDate = formatEmailDate(cohortData.end_date);

	let hubName =
		((enrollment.courses_hubs as Record<string, unknown>)?.name as string) ||
		((enrollment.hub as Record<string, unknown>)?.name as string) ||
		'';

	if (!hubName && options?.hubNameFallback) {
		hubName = options.hubNameFallback;
	}

	// Login link: smart (with email pre-fill + auto-OTP) or plain course URL
	let loginLink: string;
	if (options?.smartLogin && email) {
		loginLink = slug
			? `${origin}/login?course=${slug}&email=${encodeURIComponent(email)}&send=true`
			: `${origin}/login?email=${encodeURIComponent(email)}&send=true`;
	} else {
		loginLink = `${origin}/courses/${slug}`;
	}

	// Session overrides
	let sessionNumber = String(
		(enrollment.current_session as number) || (cohortData.current_session as number) || ''
	);
	let sessionTitle = '';

	if (options?.session) {
		if (options.session.session_number) {
			sessionNumber = String(options.session.session_number);
		}
		if (options.session.title) {
			sessionTitle = options.session.title;
		}
	}

	const variables: Record<string, string> = {
		firstName,
		lastName,
		fullName,
		email,
		hubName,
		courseName: (courseData?.name as string) || '',
		courseSlug: slug,
		cohortName: (cohortData.name as string) || '',
		startDate,
		endDate,
		sessionNumber,
		sessionTitle,
		currentSession: String((cohortData.current_session as number) || ''),
		loginLink,
		dashboardLink: `${origin}/courses/${slug}`,
		materialsLink: `${origin}/courses/${slug}/materials`,
		reflectionLink: `${origin}/courses/${slug}/reflections`,
		supportEmail: replyToEmail
	};

	// Generate loginButton if accent color is provided
	if (options?.accentColor) {
		const buttonText = options.buttonText || 'Go to Course';
		variables.loginButton = createEmailButton(buttonText, loginLink, options.accentColor);
	}

	return variables;
}

export const COURSE_VARIABLES: EmailVariable[] = [
	{ name: 'firstName', description: 'Participant first name' },
	{ name: 'lastName', description: 'Participant last name' },
	{ name: 'fullName', description: 'Participant full name' },
	{ name: 'email', description: 'Participant email address' },
	{ name: 'hubName', description: 'Participant hub assignment' },
	{ name: 'courseName', description: 'Course name' },
	{ name: 'courseSlug', description: 'Course URL identifier' },
	{ name: 'cohortName', description: 'Cohort name' },
	{ name: 'startDate', description: 'Cohort start date' },
	{ name: 'endDate', description: 'Cohort end date' },
	{ name: 'sessionNumber', description: 'Session number', contextDependent: true },
	{ name: 'sessionTitle', description: 'Session title', contextDependent: true },
	{ name: 'currentSession', description: 'Current cohort session' },
	{ name: 'loginLink', description: 'Course login page' },
	{ name: 'loginButton', description: 'Styled login button (HTML)' },
	{ name: 'dashboardLink', description: 'Course dashboard' },
	{ name: 'materialsLink', description: 'Course materials page' },
	{ name: 'reflectionLink', description: 'Reflections page' },
	{ name: 'supportEmail', description: 'Support contact email' }
];

const courseContext: EmailContextConfig = {
	label: 'Course',

	getRecipientsUrl: (courseSlug) => `/api/courses/${courseSlug}/enrollments?status=all&limit=100`,

	normalizeRecipients: (apiResponse: unknown) => {
		const response = apiResponse as { enrollments?: Array<Record<string, unknown>> };
		const enrollments = response?.enrollments || [];
		return enrollments.map((e) => ({
			id: e.id as string,
			displayName: (e.full_name as string) || 'Unknown',
			email: (e.email as string) || '',
			raw: e
		}));
	},

	buildVariables: (recipient, contextData, origin) => {
		const course = contextData.course as Record<string, unknown> | undefined;
		const cohorts = contextData.cohorts as Array<Record<string, unknown>> | undefined;
		const settings = course?.settings as Record<string, unknown> | undefined;
		const theme = settings?.theme as Record<string, unknown> | undefined;
		const accentColor = (theme?.accentDark as string) || '#334642';
		return buildCourseVariablesFromEnrollment(recipient.raw, course, cohorts, origin, {
			accentColor
		});
	},

	sampleRecipient: {
		displayName: 'Sample Student',
		email: 'sample@example.com',
		variables: {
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
			dashboardLink: 'https://example.com/courses/sample-course',
			materialsLink: 'https://example.com/courses/sample-course/materials',
			reflectionLink: 'https://example.com/courses/sample-course/reflections',
			supportEmail: 'accf@archdiocesanministries.org.au'
		}
	},

	variables: COURSE_VARIABLES
};

// =====================================================
// DGR CONTEXT
// =====================================================

export const DGR_VARIABLES: EmailVariable[] = [
	{ name: 'contributor_name', description: 'Contributor full name' },
	{ name: 'contributor_first_name', description: 'Contributor first name (with title if applicable, e.g. "Fr Michael")' },
	{ name: 'contributor_title', description: 'Contributor title (Fr, Sr, Br, Deacon)' },
	{ name: 'contributor_email', description: 'Contributor email address' },
	{ name: 'write_url', description: 'Personal writing portal URL' },
	{ name: 'write_url_button', description: 'Styled button for portal link' },
	{ name: 'schedule_day', description: 'Rostered day, e.g. "the 4th of each month"' },
	{ name: 'due_date', description: 'Formatted submission deadline (7 days before publication)', contextDependent: true },
	{ name: 'due_date_text', description: 'Relative deadline text, e.g. "in 3 days", "4 days overdue"', contextDependent: true },
	{ name: 'due_status', description: 'Deadline status phrase, e.g. "due in 3 days", "4 days overdue"', contextDependent: true },
	{ name: 'publish_date', description: 'Formatted date the reflection is published', contextDependent: true },
	{ name: 'submission_lead_days', description: 'Days before publication that reflections are due', contextDependent: true },
	{ name: 'liturgical_date', description: 'Liturgical day name', contextDependent: true },
	{ name: 'gospel_reference', description: 'Gospel reading reference', contextDependent: true }
];

const dgrContext: EmailContextConfig = {
	label: 'DGR',

	getRecipientsUrl: () => '/api/dgr-admin/contributors',

	normalizeRecipients: (apiResponse: unknown) => {
		const response = apiResponse as { contributors?: Array<Record<string, unknown>> };
		const contributors = response?.contributors || [];
		return contributors.map((c) => ({
			id: c.id as string,
			displayName: formatContributorName({ name: c.name as string, title: c.title as string }) || 'Unknown',
			email: (c.email as string) || '',
			raw: c
		}));
	},

	buildVariables: (recipient, _contextData, origin) => {
		const raw = recipient.raw;
		const name = (raw.name as string) || '';
		const title = (raw.title as string) || '';
		const firstName = name.split(' ')[0] || '';
		// Build addressed name: "Fr Michael" or just "Michael" if no title
		const addressedFirstName = title ? `${title} ${firstName}` : firstName;
		const accessToken = (raw.access_token as string) || '';
		const writeUrl = `${origin}/dgr/write/${accessToken}`;

		// Build the button using shared MJML-compatible function
		const writeUrlButton = createEmailButton('Write Your Reflection', writeUrl, '#009199');

		return {
			contributor_name: name,
			contributor_first_name: addressedFirstName,
			contributor_title: title,
			contributor_email: (raw.email as string) || '',
			write_url: writeUrl,
			write_url_button: writeUrlButton,
			schedule_day: getScheduleDayText(raw.schedule_pattern as SchedulePattern | null),
			// Context-dependent vars use sample values in test mode
			due_date: 'Monday, 5 January 2025',
			due_date_text: 'tomorrow',
			due_status: 'due tomorrow',
			publish_date: 'Thursday, 15 January 2025',
			submission_lead_days: '7',
			liturgical_date: 'Second Sunday in Ordinary Time',
			gospel_reference: 'John 2:1-11'
		};
	},

	sampleRecipient: {
		displayName: 'Sample Contributor',
		email: 'sample@example.com',
		variables: {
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
		}
	},

	variables: DGR_VARIABLES
};

// =====================================================
// PLATFORM CONTEXT (future)
// =====================================================

export const PLATFORM_VARIABLES: EmailVariable[] = [
	{ name: 'userName', description: 'User full name' },
	{ name: 'userEmail', description: 'User email address' },
	{ name: 'platformName', description: 'Platform name' },
	{ name: 'supportEmail', description: 'Support contact email' }
];

const platformContext: EmailContextConfig = {
	label: 'Platform',

	getRecipientsUrl: () => '/api/admin/users',

	normalizeRecipients: (apiResponse: unknown) => {
		const users = (apiResponse as { users?: Array<Record<string, unknown>> })?.users || [];
		return users.map((u) => ({
			id: u.id as string,
			displayName: (u.full_name as string) || (u.email as string) || 'Unknown',
			email: (u.email as string) || '',
			raw: u
		}));
	},

	buildVariables: (recipient, _contextData, _origin) => {
		const raw = recipient.raw;
		return {
			userName: (raw.full_name as string) || '',
			userEmail: (raw.email as string) || '',
			platformName: 'Archdiocesan Ministries',
			supportEmail: 'accf@archdiocesanministries.org.au'
		};
	},

	sampleRecipient: {
		displayName: 'Sample User',
		email: 'sample@example.com',
		variables: {
			userName: 'Sample User',
			userEmail: 'sample@example.com',
			platformName: 'Archdiocesan Ministries',
			supportEmail: 'accf@archdiocesanministries.org.au'
		}
	},

	variables: PLATFORM_VARIABLES
};

// =====================================================
// EXPORTS
// =====================================================

export const EMAIL_CONTEXTS: Record<EmailContext, EmailContextConfig> = {
	course: courseContext,
	dgr: dgrContext,
	platform: platformContext
};

/**
 * Get context config by name
 */
export function getEmailContext(context: EmailContext): EmailContextConfig {
	return EMAIL_CONTEXTS[context];
}

/**
 * Substitute variables in a template string
 */
export function substituteVariables(
	template: string,
	variables: Record<string, string>
): string {
	if (!template) return '';

	let result = template;
	for (const [key, value] of Object.entries(variables)) {
		result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value ?? '');
	}
	return result;
}

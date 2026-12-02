import { error, json } from '@sveltejs/kit';
import { requireCourseAdmin } from '$lib/server/auth';
import { CourseMutations, CourseQueries } from '$lib/server/course-data';
import { invalidateCourseCache } from '$lib/server/course-cache';
import { supabaseAdmin } from '$lib/server/supabase';
import {
	buildVariableContext,
	renderTemplateForRecipient,
	sendBulkEmails,
	getCourseEmailTemplate,
	createEmailButton,
	buildCourseFromEmail
} from '$lib/utils/email-service.js';
import { generateEmailFromMjml } from '$lib/email/compiler.js';
import { RESEND_API_KEY } from '$env/static/private';
import type { RequestHandler } from '@sveltejs/kit';

import { isCohortArchived } from '$lib/utils/cohort-status';
// ================================================================
// VALIDATION HELPERS - Ensure entities belong to the current course
// ================================================================

/**
 * Get course ID from slug (cached per request)
 */
async function getCourseIdFromSlug(courseSlug: string): Promise<string | null> {
	const { data } = await supabaseAdmin
		.from('courses')
		.select('id')
		.eq('slug', courseSlug)
		.single();
	return data?.id || null;
}

/**
 * Validate that a module belongs to the specified course
 */
async function validateModuleBelongsToCourse(moduleId: string, courseSlug: string): Promise<boolean> {
	// Get course ID from slug first
	const courseId = await getCourseIdFromSlug(courseSlug);
	if (!courseId) return false;

	// Then check if module belongs to that course
	const { data } = await supabaseAdmin
		.from('courses_modules')
		.select('id')
		.eq('id', moduleId)
		.eq('course_id', courseId)
		.single();
	return !!data;
}

/**
 * Validate that a cohort belongs to the specified course (via module)
 */
async function validateCohortBelongsToCourse(cohortId: string, courseSlug: string): Promise<boolean> {
	const { data } = await supabaseAdmin
		.from('courses_cohorts')
		.select(`
			id,
			module:module_id!inner (
				course:course_id!inner (slug)
			)
		`)
		.eq('id', cohortId)
		.eq('module.course.slug', courseSlug)
		.single();
	return !!data;
}

/**
 * Validate that a hub belongs to the specified course
 */
async function validateHubBelongsToCourse(hubId: string, courseSlug: string): Promise<boolean> {
	const { data } = await supabaseAdmin
		.from('courses_hubs')
		.select(`
			id,
			course:course_id!inner (slug)
		`)
		.eq('id', hubId)
		.eq('course.slug', courseSlug)
		.single();
	return !!data;
}

/**
 * Validate that an enrollment belongs to the specified course (via cohort via module)
 */
async function validateEnrollmentBelongsToCourse(enrollmentId: string, courseSlug: string): Promise<boolean> {
	const { data } = await supabaseAdmin
		.from('courses_enrollments')
		.select(`
			id,
			cohort:cohort_id!inner (
				module:module_id!inner (
					course:course_id!inner (slug)
				)
			)
		`)
		.eq('id', enrollmentId)
		.eq('cohort.module.course.slug', courseSlug)
		.single();
	return !!data;
}

/**
 * Validate that all enrollments in a list belong to the specified course
 */
async function validateEnrollmentsBelongToCourse(enrollmentIds: string[], courseSlug: string): Promise<boolean> {
	if (!enrollmentIds || enrollmentIds.length === 0) return true;

	const { data } = await supabaseAdmin
		.from('courses_enrollments')
		.select(`
			id,
			cohort:cohort_id!inner (
				module:module_id!inner (
					course:course_id!inner (slug)
				)
			)
		`)
		.in('id', enrollmentIds)
		.eq('cohort.module.course.slug', courseSlug);

	// All enrollment IDs should be found
	return data?.length === enrollmentIds.length;
}

/**
 * POST handler for course admin actions
 * Delegates all operations to the course data repository
 */
export const POST: RequestHandler = async (event) => {
	const courseSlug = event.params.slug;
	if (!courseSlug) throw error(400, 'Missing course slug');

	// Require admin authentication
	const { user, profile } = await requireCourseAdmin(event, courseSlug);
	if (!user) throw error(401, 'Unauthorized');
	const actorName = profile.full_name || user.email || 'Admin';

	try {
		const { action, ...data } = await event.request.json();

		switch (action) {
			// ================================================================
			// MODULE MANAGEMENT
			// ================================================================
			case 'create_module': {
				// Validate courseId matches the current course slug
				const courseId = await getCourseIdFromSlug(courseSlug);
				if (!courseId || courseId !== data.courseId) {
					throw error(403, 'Cannot create module for a different course');
				}

				const result = await CourseMutations.createModule({
					courseId: data.courseId,
					name: data.name,
					description: data.description,
					orderNumber: data.orderNumber,
					sessionCount: data.sessionCount
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to create module');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					data: result.data,
					message: `Module created successfully with ${data.sessionCount || 8} sessions`
				});
			}

			case 'update_module': {
				// Validate module belongs to this course
				if (!await validateModuleBelongsToCourse(data.moduleId, courseSlug)) {
					throw error(403, 'Module does not belong to this course');
				}

				const result = await CourseMutations.updateModule({
					moduleId: data.moduleId,
					name: data.name,
					description: data.description,
					orderNumber: data.orderNumber
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to update module');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					data: result.data,
					message: 'Module updated successfully'
				});
			}

			case 'duplicate_module': {
				// Validate module belongs to this course
				if (!await validateModuleBelongsToCourse(data.moduleId, courseSlug)) {
					throw error(403, 'Module does not belong to this course');
				}

				const result = await CourseMutations.duplicateModule(data.moduleId);

				if (result.error) {
					throw error(500, result.error.message || 'Failed to duplicate module');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					data: result.data,
					message: 'Module duplicated successfully'
				});
			}

			case 'delete_module': {
				// Validate module belongs to this course
				if (!await validateModuleBelongsToCourse(data.moduleId, courseSlug)) {
					throw error(403, 'Module does not belong to this course');
				}

				const result = await CourseMutations.deleteModule(data.moduleId);

				if (result.error) {
					throw error(400, result.error.message || 'Failed to delete module');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					message: 'Module deleted successfully'
				});
			}

			// ================================================================
			// HUB MANAGEMENT
			// ================================================================
			case 'create_hub': {
				// Validate courseId matches the current course slug
				const courseId = await getCourseIdFromSlug(courseSlug);
				if (!courseId || courseId !== data.courseId) {
					throw error(403, 'Cannot create hub for a different course');
				}

				const result = await CourseMutations.createHub({
					courseId: data.courseId,
					name: data.name,
					location: data.location
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to create hub');
				}

				return json({
					success: true,
					data: result.data,
					message: 'Hub created successfully'
				});
			}

			case 'update_hub': {
				// Validate hub belongs to this course
				if (!await validateHubBelongsToCourse(data.hubId, courseSlug)) {
					throw error(403, 'Hub does not belong to this course');
				}

				const result = await CourseMutations.updateHub({
					hubId: data.hubId,
					name: data.name,
					location: data.location
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to update hub');
				}

				return json({
					success: true,
					data: result.data,
					message: 'Hub updated successfully'
				});
			}

			case 'delete_hub': {
				// Validate hub belongs to this course
				if (!await validateHubBelongsToCourse(data.hubId, courseSlug)) {
					throw error(403, 'Hub does not belong to this course');
				}

				const result = await CourseMutations.deleteHub(data.hubId);

				if (result.error) {
					throw error(500, result.error.message || 'Failed to delete hub');
				}

				return json({
					success: true,
					message: 'Hub deleted successfully'
				});
			}

			case 'assign_hub_coordinator': {
				// Validate enrollment and hub belong to this course
				if (!await validateEnrollmentBelongsToCourse(data.enrollmentId, courseSlug)) {
					throw error(403, 'Enrollment does not belong to this course');
				}
				if (!await validateHubBelongsToCourse(data.hubId, courseSlug)) {
					throw error(403, 'Hub does not belong to this course');
				}

				// Assign a user as coordinator to a hub
				// This sets their role to 'coordinator' and hub_id to the specified hub
				const result = await CourseMutations.updateEnrollment({
					userId: data.enrollmentId,
					updates: {
						role: 'coordinator',
						hub_id: data.hubId
					}
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to assign coordinator');
				}

				return json({
					success: true,
					data: result.data,
					message: 'Coordinator assigned successfully'
				});
			}

			case 'remove_hub_coordinator': {
				// Validate enrollment belongs to this course
				if (!await validateEnrollmentBelongsToCourse(data.enrollmentId, courseSlug)) {
					throw error(403, 'Enrollment does not belong to this course');
				}

				// Remove coordinator from hub (set role back to student, clear hub_id)
				const result = await CourseMutations.updateEnrollment({
					userId: data.enrollmentId,
					updates: {
						role: 'student',
						hub_id: null
					}
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to remove coordinator');
				}

				return json({
					success: true,
					data: result.data,
					message: 'Coordinator removed successfully'
				});
			}

			// ================================================================
			// COHORT MANAGEMENT
			// ================================================================
			case 'create_cohort': {
				// Validate module belongs to this course
				if (!await validateModuleBelongsToCourse(data.moduleId, courseSlug)) {
					throw error(403, 'Module does not belong to this course');
				}

				const result = await CourseMutations.createCohort({
					name: data.name,
					moduleId: data.moduleId,
					startDate: data.startDate,
					endDate: data.endDate,
					// Pricing fields (is_free retired: price 0/null = free)
					priceCents: data.priceCents,
					currency: data.currency,
					enrollmentType: data.enrollmentType
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to create cohort');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					data: result.data,
					message: 'Cohort created successfully'
				});
			}

			case 'update_cohort': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}
				// If changing module, validate new module also belongs to this course
				if (data.moduleId && !await validateModuleBelongsToCourse(data.moduleId, courseSlug)) {
					throw error(403, 'Target module does not belong to this course');
				}

				// Note: status is computed from session progress, not stored
				const result = await CourseMutations.updateCohort({
					cohortId: data.cohortId,
					name: data.name,
					moduleId: data.moduleId,
					startDate: data.startDate,
					endDate: data.endDate,
					currentSession: data.currentSession,
					actorName,
					// Pricing fields (is_free retired: price 0/null = free)
					priceCents: data.priceCents,
					currency: data.currency,
					enrollmentType: data.enrollmentType
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to update cohort');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					data: result.data,
					message: 'Cohort updated successfully'
				});
			}

			case 'archive_cohort': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				const archiveResult = await CourseMutations.archiveCohort(data.cohortId);

				if (archiveResult.error) {
					throw error(500, archiveResult.error.message || 'Failed to archive cohort');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					message: 'Cohort archived successfully'
				});
			}

			case 'unarchive_cohort': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				const unarchiveResult = await CourseMutations.unarchiveCohort(data.cohortId);

				if (unarchiveResult.error) {
					throw error(500, unarchiveResult.error.message || 'Failed to unarchive cohort');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					message: 'Cohort restored successfully'
				});
			}

			case 'delete_cohort': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				// Only allow deletion of archived cohorts
				const { data: cohortRecord } = await supabaseAdmin
					.from('courses_cohorts')
					.select('status')
					.eq('id', data.cohortId)
					.single();

				if (!isCohortArchived(cohortRecord)) {
					throw error(400, 'Cohort must be archived before it can be permanently deleted');
				}

				const result = await CourseMutations.deleteCohort(data.cohortId);

				if (result.error) {
					throw error(400, result.error.message || 'Failed to delete cohort');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					message: 'Cohort permanently deleted'
				});
			}

			case 'duplicate_cohort': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				const result = await CourseMutations.duplicateCohort(data.cohortId);

				if (result.error) {
					throw error(500, result.error.message || 'Failed to duplicate cohort');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					data: result.data,
					message: 'Cohort duplicated successfully'
				});
			}

			// Note: update_cohort_status removed - status is now computed from session progress

			case 'update_cohort_enrollment': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				// Price model: price_cents is the default; 0 (or null) = FREE.
				// The legacy is_free flag is retired and no longer written.
				const updateFields: Record<string, any> = {
					enrollment_type: data.enrollmentType || null,
					price_cents: data.priceCents ?? null,
					currency: data.currency || 'AUD',
					enrollment_opens_at: data.enrollmentOpensAt ? new Date(data.enrollmentOpensAt).toISOString() : null,
					enrollment_closes_at: data.enrollmentClosesAt ? new Date(data.enrollmentClosesAt).toISOString() : null,
					max_enrollments: data.maxEnrollments || null
				};
				// Only touch self_paced when the caller sends it (not every caller has the toggle)
				if (typeof data.selfPaced === 'boolean') updateFields.self_paced = data.selfPaced;

				const { error: updateError } = await supabaseAdmin
					.from('courses_cohorts')
					.update(updateFields)
					.eq('id', data.cohortId);

				if (updateError) {
					console.error('Failed to update cohort enrollment settings:', updateError);
					throw error(500, 'Failed to update enrollment settings');
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					message: 'Enrollment settings updated successfully'
				});
			}

			case 'update_cohort_hubs': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				const courseId = await getCourseIdFromSlug(courseSlug);
				if (!courseId) {
					throw error(404, 'Course not found');
				}

				const rawHubIds: string[] = Array.isArray(data.hubIds)
					? (data.hubIds as unknown[]).filter((id): id is string => typeof id === 'string')
					: [];
				const requestedHubIds: string[] = [...new Set(rawHubIds)];

				// Validate every requested hub belongs to this cohort's course
				if (requestedHubIds.length > 0) {
					const { data: validHubs } = await supabaseAdmin
						.from('courses_hubs')
						.select('id')
						.eq('course_id', courseId)
						.in('id', requestedHubIds);

					if ((validHubs?.length || 0) !== requestedHubIds.length) {
						throw error(403, 'One or more hubs do not belong to this course');
					}
				}

				// Replace the cohort's hub set: delete existing, insert chosen
				const { error: deleteError } = await supabaseAdmin
					.from('cohorts_hubs')
					.delete()
					.eq('cohort_id', data.cohortId);

				if (deleteError) {
					console.error('Failed to clear cohort hubs:', deleteError);
					throw error(500, 'Failed to update cohort hubs');
				}

				if (requestedHubIds.length > 0) {
					const { error: insertError } = await supabaseAdmin
						.from('cohorts_hubs')
						.insert(requestedHubIds.map((hubId) => ({
							cohort_id: data.cohortId,
							hub_id: hubId
						})));

					if (insertError) {
						console.error('Failed to assign cohort hubs:', insertError);
						throw error(500, 'Failed to update cohort hubs');
					}
				}

				invalidateCourseCache(courseSlug);
				return json({
					success: true,
					message: 'Cohort hubs updated successfully'
				});
			}

			// ================================================================
			// ENROLLMENT MANAGEMENT
			// ================================================================
			case 'upload_csv': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				const result = await CourseMutations.uploadCSV({
					filename: data.filename,
					rows: data.data,
					cohortId: data.cohortId,
					importedBy: user.id,
					resolvedConflicts: data.resolvedConflicts
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to upload CSV');
				}

				// Check if conflicts need resolution
				if (result.data?.requiresConflictResolution) {
					return json({
						success: true,
						requiresConflictResolution: true,
						conflicts: result.data.conflicts,
						total: result.data.total
					});
				}

				return json({
					success: true,
					data: result.data,
					message: `Processed ${result.data?.total} rows: ${result.data?.successful} successful, ${result.data?.errors} errors`
				});
			}

			case 'send_welcome_emails': {
				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}
				// Validate all enrollments belong to this course
				if (!await validateEnrollmentsBelongToCourse(data.enrollmentIds, courseSlug)) {
					throw error(403, 'Some enrollments do not belong to this course');
				}

				const result = await CourseMutations.sendWelcomeEmails({
					enrollmentIds: data.enrollmentIds,
					cohortId: data.cohortId,
					sentBy: user.id,
					courseSlug,
					siteUrl: event.url.origin
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to send welcome emails');
				}

				return json({
					success: true,
					data: result.data,
					message: `Welcome emails sent to ${result.data?.sent} participants`
				});
			}

			case 'update_enrollment': {
				// Validate enrollment belongs to this course
				if (!await validateEnrollmentBelongsToCourse(data.userId, courseSlug)) {
					throw error(403, 'Enrollment does not belong to this course');
				}

				// Fetch user_profile_id upfront if profile updates are needed
				let userProfileId: string | null = null;
				if (data.profileUpdates && Object.keys(data.profileUpdates).length > 0) {
					const { data: enrollment } = await supabaseAdmin
						.from('courses_enrollments')
						.select('user_profile_id')
						.eq('id', data.userId)
						.single();
					userProfileId = enrollment?.user_profile_id || null;
				}

				// Handle email update separately (requires auth sync)
				if (data.updates?.email) {
					const emailResult = await CourseMutations.updateEnrollmentEmail({
						enrollmentId: data.userId,
						newEmail: data.updates.email
					});

					if (emailResult.error) {
						throw error(400, emailResult.error.message || 'Failed to update email');
					}

					// Remove email from updates so it doesn't get processed again
					delete data.updates.email;
				}

				// Process enrollment updates (if any)
				const { email, ...otherUpdates } = data.updates || {};
				if (Object.keys(otherUpdates).length > 0) {
					const result = await CourseMutations.updateEnrollment({
						userId: data.userId,
						updates: otherUpdates
					});

					if (result.error) {
						throw error(400, result.error.message || 'Failed to update user');
					}
				}

				// Process user_profile updates (phone, parish_community, parish_role, address)
				if (userProfileId && data.profileUpdates) {
					const allowedProfileFields = ['phone', 'parish_community', 'parish_role', 'address'];
					const profileUpdate: Record<string, string | null> = {};
					for (const field of allowedProfileFields) {
						if (data.profileUpdates[field] !== undefined) {
							profileUpdate[field] = data.profileUpdates[field]?.trim() || null;
						}
					}
					if (Object.keys(profileUpdate).length > 0) {
						const { error: profileError } = await supabaseAdmin
							.from('user_profiles')
							.update(profileUpdate)
							.eq('id', userProfileId);
						if (profileError) {
							throw error(500, 'Failed to update profile details');
						}
					}
				}

				return json({
					success: true,
					message: 'User updated successfully'
				});
			}

			case 'delete_enrollment': {
				// Validate enrollment belongs to this course
				if (!await validateEnrollmentBelongsToCourse(data.userId, courseSlug)) {
					throw error(403, 'Enrollment does not belong to this course');
				}

				const result = await CourseMutations.deleteEnrollment(data.userId);

				if (result.error) {
					throw error(400, result.error.message || 'Failed to delete user');
				}

				return json({
					success: true,
					message: 'User deleted successfully'
				});
			}

			case 'bulk_delete_enrollments': {
				if (!data.enrollmentIds || data.enrollmentIds.length === 0) {
					throw error(400, 'No participants selected');
				}

				// Validate all enrollments belong to this course
				if (!await validateEnrollmentsBelongToCourse(data.enrollmentIds, courseSlug)) {
					throw error(403, 'Some enrollments do not belong to this course');
				}

				const forceDelete = data.forceDelete === true;
				const result = await CourseMutations.bulkDeleteEnrollments(data.enrollmentIds, forceDelete);

				if (result.error) {
					throw error(500, result.error.message || 'Failed to delete participants');
				}

				const { deleted, skipped, skippedNames } = result.data!;

				let message = '';
				if (deleted > 0 && skipped === 0) {
					message = `Successfully removed ${deleted} participant(s)`;
				} else if (deleted > 0 && skipped > 0) {
					message = `Removed ${deleted} participant(s). ${skipped} could not be removed (already signed up)`;
				} else if (deleted === 0 && skipped > 0) {
					message = `Could not remove any participants. ${skipped} have already signed up and cannot be deleted`;
				} else {
					message = 'No participants to remove';
				}

				return json({
					success: true,
					data: { deleted, skipped, skippedNames },
					message
				});
			}

			case 'delete_user_accounts': {
				if (!data.enrollmentIds || data.enrollmentIds.length === 0) {
					throw error(400, 'No participants selected');
				}

				// Validate all enrollments belong to this course
				if (!await validateEnrollmentsBelongToCourse(data.enrollmentIds, courseSlug)) {
					throw error(403, 'Some enrollments do not belong to this course');
				}

				const result = await CourseMutations.deleteUserAccounts(data.enrollmentIds);

				if (result.error && !result.data) {
					throw error(500, result.error.message || 'Failed to delete user accounts');
				}

				const {
					deleted,
					accountsDeleted = 0,
					enrollmentsDeleted = 0,
					skipped = 0,
					skippedNames = [],
					errors = []
				} = result.data!;

				let message = '';
				if (accountsDeleted > 0 && errors.length === 0) {
					message = `Permanently deleted ${accountsDeleted} user account(s)`;
					if (enrollmentsDeleted > 0) {
						message += ` and ${enrollmentsDeleted} pending enrollment(s)`;
					}
				} else if (accountsDeleted > 0 && errors.length > 0) {
					message = `Deleted ${accountsDeleted} account(s), but ${errors.length} failed`;
				} else if (enrollmentsDeleted > 0) {
					message = `Removed ${enrollmentsDeleted} pending enrollment(s) (no accounts to delete)`;
				} else if (skipped > 0) {
					message = 'No accounts deleted';
				} else {
					message = 'No accounts or enrollments to delete';
				}

				// Staff/admin accounts are protected and never permanently deleted
				if (skipped > 0) {
					const names = skippedNames.filter(Boolean).join(', ');
					message += ` — skipped ${skipped} staff/admin account(s) (protected)${names ? `: ${names}` : ''}`;
				}

				return json({
					success: true,
					data: { deleted, accountsDeleted, enrollmentsDeleted, skipped, skippedNames, errors },
					message
				});
			}

			case 'advance_students': {
				if (!data.studentIds || data.studentIds.length === 0) {
					throw error(400, 'No participants selected');
				}

				// Validate cohort belongs to this course
				if (!await validateCohortBelongsToCourse(data.cohortId, courseSlug)) {
					throw error(403, 'Cohort does not belong to this course');
				}

				// Get cohort's total sessions for validation
				const { data: cohortForValidation } = await supabaseAdmin
					.from('courses_cohorts')
					.select('module:module_id(total_sessions)')
					.eq('id', data.cohortId)
					.single();
				const module = cohortForValidation?.module as unknown as { total_sessions: number } | null;
				const maxSessions = module?.total_sessions || 20;

				if (data.targetSession < 0 || data.targetSession > maxSessions) {
					throw error(400, 'Invalid session number');
				}
				// Validate all student enrollments belong to this course
				if (!await validateEnrollmentsBelongToCourse(data.studentIds, courseSlug)) {
					throw error(403, 'Some students do not belong to this course');
				}

				const result = await CourseMutations.advanceStudents({
					cohortId: data.cohortId,
					studentIds: data.studentIds,
					targetSession: data.targetSession,
					sendEmail: data.sendEmail,
					actorName
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to advance students');
				}

				// Send advancement emails if requested
				let emailResults = { sent: 0, failed: 0 };
				if (data.sendEmail) {
					try {
						// Get course info (include email_branding_config for reply-to)
						const { data: course } = await supabaseAdmin
							.from('courses')
							.select('id, name, slug, settings, email_branding_config')
							.eq('slug', courseSlug)
							.single();

						if (course) {
							// Get cohort info
							const { data: cohort } = await supabaseAdmin
								.from('courses_cohorts')
								.select('id, name, module_id, start_date, end_date')
								.eq('id', data.cohortId)
								.single();

							// Get session info for the target session
							const { data: session } = await supabaseAdmin
								.from('courses_sessions')
								.select('id, title, session_number')
								.eq('module_id', cohort?.module_id ?? '')
								.eq('session_number', data.targetSession)
								.single();

							// Get the session_materials_ready template
							const template = await getCourseEmailTemplate(
								supabaseAdmin,
								course.id,
								'session_materials_ready'
							);

							if (template) {
								// Get enrollments for the advanced students
								const { data: enrollments } = await supabaseAdmin
									.from('courses_enrollments')
									.select(`
										id,
										email,
										full_name,
										current_session,
										courses_hubs (id, name)
									`)
									.in('id', data.studentIds);

								if (enrollments && enrollments.length > 0) {
									const courseSettings = (course.settings as { theme?: Record<string, string>; branding?: { logoUrl?: string } } | null) || {};
									const themeSettings = courseSettings.theme || {};
									const brandingSettings = courseSettings.branding || {};
									const courseColors = {
										accentDark: themeSettings.accentDark || '#334642',
										accentLight: themeSettings.accentLight || '#eae2d9',
										accentDarkest: themeSettings.accentDarkest || '#1e2322'
									};
									const courseLogoUrl = brandingSettings.logoUrl || null;

									const siteUrl = event.url.origin;
									const emailsToSend: Array<{
										to: string;
										subject: string;
										html: string;
										metadata: Record<string, unknown>;
										referenceId: string;
									}> = [];

									for (const enrollment of enrollments) {
										// Build variable context
										const variables = buildVariableContext({
											enrollment: {
												full_name: enrollment.full_name,
												email: enrollment.email,
												hub_name: (enrollment.courses_hubs as unknown as { id: string; name: string } | null)?.name || null,
												current_session: data.targetSession
											},
											course: {
												name: course.name,
												slug: course.slug,
												settings: course.settings,
												email_branding_config: course.email_branding_config
											},
											cohort: cohort ? {
												name: cohort.name,
												start_date: cohort.start_date,
												end_date: cohort.end_date,
												current_session: data.targetSession
											} : null,
											session: session ? {
												session_number: session.session_number,
												title: session.title
											} : { session_number: data.targetSession, title: '' },
											siteUrl
										});

										// Add login button linking to dashboard
										variables.loginButton = createEmailButton(
											'Go to Course',
											variables.dashboardLink,
											courseColors.accentDark
										);

										// Render template
										const rendered = renderTemplateForRecipient({
											subjectTemplate: template.subject_template,
											bodyTemplate: template.body_template,
											variables
										});

										// Compile with MJML
										const compiledHtml = generateEmailFromMjml({
											bodyContent: rendered.body,
											courseName: course.name,
											logoUrl: courseLogoUrl,
											colors: courseColors
										});

										emailsToSend.push({
											to: enrollment.email,
											subject: rendered.subject,
											html: compiledHtml,
											referenceId: enrollment.id,
											metadata: {
												context: 'course',
												course_id: course.id,
												cohort_id: data.cohortId,
												enrollment_id: enrollment.id,
												template_id: template.id,
												session_number: data.targetSession
											}
										});
									}

									// Send emails
									if (emailsToSend.length > 0) {
										const courseReplyTo = (course.email_branding_config as { reply_to_email?: string } | null)?.reply_to_email || null;
									const courseFromEmail = await buildCourseFromEmail(course);

										emailResults = await sendBulkEmails({
											emails: emailsToSend,
											emailType: 'session_advance',
											resendApiKey: RESEND_API_KEY,
											supabase: supabaseAdmin,
											options: {
												replyTo: courseReplyTo ?? undefined,
												fromEmail: courseFromEmail,
												commonMetadata: {
													sentBy: user.id,
													sentAt: new Date().toISOString()
												}
											}
										});
									}
								}
							} else {
								console.warn('session_materials_ready template not found for course', course.id);
							}
						}
					} catch (emailError) {
						console.error('Error sending advancement emails:', emailError);
						// Don't fail the whole operation if email fails
					}
				}

				return json({
					success: true,
					message: `Advanced ${data.studentIds.length} students to Session ${data.targetSession}${data.sendEmail ? ` (${emailResults.sent} emails sent)` : ''}`,
					data: {
						studentIds: data.studentIds,
						targetSession: data.targetSession,
						emailSent: data.sendEmail,
						emailResults
					}
				});
			}

			case 'update_student_session': {
				if (data.sessionNumber < 0 || data.sessionNumber > 8) {
					throw error(400, 'Invalid session number');
				}

				// Validate enrollment belongs to this course
				if (!await validateEnrollmentBelongsToCourse(data.enrollmentId, courseSlug)) {
					throw error(403, 'Enrollment does not belong to this course');
				}

				const result = await CourseMutations.updateEnrollment({
					userId: data.enrollmentId,
					updates: {
						current_session: data.sessionNumber
					}
				});

				if (result.error) {
					throw error(500, result.error.message || 'Failed to update session');
				}

				return json({
					success: true,
					data: result.data,
					message: 'Session updated successfully'
				});
			}

			case 'bulk_assign_hub': {
				if (!data.enrollmentIds || data.enrollmentIds.length === 0) {
					throw error(400, 'No participants selected');
				}

				// Validate all enrollments belong to this course
				if (!await validateEnrollmentsBelongToCourse(data.enrollmentIds, courseSlug)) {
					throw error(403, 'Some enrollments do not belong to this course');
				}
				// Validate hub belongs to this course (if assigning to a hub)
				if (data.hubId && !await validateHubBelongsToCourse(data.hubId, courseSlug)) {
					throw error(403, 'Hub does not belong to this course');
				}

				// Update all selected enrollments with the hub_id
				const { error: updateError } = await supabaseAdmin
					.from('courses_enrollments')
					.update({ hub_id: data.hubId || null })
					.in('id', data.enrollmentIds);

				if (updateError) {
					throw error(500, updateError.message || 'Failed to assign hub');
				}

				const hubName = data.hubId ? 'hub' : 'no hub';
				return json({
					success: true,
					message: `${data.enrollmentIds.length} participant(s) assigned to ${hubName}`
				});
			}

			default:
				throw error(400, 'Invalid action');
		}
	} catch (err: any) {
		console.error('API error:', err);

		if (err?.status) {
			throw err;
		}

		throw error(500, 'Internal server error');
	}
};

/**
 * GET handler for course admin queries
 * Delegates all queries to the course data repository
 */
export const GET: RequestHandler = async (event) => {
	const courseSlug = event.params.slug;
	if (!courseSlug) throw error(400, 'Missing course slug');

	// Require admin authentication
	await requireCourseAdmin(event, courseSlug);

	const { url } = event;
	const endpoint = url.searchParams.get('endpoint');
	const cohortId = url.searchParams.get('cohort_id');

	try {
		// Handle courses_enrollments endpoint
		if (endpoint === 'courses_enrollments') {
			// If cohortId provided, validate it belongs to this course
			if (cohortId && !await validateCohortBelongsToCourse(cohortId, courseSlug)) {
				throw error(403, 'Cohort does not belong to this course');
			}

			const result = await CourseQueries.getEnrollments(cohortId || undefined);

			if (result.error) {
				throw error(500, result.error.message || 'Failed to fetch users');
			}

			return json({
				success: true,
				data: result.data
			});
		}

		// Handle email_history endpoint - last few emails logged per enrollment in a cohort
		if (endpoint === 'email_history' && cohortId) {
			if (!await validateCohortBelongsToCourse(cohortId, courseSlug)) {
				throw error(403, 'Cohort does not belong to this course');
			}

			const { data: enrollments, error: enrollmentsError } = await supabaseAdmin
				.from('courses_enrollments')
				.select('id, email')
				.eq('cohort_id', cohortId);

			if (enrollmentsError) {
				throw error(500, enrollmentsError.message || 'Failed to fetch enrollments');
			}

			const emailByEnrollmentId = new Map((enrollments || []).map((e) => [e.id, (e.email || '').toLowerCase()]));
			const enrollmentIds = [...emailByEnrollmentId.keys()];
			if (enrollmentIds.length === 0) {
				return json({ success: true, data: {} });
			}

			const { data: logs, error: logsError } = await supabaseAdmin
				.from('platform_email_log')
				.select('enrollment_id, recipient_email, email_type, subject, sent_at, status, metadata, email_templates(name)')
				.in('enrollment_id', enrollmentIds)
				.order('sent_at', { ascending: false });

			if (logsError) {
				throw error(500, logsError.message || 'Failed to fetch email history');
			}

			// A log row is "system" (no admin in the loop) unless its metadata
			// carries who triggered it - the general email composer stamps this on
			// every send, automatic enrolment/payment/reflection emails never do.
			const sentByIds = [...new Set((logs || []).map((l) => (l.metadata as any)?.sentBy).filter(Boolean))];
			let sentByName: Record<string, string> = {};
			if (sentByIds.length > 0) {
				const { data: senders } = await supabaseAdmin
					.from('user_profiles')
					.select('id, full_name')
					.in('id', sentByIds);
				sentByName = Object.fromEntries((senders || []).map((s) => [s.id, s.full_name || '']));
			}

			// Group by enrollment, keeping only the most recent 5 per participant.
			// enrollment_id means "this email is about this enrollment" - admin/hub
			// notifications about a new signup carry it too, even though they went
			// to someone else. recipient_email is who actually got it, so that's
			// what scopes this to "emails we sent them."
			const byEnrollment: Record<string, any[]> = {};
			for (const log of logs || []) {
				if (!log.enrollment_id) continue;
				if ((log.recipient_email || '').toLowerCase() !== emailByEnrollmentId.get(log.enrollment_id)) continue;
				const bucket = (byEnrollment[log.enrollment_id] ??= []);
				if (bucket.length < 5) {
					const sentBy = (log.metadata as any)?.sentBy;
					bucket.push({ ...log, sent_by_name: sentBy ? sentByName[sentBy] || 'Admin' : null });
				}
			}

			return json({ success: true, data: byEnrollment });
		}

		// Handle attendance endpoint
		if (endpoint === 'attendance' && cohortId) {
			// Validate cohort belongs to this course
			if (!await validateCohortBelongsToCourse(cohortId, courseSlug)) {
				throw error(403, 'Cohort does not belong to this course');
			}

			const result = await CourseQueries.getAttendanceRecords(cohortId);

			if (result.error) {
				throw error(500, result.error.message || 'Failed to fetch attendance');
			}

			return json({
				success: true,
				data: result.data || []
			});
		}

		// Handle reflection_responses endpoint
		if (endpoint === 'reflection_responses' && cohortId) {
			// Validate cohort belongs to this course
			if (!await validateCohortBelongsToCourse(cohortId, courseSlug)) {
				throw error(403, 'Cohort does not belong to this course');
			}

			const result = await CourseQueries.getReflectionResponsesForCohort(cohortId);

			if (result.error) {
				throw error(500, result.error.message || 'Failed to fetch reflections');
			}

			return json({
				success: true,
				data: result.data || []
			});
		}

		// Handle sessions_with_questions endpoint
		if (endpoint === 'sessions_with_questions') {
			const moduleId = url.searchParams.get('module_id');
			if (!moduleId) {
				throw error(400, 'module_id is required');
			}

			// Validate module belongs to this course
			if (!await validateModuleBelongsToCourse(moduleId, courseSlug)) {
				throw error(403, 'Module does not belong to this course');
			}

			const result = await CourseQueries.getSessionsWithReflectionQuestions(moduleId);

			if (result.error) {
				throw error(500, result.error.message || 'Failed to fetch sessions with questions');
			}

			return json({
				success: true,
				data: result.data || []
			});
		}

		// Handle recent activity endpoint
		if (endpoint === 'recent_activity' && cohortId) {
			// Validate cohort belongs to this course
			if (!await validateCohortBelongsToCourse(cohortId, courseSlug)) {
				throw error(403, 'Cohort does not belong to this course');
			}

			const result = await CourseQueries.getRecentActivity(cohortId);

			if (result.error) {
				throw error(500, result.error.message || 'Failed to fetch recent activity');
			}

			// Map activity_type to icon type expected by component
			const getActivityType = (activityType) => {
				const typeMap = {
					'reflection_submitted': 'reflection',
					'reflection_resubmitted': 'reflection',
					'reflection_passed': 'reflection',
					'reflection_needs_revision': 'reflection',
					'reflections_marked': 'reflection',
					'attendance_marked': 'attendance',
					'attendance_submitted': 'attendance',
					'session_changed': 'advancement',
					'advancement_email_sent': 'email'
				};
				return typeMap[activityType] || 'reflection';
			};

			const formattedActivities = (result.data || []).map((a) => ({
				type: getActivityType(a.activity_type),
				description: a.description,
				created_at: a.created_at
			}));

			return json({
				success: true,
				data: formattedActivities
			});
		}

		// Handle hubs endpoint
		if (endpoint === 'check_email') {
			const emailToCheck = url.searchParams.get('email')?.trim().toLowerCase();
			if (!emailToCheck) return json({ success: true, exists: false });

			const { data: existingProfile } = await supabaseAdmin
				.from('user_profiles')
				.select('id')
				.eq('email', emailToCheck)
				.maybeSingle();

			return json({ success: true, exists: !!existingProfile });
		}

		if (endpoint === 'payments') {
			// A participant's payments for THIS course (scoped by course slug so a
			// course admin never sees another course's billing). Matched by email,
			// mirroring the participant profile page.
			const emailParam = url.searchParams.get('email')?.trim().toLowerCase();
			if (!emailParam) return json({ success: true, data: [] });

			const { data, error: payErr } = await supabaseAdmin
				.from('courses_payments')
				.select(`
					id, amount_cents, currency, status, created_at, paid_at,
					stripe_invoice_url, discount_code, discount_amount_cents,
					cohort:courses_cohorts!inner (
						name,
						module:courses_modules!inner (
							name,
							course:courses!inner ( slug )
						)
					)
				`)
				.eq('email', emailParam)
				.eq('cohort.module.course.slug', courseSlug)
				// Superseded retries are noise on a participant's payment history.
				.is('superseded_by', null)
				.order('created_at', { ascending: false });

			if (payErr) throw error(500, payErr.message || 'Failed to fetch payments');

			return json({ success: true, data: data || [] });
		}

		if (endpoint === 'hubs') {
			const { data: course } = await CourseQueries.getCourse(courseSlug);
			if (!course) {
				throw error(404, 'Course not found');
			}

			const result = await CourseQueries.getHubs(course.id);

			if (result.error) {
				throw error(500, result.error.message || 'Failed to fetch hubs');
			}

			return json({
				success: true,
				data: result.data || []
			});
		}

		// Default: fetch cohorts (for course overview)
		const { data: course } = await CourseQueries.getCourse(courseSlug);

		if (!course) {
			throw error(404, 'Course not found');
		}

		const result = await CourseQueries.getCohorts(course.id);

		if (result.error) {
			throw error(500, result.error.message || 'Failed to fetch cohorts');
		}

		return json({
			success: true,
			data: result.data || []
		});
	} catch (err: any) {
		console.error('API error:', err);

		if (err?.status) {
			throw err;
		}

		throw error(500, 'Internal server error');
	}
};

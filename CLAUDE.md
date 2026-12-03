# Arch Tools - Quick Reference

**Stack:** SvelteKit + Svelte 5 + Supabase + Tailwind v4 + Resend

**Env:** Copy `.env.example` → `.env` (Supabase + Resend keys)

### File Editing (Tab-Indented Files)

This codebase uses **tabs for indentation**. The Read tool renders tabs as spaces, which causes Edit `old_string` mismatches. To avoid whitespace rabbit holes:

- **Keep `old_string` short** — use 1-3 unique lines, not large blocks
- **If an Edit fails due to whitespace**, use `Bash` with a heredoc or `sed` to make the edit — do NOT loop trying `cat -vet`/`awk`/`sed -n` to diagnose indentation
- **Never copy-paste indentation from Read output** into Edit — it will be wrong

---

## Critical Patterns

### Auth (`$lib/server/auth.ts`)

Two modes: `throw_error` (API routes) or `redirect` (page routes)

```ts
import { requireModule, requireCourseAdmin, requireCourseAccess } from '$lib/server/auth';

// Platform-level auth
const { user, profile } = await requireModule(event, 'platform.admin');
const { user, profile } = await requireModule(event, 'platform.admin', { mode: 'redirect', redirectTo: '/my-courses' });

// Course-level auth
const { user, enrollment } = await requireCourseAdmin(event, courseSlug);
const { user, enrollment } = await requireCourseAccess(event, courseSlug);
```

**Platform modules:** `platform.admin`, `editor`, `dgr`, `courses.participant`, `courses.manager`, `courses.admin`
**Course roles:** `admin`, `student`, `coordinator`

### Notifications

**NEVER use `alert()` or `confirm()`.** Always use:

```ts
import { toastError, toastSuccess, toastWarning } from '$lib/utils/toast-helpers.js';
toastError('Failed');
toastSuccess('Saved!');
```

For confirmations:
```svelte
<ConfirmationModal show={showConfirm} onConfirm={handleDelete} onCancel={() => showConfirm = false}>
  <p>Delete this?</p>
</ConfirmationModal>
```

### API Requests

```ts
import { apiGet, apiPost, apiPut, apiDelete } from '$lib/utils/api-handler.js';

const data = await apiGet('/api/endpoint', { successMessage: 'Done!' });
await apiPost('/api/endpoint', formData, { successMessage: 'Saved' });
```

### Text on course accent colours

Course admins pick any accent colour, so **never hardcode `color: white` / `text-white` / a dark colour on an accent fill.** Use the computed variables (set by the course layouts via `readableTextOn()` in `$lib/utils/theme-contrast.ts`):

```css
background: var(--course-accent-light); color: var(--course-on-accent-light);
background: var(--course-accent-dark);  color: var(--course-on-accent-dark);
```

### Dropdowns (overflow-safe)

```ts
import { createDropdown } from '$lib/utils/dropdown.js';
```

See `/src/lib/utils/dropdown-usage-examples.md`

### Form Validation

```ts
import { validate, validators } from '$lib/utils/form-validator.js';

const result = validate(formData, {
  email: [validators.required, validators.email],
  password: [validators.required, validators.minLength(6)]
});
```

### Supabase

**Server:** Always use admin client
```ts
import { supabaseAdmin } from '$lib/server/supabase.js';

const { data } = await supabaseAdmin.from('table').select('*').eq('id', id);
```

**NEVER call a session-returning auth method on `supabaseAdmin`.** `signInWithPassword()`, `verifyOtp()`, `setSession()` and `exchangeCodeForSession()` make the shared client *adopt* that user's token, so every later query on the instance runs as them — silently, since `auth_otp_tracker` and `courses_payment_failures` have RLS on with no policies. `persistSession: false` does not help. To check a password use `verifyPassword()` from the same module; for anything session-bound use `event.locals.supabase`. (`signInWithOtp()` is safe — it only sends the email.)

**Changing a password: act as the user, not as an admin.** `admin.updateUserById({ password })` revokes *every* session on the account including the caller's own, so they get a 200 and are signed out by the next request. Use `event.locals.supabase.auth.updateUser({ password })`, which leaves the caller's session intact and still invalidates the others. `admin.updateUserById` remains correct for an admin resetting *someone else's* password.

**Client:** Access via `event.locals.supabase` in load functions

### Email Template Variables

Email templates use `{{variable}}` substitution. Variables containing HTML **must** use `data-type` patterns recognized by `convertToMjmlComponents()` in `compiler.js`. This ensures they work in both browser preview AND MJML email compilation.

**Rules:**
- **Buttons:** Use `createEmailButton()` from `$lib/email/email-button.ts` — NEVER raw HTML tables/VML/`<mj-button>`
- **All course variables:** Use `buildCourseVariablesFromEnrollment()` from `$lib/email/context-config.ts` — this is the single source of truth. `buildVariableContext()` in email-service.js is just a thin input adapter.
- **New HTML variables:** Must output `data-type="..."` patterns and add a corresponding conversion in `convertToMjmlComponents()`

```ts
import { createEmailButton } from '$lib/email/email-button';
// Works in both browser preview (styled <a> tag) and email sending (converts to <mj-button>)
variables.loginButton = createEmailButton('Go to Course', url, accentDark);
```

---

## Svelte 5 Essentials

Use `$state()`, `$derived()`, `$props()`, `$effect()`. **NOT** `export let`, `on:click`, or stores. See [SVELTE5_BEST_PRACTICES.md](./SVELTE5_BEST_PRACTICES.md) for full patterns.

---

## Key Files

- **Auth:** `$lib/server/auth.ts`
- **Toast:** `$lib/utils/toast-helpers.js`
- **API:** `$lib/utils/api-handler.js`
- **Validation:** `$lib/utils/form-validator.js`
- **Dropdown:** `$lib/utils/dropdown.js`
- **Email:** `$lib/utils/email-service.js`, `$lib/email/compiler.js`, `$lib/email/context-config.ts`
- **Email Button:** `$lib/email/email-button.ts` (shared, client+server importable)
- **Reflection Status:** `$lib/utils/reflection-status.ts` (status labels, badges, icons for courses reflections)
- **DB Types:** `$lib/database.types.ts` (regenerate with `npm run update-types`)

## Database

**Schema changes:** Follow **AGENTS.md** workflow

### Table Query Efficiency

**NEVER use `mcp__supabase__list_tables` unfiltered (14,000+ tokens).** Always use targeted SQL:

```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name LIKE 'courses%'
ORDER BY table_name;
```

### Table Groups (filter by prefix)

| Group | Prefix | Count | Tables |
|-------|--------|-------|--------|
| **Courses** | `courses%` | 16 | courses, courses_activity_log, courses_attendance, courses_cohorts, courses_community_feed, courses_discount_codes, courses_enrollment_imports, courses_enrollment_links, courses_enrollments, courses_hubs, courses_materials, courses_modules, courses_payments, courses_reflection_questions, courses_reflection_responses, courses_sessions |
| **DGR** | `dgr_%` | 5 | dgr_assignment_rules, dgr_contributors, dgr_promo_tiles, dgr_schedule, dgr_templates |
| **Email** | `email_%` | 2 | email_templates, email_images |
| **Liturgical** | `lectionary%` / `liturgical_%` / `ordo_%` | 6 | lectionary, lectionary_readings, liturgical_calendar, liturgical_years, ordo_calendar, ordo_lectionary_mapping |
| **Platform** | `platform_%` / `admin_%` / `user_%` | 4 | admin_settings, platform_email_log, platform_settings, user_profiles |
| **Other** | — | 4 | auth_otp_tracker, parishes, scheduled_tasks, stripe_events |

---

## Testing & Validation

**Before pushing changes, run tests and validators:**

```bash
npm test              # Run all tests (database + API tests, ~6 min; one run at a time)
npm run validate-api  # Check API endpoint/frontend parameter mismatches
```

### API Contract Validation

`validate-api` detects mismatches between frontend API calls and backend endpoints (query params, body params, HTTP methods). See `tests/README.md` for details.

---

## Other Docs

- **AGENTS.md** - Database migration workflow
- **AUTHENTICATION.md** - Detailed auth docs
- **COURSES.md** - Course architecture
- **DGR.md** - Daily Gospel Reflections system
- **LITURGICAL_SYSTEM.md** - Liturgical calendar and readings
- **UNIFIED_EMAIL_SYSTEM.md** - Email templates, sending, and branding (courses, DGR, platform)
- **Enrolment system** - the `enroll-system` skill (`.claude/skills/enroll-system/SKILL.md`) is the deep reference for enrolment links, cohorts, hubs, pricing, free/paid signup, Stripe checkout + webhook, account provisioning, smart-login/OTP, and emails. Invoke it (or read it) before working on anything in the signup/checkout/payment/claim flow.

# Authentication & Authorization System

Last Updated: 2026-02-04

---

## Overview

This is an **invite-only authentication system** where:
1. Admins pre-create user accounts (platform users OR course enrollments)
2. Users login with their email at `/login`
3. System sends 6-digit OTP to verify email ownership
4. New users set a password; existing users can use password or OTP

**No invitation codes or tokens** - users just need their email address.

**No automatic emails** - admins inform users directly via their preferred channel.

---

## Core Flow

### For New Users (Pending)

```
Admin creates user via /settings (Users tab) OR bulk imports course enrollment
  ↓
Auth account created immediately (auth.users + user_profiles)
  ↓
Admin tells user: "Visit [site]/login with your email"
  ↓
User visits /login → Enters email → Clicks "Continue"
  ↓
System checks: User exists? Has password?
  → User exists, no password → Send OTP
  ↓
User enters 6-digit OTP from email
  ↓
User redirected to /login/setup-password
  ↓
User creates password
  ↓
Redirect to dashboard based on modules/enrollments
```

### For Existing Users

```
User visits /login
  ↓
User enters email → clicks "Continue"
  ↓
System checks: User has password?
  → Yes → Show password field
  ↓
User enters password → clicks "Sign in"
  ↓
Success → Redirect to dashboard

OR (if password forgotten/failed):
  ↓
User clicks "Send me a login code instead"
  ↓
OTP sent to email
  ↓
User enters OTP → Redirect to dashboard
```

---

## User Creation Methods

### Method 1: Platform Users (`/settings` → Users)

**Who:** Platform admins with `platform.admin` module
**Creates:** Users with platform-level modules (platform.admin, editor, dgr, courses.admin, etc.)

**Process:**
1. Admin clicks "Add User"
2. Enters email, name, modules
3. Clicks "Send Invitation" (creates auth account, no email sent)
4. User created with status: pending (no password)
5. Admin informs user directly: "Login at [site]/login with: youremail@example.com"

### Method 2: Course Enrollments (Bulk CSV Import)

**Who:** Course admins
**Creates:** Users enrolled in specific courses with `courses.participant` module

**Process:**
1. Admin uploads CSV with email, full_name, hub, cohort
2. System creates auth accounts for all new emails
3. System creates user_profiles with `courses.participant` module
4. System creates course enrollments linked to user_profile_id
5. Admin informs participants: "Login at [site]/login with your email"

**Both methods create users the same way** - auth.users account immediately, no emails, users login via `/login`.

---

## Security Model

### 1. Pre-Invited Accounts Only
- Users **must** be pre-created by admins
- No self-registration
- Admin controls who has access
- Two creation methods: platform users or course enrollments

### 2. Email Verification
- OTP sent to email proves ownership
- 6-digit code, 1-hour expiration (Supabase default)
- **OTP Deduplication (prevents code invalidation):**
  - Tracked in `auth_otp_tracker` table (email + sent_at + expires_at)
  - If valid OTP exists → returns "already sent" without generating new code
  - Solves: Users clicking email link multiple times invalidating their own code
- **OTP Send Rate Limiting:**
  - Application-level: 5 requests/min per IP (in-memory)
  - Force resend cooldown: 30 seconds minimum between explicit resends
  - Supabase-level: Built-in verification rate limiting

### 3. Password Detection
- Uses `encrypted_password` field to determine if password exists
- Pending users (no password) → OTP flow
- Active users (with password) → Password flow

### 4. Database Security
- All user and authentication-related data is protected by Row Level Security (RLS)
- No public SELECT policies on user tables
- All authentication queries go through server endpoints
- Email addresses are never exposed in client-side queries or API responses

### 5. Rate Limiting
- In-memory per-IP rate limiting: 5 req/min
- **Note:** This is per-node and resets on restart
- For production at scale, consider Redis/Postgres-based limiting

### 6. Session Management

**Server-side session handling** (`hooks.server.ts`):
- Uses `getUser()` (not `getSession()`) for secure server-side auth
- Caches session per-request to avoid duplicate auth calls
- Automatically clears stale cookies on `refresh_token_not_found` errors

**Auth callback handlers** (`/login/callback`, `/login/confirm`):
- Do NOT call `signOut()` before verifying new tokens
- New sessions from `exchangeCodeForSession()` or `verifyOtp()` replace existing sessions
- Failed auth flows preserve existing sessions (don't revoke valid tokens)

**Logout handlers** (`/auth/logout`, `/login/logout`):
- Try-catch around `signOut()` to handle already-invalid sessions
- Manually clear all `sb-*` cookies as fallback
- Always redirect to `/login` regardless of errors

---

## Database Schema

### `user_profiles`
- `id` (UUID) - Matches auth.users.id
- `email` (TEXT) - User email
- `full_name` (TEXT) - User's full name
- `modules` (TEXT[]) - Permission modules
- `assigned_course_ids` (JSONB) - For courses.manager module

### `auth.users` (Supabase Auth)
- `email` - User email
- `encrypted_password` - NULL if no password set yet (pending user)
- Managed by Supabase Auth

### `courses_enrollments`
- `user_profile_id` (UUID) - Links to user_profiles
- `email` (TEXT) - Denormalized for performance
- `full_name` (TEXT) - User's name
- `cohort_id` (UUID) - Which cohort they're in
- `role` (TEXT) - 'student', 'admin', 'coordinator'
- `status` (TEXT) - 'pending', 'active', 'completed', 'withdrawn'

### `auth_otp_tracker`
- `email` (TEXT, PRIMARY KEY) - User email
- `sent_at` (TIMESTAMPTZ) - When OTP was sent
- `expires_at` (TIMESTAMPTZ) - When OTP expires (1 hour after sent_at)

**Purpose:** Prevents OTP code invalidation from multiple link clicks. Only service role can access (RLS enabled, no policies).

**Note:** All users (pending and active) are stored in the same tables. Status is implicit:
- Pending user: `encrypted_password` is NULL
- Active user: `encrypted_password` exists

---

## API Endpoints

### `POST /api/auth/check-email`
**Purpose:** Determine authentication path for email

**Request:**
```json
{
  "email": "user@example.com"
}
```

**Response (existing user with password):**
```json
{
  "exists": true,
  "nextStep": "password",
  "hasPassword": true,
  "message": "Enter your password to continue"
}
```

**Response (pending user, no password):**
```json
{
  "exists": true,
  "nextStep": "otp",
  "hasPassword": false,
  "message": "A verification code will be sent to your email"
}
```

**Response (user doesn't exist):**
```json
{
  "exists": false,
  "nextStep": "error",
  "message": "No account found. Please contact your administrator."
}
```

### `POST /api/auth/send-otp`
**Purpose:** Send OTP with deduplication (prevents code invalidation from multiple clicks)

**Request:**
```json
{
  "email": "user@example.com",
  "force": false  // optional - set true for explicit "Resend code" requests
}
```

**Response (new code sent):**
```json
{
  "success": true,
  "alreadySent": false,
  "message": "A 6-digit verification code has been sent to your email."
}
```

**Response (valid code already exists):**
```json
{
  "success": true,
  "alreadySent": true,
  "message": "A verification code was already sent to your email. Please check your inbox."
}
```

**Response (force resend blocked - cooldown):**
```json
{
  "success": true,
  "alreadySent": true,
  "message": "A verification code was recently sent. Please wait before requesting a new one."
}
```

**Security:**
- Rate limited: 5 requests/min per IP
- Force resend cooldown: 30 seconds
- Only tracks successful sends (can't pollute with fake emails)
- Uses `shouldCreateUser: false` - won't create accounts for non-existent emails

### `POST /api/admin/users`
**Purpose:** Create platform user
**Auth:** Requires `platform.admin` module
**Creates:** auth.users + user_profiles with specified modules

### `POST /admin/courses/[slug]/api` (action: upload_csv)
**Purpose:** Bulk import course enrollments
**Auth:** Requires course admin access
**Creates:** auth.users + user_profiles + courses_enrollments

---

## Module-Based Authorization

### Platform Modules (in `user_profiles.modules`)

| Module | Access |
|--------|--------|
| `users` | **Platform admin** - Manage all users, create users, manage all permissions (highest platform privilege) |
| `editor` | Content editor access |
| `dgr` | Daily Gospel Reflections management |
| `courses.participant` | Access enrolled courses (auto-assigned on course import) |
| `courses.manager` | Manage assigned courses (via assigned_course_ids) |
| `courses.admin` | Manage ALL courses platform-wide |

### Auth Helper Functions (`$lib/server/auth.ts`)

```typescript
// Platform-level
await requireModule(event, 'platform.admin');
await requireModuleLevel(event, 'courses.admin');
await requireAnyModule(event, ['courses.manager', 'courses.admin']);

// Course-level
await requireCourseAdmin(event, courseSlug);
await requireCourseAccess(event, courseSlug);
await requireCourseRole(event, courseSlug, ['admin', 'coordinator']);
```

**Response Modes:**
- `mode: 'throw_error'` - Returns HTTP 401/403 (for API routes)
- `mode: 'redirect'` - Returns 303 redirect (for page routes)

---

## User Experience

### `/login` Page - Email-First Interface

**Step 1: Email**
```
Enter email → Continue
```

**Step 2a: Password (if user has one)**
```
Enter password → Sign in
OR
Send me a login code instead (button)
```

**Step 2b: OTP (if pending or code requested)**
```
Enter 6-digit code → Verify
```

**Step 3: Setup Password (new users only)**
```
Enter new password → Confirm → Set Password
```

### Email Link Login (Frictionless Onboarding)

Welcome emails can include smart login links that streamline the onboarding experience:

**URL Parameters:**
- `?email=user@example.com` - Pre-fills email field
- `?send=true` - Auto-checks account and sends OTP if needed
- `?course=accf` - Applies course-specific branding

**Email Variable:**
- `{{loginLink}}` - Smart login link: `/login?course=slug&email=user@example.com&send=true`

The `{{loginLink}}` variable automatically:
- Pre-fills the user's email
- Shows password field if they have a password
- Auto-sends OTP if they're a new user (no password yet)

**User Flow with `{{loginLink}}`:**
```
1. User clicks "Access Your Dashboard" in welcome email
2. Login page loads with course branding, email pre-filled
3. System checks account:
   - Has password? → Shows password field
   - New user? → Auto-sends OTP, shows code field
4. User enters password OR 6-digit code
5. New users set up password (first time only)
6. Redirected to course dashboard
```

**Edge Cases Handled:**
- Already logged in → Redirects to dashboard immediately
- User has password → Shows password field (no auto-OTP)
- Invalid email format → Shows error, clears URL params
- **Multiple link clicks (OTP deduplication):**
  - Server tracks OTP sends in `auth_otp_tracker` table
  - If valid OTP exists (within 1 hour) → "Code already sent" message, no new code
  - Previous code remains valid - user can enter it
  - Explicit "Resend code" button uses `force: true` (30s cooldown)
- Recent auto-send (30s client-side) → Shows form with message, prevents refresh spam
- Rate limited (5 req/min) → Shows "too many requests" error
- Email not in system → Shows "contact administrator" error
- Supabase rate limited → Shows appropriate error

**Security:**
- Email cleared from URL after reading (browser history protection)
- Rate limiting: 10 requests/min per IP on check-email endpoint
- OTP still required - no bypass of email verification
- Session storage prevents duplicate sends on refresh/back button

---

## Admin Experience

### Creating Platform Users (`/settings` → Users)

1. Click "Add User"
2. Enter email, name, modules
3. Click "Send Invitation"
4. User created in pending state (no password)
5. **No automatic email sent** - Admins communicate directly
6. Admin tells user: "Visit [site]/login and sign in with your email address"

### Enrolling Course Participants (Bulk CSV Import)

1. Navigate to course cohort management
2. Click "Add Participants"
3. Upload CSV with: email, full_name, hub (optional)
4. System processes each row:
   - Creates auth account if user doesn't exist
   - Creates user_profiles if doesn't exist
   - Assigns `courses.participant` module
   - Creates enrollment record
5. **No automatic email sent** - Admins communicate directly
6. Admin tells participants: "Login at [site]/login with your email"

**Key Point:** Both methods create real auth accounts immediately. Users can login right away at `/login`.

---

## Known Limitations & Trade-offs

### 1. Email Enumeration
**Reality:** The system reveals if an email exists or not.

**Why it's acceptable:** This is an invite-only B2B system where:
- Only pre-invited emails exist
- Target users are known staff/members/participants
- Enumeration doesn't grant access (still need OTP)

### 2. In-Memory Rate Limiting
**Reality:** Rate limits are per-node and reset on restart.

**Why it's acceptable for now:**
- Small scale, single instance
- Move to Redis/Postgres when scaling horizontally

**Attack surface:** 5 req/min per IP makes brute force impractical for casual attackers, but distributed attacks could bypass this.

### 3. OTP Security
**Reality:** 6-digit codes = ~1M combinations, 1-hour window

**Why it's acceptable:**
- Supabase has built-in rate limiting on OTP verification
- Requires email access (2FA: something you know + something you have)
- OTP deduplication prevents code churn from multiple link clicks
- 1-hour window balances UX with security (can reduce if needed)

### 4. No Automatic Emails
**Reality:** System doesn't send invitation emails automatically.

**Why it's acceptable:**
- Admins control communication channels
- Avoids email delivery issues
- More flexible (SMS, in-person, phone, etc.)

**Future:** Optional email notifications can be added later.

---

## Password Reset Flow

**Current Implementation:**
Users who forget their password use the OTP fallback:
1. User goes to `/login` and enters email
2. System shows password field
3. User clicks "Send me a login code instead"
4. OTP sent to email
5. User enters OTP and logs in
6. User can change password in `/profile` (if implemented)

**Admin Reset:**
Admins with `platform.admin` module can reset passwords via the `/settings` page:
- Select user → Click "Reset Password" → Admin sets temporary password
- User logs in with temporary password and changes it

**Future Enhancement:**
Dedicated "Forgot Password" flow with email-based reset link (similar to standard password reset UX).

---

## Supabase Configuration

**CRITICAL:** Set these in Supabase Dashboard:

1. **Authentication → Providers → Email**
   - ✅ Enable "Email OTP" (not Magic Link)
   - ✅ Set OTP expiry to 3600 seconds (1 hour)
   - ✅ Disable "Confirm Email" (we handle via OTP)
   - **Note:** OTP expiry must match `OTP_VALIDITY_SECONDS` in `/api/auth/send-otp`

2. **Authentication → Email Templates**
   - Update "Magic Link" template (used for OTP)
   - Use `{{ .Token }}` variable for 6-digit code

3. **Authentication → URL Configuration**
   - Site URL: `https://yourdomain.com`
   - Redirect URLs: Include /login, /login/callback

---

## Implementation Files

### Core Auth Infrastructure
- `/src/hooks.server.ts` - Server hooks with `safeGetSession()` and cookie management
- `/src/lib/server/auth.ts` - Unified auth library (requireAuth, requireModule, etc.)

### Login Flow
- `/src/routes/login/+page.svelte` - Main login UI (email → password/OTP)
- `/src/routes/login/+page.server.ts` - Server-side session check, course branding
- `/src/routes/login/setup-password/+page.svelte` - Password creation for new users
- `/src/routes/login/callback/+server.ts` - PKCE code exchange, token hash verification
- `/src/routes/login/confirm/+server.ts` - OTP token verification
- `/src/routes/login/error/+page.svelte` - Auth error display

### Logout
- `/src/routes/auth/logout/+server.ts` - API logout endpoint
- `/src/routes/login/logout/+page.server.ts` - Page-based logout

### API Endpoints
- `/src/routes/api/auth/check-email/+server.js` - Email lookup, determines auth flow
- `/src/routes/api/auth/send-otp/+server.ts` - OTP sending with deduplication
- `/src/routes/api/admin/users/+server.js` - Platform user creation

### Course Enrollments
- `/src/routes/admin/courses/[slug]/api/+server.ts` - Bulk CSV import (upload_csv action)

---

## Troubleshooting

### "Refresh Token Not Found" Errors
**Symptom:** Users get logged out and can't log back in.

**Cause:** Stale refresh tokens in browser cookies that no longer exist on Supabase server.

**Solution:**
1. User visits `/login/logout` to force-clear all auth cookies
2. User can then log in fresh at `/login`
3. If persistent, manually clear cookies in browser DevTools → Application → Cookies → delete all `sb-*` cookies

**Prevention:** The system now:
- Catches these errors in `hooks.server.ts` and auto-clears cookies
- Logout handlers clear cookies even if `signOut()` fails
- Callback handlers don't prematurely revoke tokens

### "No Account Found" on Login
**Symptom:** User enters valid email but gets "No account found" error.

**Cause:** User lookup failed (rare edge case with `listUsers()` API).

**Solution:** The `check-email` endpoint now:
1. First looks up user via `user_profiles` table (fast, reliable)
2. Gets auth details via `getUserById` (direct lookup)
3. Falls back to `listUsers()` only if needed

### Session Not Persisting
**Symptom:** User logs in but gets logged out on next page load.

**Check:**
1. Cookies being set? (DevTools → Application → Cookies)
2. `sb-*` cookies should exist after login
3. Check server logs for auth errors

---

## Future Improvements

### Security
- [ ] Redis-based rate limiting for horizontal scaling
- [ ] Add CAPTCHA on login after N failed attempts
- [ ] IP blocklist for known bad actors
- [ ] Periodic cleanup of `auth_otp_tracker` table (old entries)

### UX
- [ ] Optional "You've been invited" email on user creation
- [ ] Email templates with branded design
- [ ] Dedicated "Forgot Password" flow with email reset link
- [ ] Session activity log (login history per user)
- [ ] Password change interface in `/profile`

### Architecture
- [ ] Add comprehensive test suite for authentication flows
- [ ] Document admin password reset endpoint
- [ ] Consider moving rate limiting to Postgres for persistence


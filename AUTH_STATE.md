# Qefas Hub — Authentication & Database Architecture Log (AUTH_STATE.md)

> **MANDATORY**: Before touching any authentication flow, auth page (login, register, forgot-password, reset-password, OAuth callback, verification), session middleware, or database connection/migration layer:
> 1. **Read this file first** to understand historical decisions, token lifecycle, school links, and guards.
> 2. **Document every change** made to authentication or database connection logic in this file with a dated entry, explanation, affected files, and verification steps.

---

## 1. Authentication Architecture Overview

### User Roles & Entity Types
- `ADMIN` — School Administrators and System Owners
- `TEACHER` — School Educators and Independent Tutors
- `STUDENT` — Learners enrolled in classes / schools
- `PARENT` — Guardians linked to student accounts

### Token Lifecycle & Session Handling
- **JWT Storage**:
  - Web: HttpOnly / Secure cookies & Bearer tokens stored in auth state (`useAuthStore`).
  - Mobile: Expo SecureStore (`Mobile/lib/auth/secure-store.ts`).
- **Token Refresh**:
  - Managed by Axios response interceptors (`lib/api/client.ts`).
  - Automatic token refresh on 401 with queuing to prevent duplicate refresh requests.
  - Automatic redirection to login on token invalidation or manual sign-out (`authEvents.ts`).

### Multi-Tenant & School Context Resolution
- Users (Teachers, Students, Parents) link to schools via:
  - `RelationshipLink` (`LinkEntityType`)
  - Direct `SchoolAdmin` association for Admins
  - `TeacherSubject` / `ClassTeacher`
  - `ClassEnrollment`
- Automatic self-healing of `activeSchoolId` in `authMiddleware.ts` and `getMe` if a user has active school links.

---

## 2. Authentication Flow Directory Reference

### Frontend Web (`frontend/src/app/`)
- `(auth)/login/admin/` — Admin login portal
- `(auth)/login/teacher/` — Teacher login portal
- `(auth)/login/student/` — Student login portal
- `(auth)/login/parent/` — Parent login portal
- `(auth)/login/callback/` — Social OAuth (Google) hydration & onboarding redirection
- `(auth)/register/` — Multi-role registration forms
- `(auth)/verification/` — Email verification, OTP, and onboarding hand-off
- `(auth)/forgot-password/` & `(auth)/reset-password/` — Password recovery flow
- `(auth)/login/services/auth-store.ts` — Zustand authentication store

### Backend API (`backend/src/`)
- `middleware/authMiddleware.ts` — Token authentication, user role verification, school link hydration
- `modules/auth/auth.controller.ts` — Login, registration, token refresh, password resets
- `modules/auth/auth.service.ts` — User credential verification, password hashing (bcrypt), JWT generation
- `modules/link/` — Relationship linking between schools, teachers, students, and parents

### Mobile (`Mobile/`)
- `lib/auth/secure-store.ts` — Native credential storage
- `lib/api/hooks/useAuth.ts` — `useAuthUser()` (cached with `staleTime: Infinity`)
- `lib/api/client.ts` — Axios interceptor for mobile auth

---

## 3. Change History & Audit Log

### Friday, October 30, 2026
- **Admin Exam & Paper Preview Authorization Gate**:
  - *Context*: Previewing exams from `/dashboard/admin/exams/:id/papers/:paperId` triggered "School Connection Required".
  - *Root Cause*: `ExamPreviewPage.tsx` only queried `useTeacherProfile()`, returning null for `ADMIN` users and blocking preview.
  - *Fix*: Integrated `useAuthStore` into `ExamPreviewPage.tsx`, recognized `ADMIN` role with automatic school access, and bypassed `useTeacherProfile` loading.
- **Student & Parent Forgot Password Links**:
  - *Context*: Student and Parent login pages lacked direct access to password recovery.
  - *Fix*: Added themed "Forgot Password?" links in `StudentLoginForm.tsx` and `ParentLoginForm.tsx` routing to `/auth/forgot-password`.
- **Class Join & Automatic School Link Generation**:
  - *Context*: New students connecting via class join code or direct signup links were enrolled in the class without establishing the corresponding `SCHOOL_STUDENT` link.
  - *Fix*: In `auth.controller.ts` (`registerStudent`) and `class.service.ts` (`requestToJoinClassService`), automatically created both `STUDENT_CLASS` and `SCHOOL_STUDENT` relationship links, notifying administrators in real-time.
- **Onboarding Tour Redirection Gate**:
  - *Context*: New registrants with a `pendingRedirect` bypassed the onboarding introduction tour.
  - *Fix*: Preserved `pendingRedirect` across `/onboarding?type=...&redirect=...` in `VerificationCard.tsx` and `login/callback/page.tsx` so new users complete the tour before landing in their final destination.
- **Database Connection Single-Flight Auto-Recovery & Keep-Alive Decoupling**:
  - *Context*: Production (Render) intermittently flooded with `"Engine is not yet connected"` errors for ~15 minutes before recovering.
  - *Root Cause*: Racing `prisma.$disconnect()` and `$connect()` executions between request-level `withRetry` and the background keep-alive CRON ping left the Prisma query engine in a half-disconnected state. Furthermore, a 5s race timeout abandoned in-flight connects, causing continuous reconnect loops.
  - *Fixes*:
    1. Implemented **single-flight reconnect** in [backend/src/config/database.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/config/database.ts) (`reconnectPromise`) where concurrent callers await the same in-flight reconnect rather than triggering new ones.
    2. Made reconnect do `await prisma.$disconnect().catch(() => {})` then `await prisma.$connect()` with no short timeout.
    3. Filtered reconnects to genuine connection errors only (Prisma codes `P1001`, `P1002`, `P1008`, `P1017`, `Engine is not yet connected`, socket closures, timeouts).
    4. Added exponential backoff with randomized jitter before retry.
    5. Made CRON keep-alive ping in [backend/src/scripts/cron.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/scripts/cron.ts) **observe-only** (no reconnect calls; skips when a reconnect is running; exits process with code 1 after 3 consecutive failures for a clean container restart).
    6. Updated [backend/src/index.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/index.ts) to fail fast on startup connect failures (`process.exit(1)`) and cleanly disconnect on `SIGTERM` / `SIGINT`.
    7. Converted orphaned `new PrismaClient()` instances in `termlyEvaluation.service.ts`, `records.service.ts`, and `seed-subscriptions.ts` to use the shared singleton client.
    8. Wrapped `getPublicPlatformSettings`, `getPublicRoleFeatures`, and `googleAuthService` in `withRetry`.
- **Session Stabilization & Token Rotation Race Elimination**:
  - *Context*: Users randomly experienced session expirations and unexpected signouts while actively navigating the app.
  - *Root Causes*:
    1. `authMiddleware.ts` caught all non-JWT server/database errors and returned `401 "Invalid token"`, prompting clients to wipe user sessions upon any transient DB hiccup.
    2. Parallel requests hitting expired 1h access tokens raced `/auth/refresh`. The first request rotated the refresh token (`isValid = false`), causing subsequent requests to fail with `401 "Invalid or revoked refresh token"` and trigger immediate logout.
    3. Mobile client relied on text string-matching (`includes("invalid token")`) rather than structured codes, clearing tokens on non-terminal errors.
  - *Fixes*:
    1. In [authMiddleware.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/middleware/authMiddleware.ts), mapped JWT errors to `TOKEN_EXPIRED` and `TOKEN_INVALID`, session lookup failures to `NO_SESSION_ROW` or `USER_INACTIVE`, and all unexpected/database errors to `503 SERVICE_UNAVAILABLE` (never 401). Wrapped lookups in `withRetry`.
    2. In [auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts), introduced a 30s token rotation grace window (`rotatedAt`, `replacedByTokenId`). Benign replays within the grace window return fresh access tokens. Rotations are concurrency-safe via conditional transactions. Wrapped DB queries in `withRetry` and return `503 SERVICE_UNAVAILABLE` on DB failures.
    3. In Web [client.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/lib/api/client.ts) and Mobile [client.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/lib/api/client.ts), converted refresh logic to a shared `refreshPromise` single-flight function. Decoupled logout from string matching to strict terminal codes (`NO_REFRESH_TOKEN`, `REFRESH_INVALID`, `REFRESH_EXPIRED`, `REFRESH_REUSED`, `USER_INACTIVE`, `DEVICE_UNAUTHORIZED`, `NO_SESSION_ROW`). Retries network/5xx errors without clearing tokens.
    4. Added proactive token refresh on window focus (Web) and `AppState` active foreground (Mobile).

### Friday, November 6, 2026
- **Cross-Subdomain Refresh Cookie Alignment & Active Exam Session Keep-Alive**:
  - *Context*: Students taking assessments on `/Exams&Quizzes/exam/[examId]` (or across `www.qefashub.com` vs `api.qefashub.com`) experienced unexpected logouts when their 1-hour access token expired during an active exam.
  - *Root Causes*:
    1. `auth.controller.ts` set `sameSite: "strict"` on the `refreshToken` cookie during initial login, verifyCode, and 2FA login, whereas `/auth/refresh` set `sameSite: "lax"`. Under `sameSite: "strict"`, cross-subdomain XHR requests to `/auth/refresh` could omit the `refreshToken` cookie, resulting in `NO_REFRESH_TOKEN` and immediate logout.
    2. Students staying on the exam tab continuously without blurring/focusing the window never triggered the window `focus` refresh listener in `client.ts`.
  - *Fixes*:
    1. Standardized `refreshToken` cookie `sameSite` to `"lax"` across all login/verification endpoints in [auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts).
    2. Added `localStorage` fallback (`qefas_access_token`) in [auth-store.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/auth-store.ts) and [client.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/lib/api/client.ts) so the `Authorization: Bearer` header is always populated even if browser cookies are cleared or delayed.
    3. Added a proactive 10-minute session keep-alive `executeRefreshToken()` interval in [page.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/Exams&Quizzes/exam/%5BexamId%5D/page.tsx) while an exam attempt is `IN_PROGRESS`.
- **Session Expiry Redirect Preservation & Safe Storage Cleanup During Login**:
  - *Context*: If a student's session expired while taking an exam, logging back in routed them to `/dashboard/student` instead of returning to `/Exams&Quizzes/exam/[examId]`, and `localStorage.clear()` wiped their device fingerprint (`flexiti_device_id`) and locally backed-up answers/question position.
  - *Fixes*:
    1. Updated `handleSessionExpiry()` in [client.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/lib/api/client.ts) to capture `window.location.pathname + window.location.search`, persist it to `sessionStorage.setItem("pendingJoinRedirect", currentPath)`, and redirect to the appropriate role login portal with `?session=expired&redirect=...`.
    2. Replaced `localStorage.clear()` in `useLoginMutation` and `useLogin2FAMutation` ([use-auth-mutations.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/use-auth-mutations.ts)) with `clearStaleAuthStorage()`, preserving `flexiti_device_id`, `qefas_exam_*`, `qefas_paper_draft_*`, `qefas_device_location`, and `qefas_location_granted`, and added `redirectUrl` handling to `useLogin2FAMutation`.
- **Poor-Network / High-Latency Token Refresh Resilience (3G/Mobile Packet-Loss Hardening)**:
  - *Context*: On slow or unstable mobile networks (such as in Nigeria), a single `/auth/refresh` attempt could time out or drop its HTTP response after the server already rotated the refresh token, causing subsequent retries after >30s to fail with `REFRESH_REUSED` and log the user out, or causing 3-round-trip `401 -> refresh -> retry` waterfalls when an access token expired mid-session.
  - *Fixes*:
    1. Extended access token lifespan from `1h` to `6h` in [authService.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/services/authService.ts) so exams never experience mid-assessment token expiry.
    2. Increased default refresh token rotation grace window (`REFRESH_GRACE_SECONDS`) from `30s` to `300s` (5 minutes) with up to 3-hop `replacedByTokenId` successor resolution in [auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts), preventing dropped refresh responses on slow 3G connections from triggering `REFRESH_REUSED` logouts.
    3. Added automatic 3-attempt retry with exponential backoff (`1s`, `2s`), a 45s timeout, and offline reconnection waiting (`waitForOnlineConnection`) inside `executeRefreshToken()` in [client.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/lib/api/client.ts).
    4. Added pre-request local JWT `exp` inspection in `apiClient` request interceptor (proactively refreshing in the background when `<15m` remain, or refreshing prior to dispatch if already expired to eliminate a wasted `401` round-trip) plus a `window.addEventListener("online", ...)` listener.

### Sunday, November 8, 2026
- **Strict Device Verification Gate on Login**:
  - *Context*: When a user logged in from an unrecognized device, device verification was being skipped because `auth.controller.ts` lacked a check against the user's total count of established sessions, or fell through when sessions weren't explicitly matched.
  - *Fix*:
    1. In [backend/src/modules/auth/auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts) (`login`), queried `prisma.refreshToken.count({ where: { userId: user.id, isValid: true } })`.
    2. If the user has prior recorded sessions (`userSessionsCount > 0`), the request is strictly required to match an active session with identical `deviceModel` and `osVersion`, possess a valid 365-day `deviceVerified` cookie, or carry a verified `preAuthToken`.
    3. If not matched, the login responds with `403 requiresVerification: true` and a short-lived `preAuthToken`, redirecting to `/verification?reason=device` to enter an OTP code.
- **Onboarding Route Guard Precision**:
  - *Context*: Existing users logging in were briefly redirected to `/onboarding` before reaching their dashboard because `hasCompletedOnboarding` defaulted to `false` in `auth-store.ts`.
  - *Fix*: Updated `setAuth` in [frontend/src/app/(auth)/login/services/auth-store.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/auth-store.ts) to set `hasCompletedOnboarding: true` by default upon successful login, ensuring only explicit registration flows flag `hasCompletedOnboarding: false`.

### Friday, November 13, 2026
- **Strict `SCHOOL_TEACHER` Link Validation in Auth Self-Heal & Admin Teacher Endpoints**:
  - *Context*: Claimed teachers with a stale `activeSchoolId`/`primarySchoolId` (from a `PENDING`/`REJECTED`/`REVOKED` link or a private `TEACHER_STUDENT` link's `schoolId`) appeared in a school's teacher list on `/dashboard/admin/teachers`, and `GET /admin/teachers/:id` lacked school-link authorization so any school admin could inspect unlinked teachers' full profiles.
  - *Fixes*:
    1. Updated [backend/src/middleware/authMiddleware.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/middleware/authMiddleware.ts) to validate claimed teachers' school context strictly against `RelationshipLink` rows with `linkType: "SCHOOL_TEACHER"` and `status: "ACTIVE"`, self-healing `activeSchoolId` to a valid linked school or clearing stale pointers to `null`.
    2. Updated [backend/src/modules/school/services/school-member-filters.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/school/services/school-member-filters.service.ts) (`getActiveSchoolTeacherFilter`) so claimed teachers are only included if they have an `ACTIVE` `SCHOOL_TEACHER` link (while unclaimed pre-registered placeholders created by the school remain visible), and self-healed stale claimed-teacher school pointers pointing to that school.
    3. Decomposed `getTeacherById` into [backend/src/modules/admin/services/teacher-profile.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/admin/services/teacher-profile.service.ts) and [backend/src/modules/admin/controllers/teacher-profile.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/admin/controllers/teacher-profile.controller.ts), added `verifyAdminHasAccessToTeacher` across `getTeacherById`, `updateTeacher`, `getTeacherTimetable`, `createTimetablePeriod`, `getTeacherAttendance`, and `markTeacherAttendance` (`403` when unlinked), and scoped `teacherSubjects`/`classTeachers` to the admin's authorized schools.
- **Complete All-Role Sign-Out & Landing-Page Redirect Cleanup**:
  - *Root Causes*:
    1. Backend `logout` (`backend/src/modules/auth/auth.controller.ts`) only cleared `refreshToken` when present, never cleared `httpOnly` `token` or `platform_token` cookies, omitted matching cookie attributes (`httpOnly`, `secure`, `sameSite`, `path: "/"`), lacked `withRetry`, and left `authMiddleware` `sessionCache` populated for up to 30s. `platformLogout` also omitted matching `path`/`httpOnly`/`secure`/`sameSite` attributes.
    2. Frontend `useAuthStore.clearAuth()` (`frontend/src/app/(auth)/login/services/auth-store.ts`) omitted `userType: null`, lacked `partialize` (persisting `isLoggingOut: true` into `localStorage["auth-storage"]`), and left `"auth-storage"`, `"token"`, `"dashboard-context"`, `"parent-storage"`, `"session-storage"`, `"user-storage"`, `"platform-staff-storage"`, and `sessionStorage["pendingJoinRedirect"]` intact — allowing `/` (`LandingContent`) and `initialize()` to retain stale dashboard/role context or redirect back after sign-out.
    3. Internal Console `ConsoleTopBar.tsx` called `clearStaff()` and routed to nonexistent `/console/login` (404), `ConsoleSidebar.tsx`/`ConsoleMobileDrawer.tsx` skipped `/platform/auth/logout`, Parent `MonthlySidebar.tsx` and `my-children/Header.tsx` had unwired `Log Out` buttons, `DeviceSessions.tsx` redirected on current-device revocation without calling `clearAuth()` or `queryClient.clear()`, `useProtectedRoute.ts` raced `?redirect=` onto `/login` during logout, and signup/unauthorized sign-out links skipped backend cookie revocation.
  - *Fixes*:
    1. Decomposed backend `logout` ([logout.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/controllers/logout.controller.ts), [logout.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/services/logout.service.ts)) and `platformLogout` ([platform/auth/controllers/logout.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/platform/auth/controllers/logout.controller.ts)), exported `invalidateSessionCache` from [authMiddleware.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/middleware/authMiddleware.ts), wrapped refresh token deletion in `withRetry`, unconditionally cleared `token`, `refreshToken` (`lax` & `strict`), and `platform_token` with matching attributes via `clearAuthCookies`, and applied `clearAuthCookies` + `invalidateSessionCache` to `revokeUserSession` and `deactivateAccount`.
    2. Updated `useAuthStore` ([auth-store.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/auth-store.ts)) and `usePlatformStaffStore` ([usePlatformStaffStore.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/store/usePlatformStaffStore.ts)) with `partialize`, full cookie + `localStorage`/`sessionStorage` + auxiliary store cleanup in `clearAuth()` / `clearStaff()`, unauthenticated cookie hygiene in `initialize()`, `LandingContent` `isHydrated` guard in [page.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/page.tsx), and clean `router.replace("/login")` in `useActualLogoutMutation` + `useProtectedRoute.ts`.
    3. Wired all internal console (`ConsoleTopBar`, `ConsoleSidebar`, `ConsoleMobileDrawer` via `usePlatformLogoutMutation`), parent sub-pages (`MonthlySidebar`, `my-children/Header`), current-device `DeviceSessions`, and signup/unauthorized sign-out actions.
- **Google/Facebook OAuth Session & Cross-Origin Refresh Stabilization**:
  - *Root Causes*:
    1. `useAuthStore.initialize()` in `auth-store.ts` removed `Cookies.get("token")` whenever `!state.accessToken || !state.user`; on `/login/callback`, `<AppInitializer>` ran its effect before `GoogleAuthCallback` read the OAuth cookie, wiping the newly issued `"token"` cookie before hydration or `/auth/me` could succeed.
    2. Next.js OAuth callbacks ([google/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/google/callback/route.ts) and [facebook/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/facebook/callback/route.ts)) called the backend server-to-server via Axios, so `Set-Cookie: refreshToken` on the Next.js origin wasn't shared with the cross-origin API domain, causing subsequent `/auth/refresh` requests to fail with `401 NO_REFRESH_TOKEN` and redirect to `?session=expired`. Additionally `google-auth.controller.ts` still used `sameSite: "strict"` and did not invalidate stale `sessionCache` entries.
  - *Fixes*:
    1. Removed `Cookies.remove("token")` from the unauthenticated `else` branch of `initialize()` in [auth-store.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/auth-store.ts), persisted `oauth_refresh_token` -> `localStorage["qefas_refresh_token"]` in `setAuth()`, and cleared `qefas_refresh_token` + `oauth_refresh_token` in `clearAuth()`.
    2. Updated [google-auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/controllers/google-auth.controller.ts) to call `invalidateSessionCache(user.id)` and set `sameSite: "lax"` on `refreshToken`.
    3. Updated [google/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/google/callback/route.ts) and [facebook/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/facebook/callback/route.ts) to use `sameSite: "lax"` and emit a short-lived (300s) `oauth_refresh_token` handoff cookie (plus forwarding `user-agent` / `x-forwarded-for` in Facebook callback).
    4. Updated [callback/page.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/callback/page.tsx), [client.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/lib/api/client.ts), and [use-auth-mutations.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/use-auth-mutations.ts) so `/login/callback` prioritizes the fresh `token` cookie, passes `Authorization: Bearer` directly to `/auth/me`, persists `qefas_access_token` / `qefas_refresh_token`, and `executeRefreshToken()` submits `{ refreshToken }` in the POST body to `/auth/refresh` (with rotated `refreshToken` persistence).

### Thursday, December 3, 2026
- **Exam Day Mode (Time-Boxed Student Verification Bypass & Full Audit Trail)**:
  - *Context*: Added an **Exam Day** feature on the **Student Device Verification** admin page (`/dashboard/admin/device-verifications` on Web and `admin-device-verifications` on Mobile) so school admins can pre-authorize a scheduled date + exam time window for chosen class(es) and either all enrolled students or specific picked students. Covered students only need their email + password during that period (Email OTP, unrecognized-device verification, and 2FA are bypassed automatically), see an **"Exam Day Active"** indicator on the authentication transition screen, and every session + student sign-in is persisted for auditing.
  - *Database Schema (`backend/prisma/schema.prisma` — awaiting user-run Prisma migration/generate)*:
    1. Added `enum ExamDayStatus` (`SCHEDULED`, `ACTIVE`, `ENDED`, `CANCELLED`) and `enum ExamDayTargetScope` (`ALL_CLASS_STUDENTS`, `SELECTED_STUDENTS`).
    2. Added `model ExamDaySession` (`exam_day_sessions`), `model ExamDayClass` (`exam_day_classes`), `model ExamDayStudent` (`exam_day_students`), and `model ExamDayAccessLog` (`exam_day_access_logs`), plus inverse relations on `School`, `Class`, and `Student`.
  - *Backend API & Auth Integration*:
    1. Added [exam-day.schemas.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/device-verification/schemas/exam-day.schemas.ts), [exam-day.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/device-verification/services/exam-day.service.ts), and [exam-day.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/device-verification/controllers/exam-day.controller.ts), mounted under `/api/v1/device-verification/admin/exam-days/*` in [device-verification.routes.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/device-verification/device-verification.routes.ts) (`GET /options`, `GET /`, `POST /`, `GET /:examDayId`, `PATCH /:examDayId/toggle`, `POST /:examDayId/end`). Enforces `resolveAuthorizedAdminSchool` RBAC, Zod v4 validation (including `confirmedWarning: true` and 16-hour window cap), `withRetry` DB wrappers, and live Socket.IO broadcasts (`exam-day:updated`, `exam-day:student-login`) to `school-admins:<schoolId>`.
    2. Updated [auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts) (`login`) and [auth.device.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.device.ts) (`processNewDeviceLogin`) to call `findActiveExamDayForStudent(user.id)` for students; when active, bypasses 2FA & unrecognized device checks (password still required), passes `skipPersistentCookie: true` so shared lab devices never receive a 365-day `deviceVerified` cookie, tags temporary lab refresh tokens with `(Exam Day)` / `(School Verified)` so they never permanently whitelist that device after the window ends or is turned off early, records an `ExamDayAccessLog` entry + sends a student security alert via `recordExamDayAccess(...)`, and returns `examDay` metadata in `response.data`.
  - *Frontend Web & Mobile*:
    1. Added **Exam Day** tab + live active banner + setup & audit-log modals on Web ([admin/device-verifications/page.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/admin/device-verifications/page.tsx), [ExamDayTab.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/admin/device-verifications/components/ExamDayTab.tsx), [CreateExamDayModal.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/admin/device-verifications/components/CreateExamDayModal.tsx), [ExamDayDetailModal.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/admin/device-verifications/components/ExamDayDetailModal.tsx)) and Mobile ([admin-device-verifications.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/app/admin-device-verifications.tsx), [ExamDaySection.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/admin-device-verification/ExamDaySection.tsx), [CreateExamDayModal.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/admin-device-verification/CreateExamDayModal.tsx), [ExamDayLogsModal.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/admin-device-verification/ExamDayLogsModal.tsx)).
    2. Added **"Exam Day Active"** badge, exam title/time window card, and `"Exam Day active — verification bypassed..."` step directly on the login authentication transition screen on Web ([DashboardTransitionScreen.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/components/DashboardTransitionScreen.tsx), [auth-store.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/auth-store.ts), [use-auth-mutations.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/use-auth-mutations.ts), [(auth)/layout.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/layout.tsx)) and Mobile ([session.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/lib/auth/session.ts), [login.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/app/(auth)/login.tsx), [signing-in.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/app/(auth)/signing-in.tsx)).
    3. Added authenticated student endpoint `GET /api/v1/device-verification/student/exam-day-status` and mounted a live **"Exam Day Bypass"** pill badge (with click/tap exam-window details popover/modal) at the top of the Student Navbar on both Web ([ExamDayNavBadge.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/student/components/ExamDayNavBadge.tsx), [TopNavBar.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/student/components/TopNavBar.tsx)) and Mobile ([ExamDayNavBadge.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/student-dashboard/ExamDayNavBadge.tsx), [TopNavBar.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/student-dashboard/TopNavBar.tsx)).
- **School-Assisted Student Device Verification (Opt-In Student Setting, Live School Confirmation & Admin Verification Dashboard)**:
  - *Context*: Students taking quizzes/exams in school labs often cannot access personal phones for Email OTP or Authenticator App 2FA. Added an explicit opt-in workflow allowing school administrators (`SCHOOL_OWNER`, `PRINCIPAL`, `REGISTRAR`, `SUPPORT`; excluding `ACCOUNTANT`) to confirm device verification requests for students linked to their school, while still enforcing password verification first and scoping lab device trust to the end of the current day.
  - *Database Schema (`backend/prisma/schema.prisma` — awaiting user-run Prisma migration/generate)*:
    1. Added `allowSchoolDeviceVerification Boolean @default(false)` and `allowSchoolDeviceVerificationUpdatedAt DateTime?` to `model Student`, plus `deviceVerificationRequests SchoolDeviceVerificationRequest[]` on `Student` and `School`.
    2. Added `enum DeviceVerificationRequestStatus` (`PENDING`, `APPROVED`, `DENIED`, `EXPIRED`, `CANCELLED`) and `model SchoolDeviceVerificationRequest` (`@@map("school_device_verification_requests")`) tracking student, school, short reference code (`DV-XXXX`), device fingerprint/model/OS/IP, `requestDate` (`YYYY-MM-DD`), 15-minute `expiresAt`, reviewer audit fields (`reviewedByAdminId`, `reviewedByName`, `reviewedAt`, `denialReason`), `approvedUntil` (end-of-day), `consumedAt` (single-use atomic claim), and `batchId`.
  - *Backend API & Live Socket.IO*:
    1. New modular backend feature under `backend/src/modules/device-verification/` (`schemas/device-verification.schemas.ts`, `services/student-preference.service.ts`, `services/school-verification.service.ts`, `services/admin-verification.service.ts`, `controllers/*.controller.ts`, `device-verification.routes.ts`) mounted at `/api/v1/device-verification` in [backend/src/routes/index.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/routes/index.ts). All DB operations wrapped in `withRetry` and validated with Zod v4.
    2. Endpoints: `PATCH /device-verification/student/preference` (opt-in/out; turning OFF cancels pending requests and emits live cancellation), `POST /device-verification/school/request`, `GET /device-verification/school/status/:requestId`, `POST /device-verification/school/complete` (atomic `consumedAt: null` single-use claim issuing JWT + refresh token + end-of-day trusted device cookie + student security notification), `POST /device-verification/school/cancel/:requestId`, and admin endpoints (`GET /admin/requests`, `POST /admin/requests/:requestId/approve`, `POST /admin/requests/:requestId/deny`, `POST /admin/requests/batch-approve` requiring `confirmedWarning: true`, `POST /admin/requests/approve-by-date` requiring `confirmedWarning: true` with optional `includeExpiredSameDay`).
    3. Updated [backend/src/modules/auth/auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts) (`login`) to honor active same-day school approvals (`hasActiveSameDaySchoolApproval`) on subsequent lab logins that day and return `allowSchoolDeviceVerification` + `schoolName` on both `200 require2FA` and `403 requiresVerification` student responses. Updated [backend/src/modules/auth/services/get-me.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/services/get-me.service.ts) to expose `allowSchoolDeviceVerification` for students.
    4. Updated [backend/src/socket/index.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/socket/index.ts) with authenticated `join:device-verification` (verified via `preAuthToken` & `request.studentId`) and `join:school-admins` (verified via Admin JWT & `resolveAuthorizedAdminSchool`) rooms for instant push notifications.
  - *Frontend Web & Mobile*:
    1. Student Settings → Security: Added `SchoolDeviceAccessCard` with confirmation dialog on Web ([SchoolDeviceAccessCard.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/dashboard/student/settings/components/SchoolDeviceAccessCard.tsx)) and Mobile ([SchoolDeviceAccessCard.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/student-settings/SchoolDeviceAccessCard.tsx)).
    2. Student Verification & 2FA Flows: Added **School Verification** option with `DV-XXXX` code, countdown, live Socket.IO + fallback poll on Web ([DeviceVerificationCard.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/verification/components/DeviceVerificationCard.tsx), [SchoolVerificationPanel.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/verification/components/SchoolVerificationPanel.tsx), [TwoFactorForm.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/components/TwoFactorForm.tsx)) and network-guarded live polling on Mobile ([verification.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/app/(auth)/verification.tsx), [two-factor.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/app/(auth)/two-factor.tsx), [SchoolVerificationWaitView.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/components/auth/SchoolVerificationWaitView.tsx)).
    3. Admin Verification Dashboard: Added sidebar item **Student Device Verification** (`/dashboard/admin/device-verifications`) on Web with Active Requests, History (Approved/Denied/Expired/Cancelled), Date filter, single Accept/Deny, Batch Accept (with mandatory warning modal + acknowledgement), and Approve Requests for Selected Date; added matching Mobile Quick Action screen ([admin-device-verifications.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/Mobile/app/admin-device-verifications.tsx)).
  - *Verification*: Targeted TypeScript verification across all 17 Frontend files (`0 errors`), all 11 Mobile files (`0 errors`), and all 12 Backend files (`0` non-Prisma errors; Prisma client types pending user-executed `prisma migrate dev` / `prisma generate`).
- **Social OAuth Direct Provider Token Verification (Fixing `"Social sign-in could not be verified. Please try again."`)**:
  - *Context*: Web Google/Facebook sign-in failed with `401 "Social sign-in could not be verified. Please try again."` (e.g., for `qefas.lm@gmail.com`) whenever `INTERNAL_AUTH_SECRET` was not set on both Next.js and Express environments.
  - *Root Cause*: Next.js OAuth callbacks ([google/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/google/callback/route.ts) and [facebook/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/facebook/callback/route.ts)) already possessed the signed Google `idToken` and Facebook `accessToken` but posted bare identity fields relying solely on `x-internal-auth === INTERNAL_AUTH_SECRET`, which was unset in `.env`.
  - *Fixes*:
    1. Updated [google/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/google/callback/route.ts) to include `googleIdToken: idToken` in `POST /api/auth/google`, allowing `verifyGoogleIdTokenMiddleware` to verify the Google-signed ID token directly against `GOOGLE_CLIENT_ID` / `AUTH_GOOGLE_ID` without requiring `INTERNAL_AUTH_SECRET`.
    2. Updated [facebook/callback/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/facebook/callback/route.ts) and [facebook/complete/route.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/api/auth/facebook/complete/route.ts) to pass `facebookAccessToken` to `POST /api/auth/facebook` (verified directly against Facebook's Graph API), and updated [social-token.middleware.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/social-token.middleware.ts) to preserve user-supplied email during no-email Facebook completion.
- **Set Password Support for Google/Social-Registered Accounts Across All User Settings Pages + Controller Decomposition (`getMe`, `changePassword`)**:
  - *Context*: Google-registered users (`password: null`) could not set a password on Settings pages: backend `changePassword` returned `400 "You are using Google Login. You cannot change your password here."`, `changePasswordSchema` unconditionally required `currentPassword`, and `ChangePasswordModal.tsx` always forced Step 1 (*Verify Current Password*) and omitted `confirmPassword` in its payload.
  - *Fixes*:
    1. Decomposed `getMe` and `changePassword` out of [auth.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/auth.controller.ts) (`4,370 -> 4,094` lines) into [get-me.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/controllers/get-me.controller.ts), [get-me.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/services/get-me.service.ts), [password-change.controller.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/controllers/password-change.controller.ts), [password-change.service.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/services/password-change.service.ts), and Zod schema [password-change.schemas.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/backend/src/modules/auth/schemas/password-change.schemas.ts) (all Prisma operations wrapped in `withRetry`).
    2. `/auth/me` (all 4 roles) and `google-auth.controller.ts` now return `hasPassword: Boolean(user.password)` and `authProvider`.
    3. `POST /auth/password/change` now allows OAuth accounts without a password (`!user.password`) to set an initial password without `currentPassword` (keeping `googleId`/`facebookId` intact so both social and email+password login work), while still requiring and verifying `currentPassword` for accounts that already have a password.
    4. Added [usePasswordStatus.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/lib/api/hooks/usePasswordStatus.ts), upgraded [ChangePasswordModal.tsx](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/components/auth/ChangePasswordModal.tsx) (skipping Step 1 for social-only accounts, adding live strength rules checklist, sending `confirmPassword`), and updated Admin, Teacher, Student, and Parent Settings pages to show **Set Password** (with a `"Not Set"` badge) vs **Change Password**.
  - *Verification*: Backend `tsc` + `tsc-alias` (`exit 0`), frontend TypeScript diagnostics across all 10 modified files (`0 errors`), Zod schema + Express route middleware smoke tests passed.

### Thursday, November 26, 2026
- **Preserve Theme & Sidebar Toggle Preferences Across Login Storage Cleanup**:
  - *Context*: Users toggling dark/light theme before logging in had their preference reset after signing in and routing to their dashboard.
  - *Root Cause*: `clearStaleAuthStorage()` in [use-auth-mutations.ts](file:///c:/Users/HP/Documents/GitHub/Qefas%20Project/schoolHub/frontend/src/app/(auth)/login/services/use-auth-mutations.ts) only preserved `localStorage` key `"theme"`, while `ThemeClientProvider` persists the user's selected theme under `storageKey="qefas-theme"`. As a result, `useLoginMutation` and `useLogin2FAMutation` deleted `qefas-theme` on sign-in.
  - *Fix*: Added `"qefas-theme"` and `"qefas-sidebar-collapsed"` to `shouldPreserve` in `clearStaleAuthStorage()`.
  - *Verification*: Verified with frontend TypeScript check (`tsc -p frontend/tsconfig.json --noEmit`, exit `0`).





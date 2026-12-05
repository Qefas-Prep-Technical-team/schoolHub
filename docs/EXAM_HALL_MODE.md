# Exam Hall Mode: Supervised Exam Entry, Device Lock & Exam-First Routing

> **Status:** Proposed design, not yet built.
> **Branch for implementation:** to be created from `staging` per phase (see [Rollout](#13-rollout-plan)).
> **Related specs:** [`ASSESSMENT_SYSTEM.md`](ASSESSMENT_SYSTEM.md), [`../ASSESSMENT_DATA_MODEL.md`](../ASSESSMENT_DATA_MODEL.md), [`LOGIN_FLOW.md`](LOGIN_FLOW.md), [`../AUTH_STATE.md`](../AUTH_STATE.md), [`MULTITENANCY_ARCHITECTURE.md`](MULTITENANCY_ARCHITECTURE.md).

---

## 1. Summary

Exam Hall Mode turns an exam into a **supervised exam**. A student can only start it by:

1. Confirming their **student code**, then
2. Entering the **exam access code** (a 6-digit code shown by the admin/invigilator, valid for 10 minutes).

After that, the student takes the exam **exactly as today** (same question screen, same single- or multi-paper behaviour, same autosave and submit), but:

- the exam runs **outside the dashboard** on its own protected route (`/exam/...`);
- the attempt is **locked to the device** it started on;
- if the student is logged out, they **resume on the same device without a new code**;
- opening the exam on **another device is blocked** (or auto-submits, if the exam is set to strict) and the invigilator is alerted;
- while the exam is in progress, **every page on the site sends that device back to the exam**, and the student's normal account is **limited to exam endpoints** on any device.

Students are told on every entry screen: **"Ask your admin or invigilator for the exam's one-time code."**

---

## 2. Goals and non-goals

**Goals**

- One simple, consistent entry flow for single-paper and multi-paper exams.
- No dashboard access (and no way around the flow) while a supervised exam is running.
- Same-device resume after logout, without asking for the code again.
- Invigilators run the exam from one screen with nothing to generate by hand.
- Cheap on the database at exam start (the platform has a history of `P2024` pool timeouts at peak).

**Non-goals (for now)**

- Proctoring (webcam, screen recording, browser lockdown). A browser cannot prevent a student opening another app or tab; this design controls *where the exam can be taken*, not what else is on the screen.
- Offline exams with no network at all. Answers survive short network drops (Section 10), not a full offline session.
- The Mobile app (planned for Phase 4).

---

## 3. Terms

| Term | Meaning |
|---|---|
| **Supervised exam** | An exam with `requiresAccessCode = true`. Only these use Hall Mode. |
| **Student code** | The existing unique `Student.studentCode`. |
| **Exam access code** ("one-time code") | A 6-digit code for one exam, shown on the Hall Screen. Changes every 10 minutes. Each student needs it **once**, to start. It is never needed again for that attempt. |
| **Hall Screen** | Admin/invigilator page showing the current access code, a countdown and the live roster. |
| **Device token** | A random secret the server gives the device that started the attempt. Only its SHA-256 hash is stored. |
| **Exam session** | A short-lived, exam-only login (JWT) for one attempt. It cannot open the dashboard or any other API. |
| **Exam lock** | The state where a device (and the student's account) is held on the exam until it ends. |

---

## 4. Current behaviour (what exists today)

| Area | Today | File |
|---|---|---|
| Exam detail page | "Start Exam" calls `POST /exams/:id/start`, then goes to the taker. "Continue Exam" goes straight to the taker. | `frontend/src/app/dashboard/student/exams&quizzes/[examId]/page.tsx` (`handleStartExam`, ~line 100) |
| Exam taker | One page handles single- and multi-paper exams: question navigation, local backup, autosave, sequential paper submit, final submit. Already outside `/dashboard`. | `frontend/src/app/Exams&Quizzes/exam/[examId]/page.tsx` |
| Legacy take route | Redirects back to the detail page. | `frontend/src/app/dashboard/student/exams&quizzes/[examId]/take/page.tsx` |
| Device id | Generated in the browser, kept in `localStorage`, sent on start. | `frontend/src/lib/utils/device.ts`, `useExamAttempts.ts` |
| Start / resume | `startExamAttemptService`: creates the attempt; resumes an `IN_PROGRESS` one. **If the `deviceId` differs it silently overwrites it.** **If the previous attempt was `SUBMITTED`/`SCORED` it deletes it and starts again (retake).** | `backend/src/modules/exam/exam-attempt.service.ts` (~lines 142–190) |
| Timing | `ExamAttempt.expiresAt` set at start; server-side expiry and auto-submit sweep (throttled). | `exam-attempt.service.ts`, `scripts/cron.ts` |
| Homepage redirect | Logged-in users are redirected to their dashboard **in the browser** after the page loads. | `frontend/src/app/page.tsx` (`resolveUserDashboard`) |
| Edge middleware | Runs before every page (except `api`, `_next`, favicon), handles subdomains and `/dashboard` login gating. Can read cookies. | `frontend/src/middleware.ts` |
| Exam API routes | All under `/exams`, all behind the normal `authenticateToken`. | `backend/src/modules/exam/exam.route.ts`, `backend/src/routes/index.ts` |

Hall Mode keeps the taker UI and the submit pipeline, and changes **how a student gets in** and **what else they can reach while in**.

---

## 5. User flows

### 5.1 Student starting from the dashboard (main path)

URL example: `/dashboard/student/exams&quizzes/{examId}`

1. Student opens the exam detail page. For a supervised exam the page shows:
   > 🔒 **Supervised exam.** You'll need your student code and the exam's one-time code. **Ask your admin or invigilator for the code.**
2. Student taps **Start Exam** (or **Continue Exam**). Instead of calling `POST /exams/:id/start`, the app navigates to **`/exam/{examId}`** (outside the dashboard).
3. **Confirm identity:** "Enter your student code." Because the student is logged in, the code must match the logged-in student; a mismatch shows "This code doesn't match your account."
4. **Confirmation card:** student's name and photo, exam title, papers, duration, "Live now".
5. **Enter access code:** 6 boxes, plus the reminder *"Ask your admin or invigilator for the exam's one-time code."*
6. Server checks everything (Section 7.3), creates or resumes the attempt, locks it to the device, sets the exam cookies.
7. App goes to **`/exam/{examId}/live`**, which renders the **same exam taker** as today. Single- and multi-paper exams behave exactly as they do now.
8. On submit (or time up), the lock is released and the student is taken to the result page (or the "results not yet released" page) as today.

### 5.2 Student on a device that is not logged in (school lab, shared tablet)

1. Student opens the site. The homepage shows a prominent **"Taking an exam? Enter here"** button → **`/exam`**.
2. "Enter your student code." → the server returns the student's first name and today's **live supervised exams** for them (Section 7.1).
3. Student picks the exam → same steps 4–8 as above.

No password is needed: student code + a valid access code from the room is the credential, and the resulting exam session can only take that one exam.

### 5.3 Logged out or browser closed mid-exam (same device)

- The device still has its device token cookie. Opening **any** page on the site (Section 9) sends it to `/exam/{examId}/live`, which calls `GET /exam-hall/session`.
- If the exam session is gone but the device token matches the attempt, the server issues a fresh exam session **without asking for the access code**. The student is back on their last question; the timer has kept running on the server.

### 5.4 Opening the exam on a different device

- Student enters student code + a valid access code on device B while the attempt is in progress on device A.
- The server sees the device token does not match. Behaviour depends on the exam's **device-change policy**:
  - **`BLOCK` (default):** device B shows *"Your exam is running on another device. Ask your invigilator."* Device A carries on normally. A **device-change request** appears on the Hall Screen. If the invigilator **approves**, device B becomes the exam device and device A is locked out on its next request. If they **submit**, the attempt is submitted.
  - **`AUTO_SUBMIT` (strict, opt-in):** the attempt is submitted immediately with the answers saved so far; both devices show the "Submitted" screen; the Hall Screen records a "submitted: device switch" event.
- **Why `BLOCK` is the default:** with instant auto-submit, anyone who knows a classmate's student code during the 10-minute code window could deliberately submit that classmate's exam from their own phone. Blocking prevents that, and accidents (dead battery, crashed laptop) can still be fixed in the room.

### 5.5 Logged-in student browsing the site while their exam is live but not started

- The homepage and dashboard show a full-screen prompt instead of the dashboard: *"JSS2 Mathematics is live. **Enter exam**"* with a small **Not now** link.
- No forced redirect until they have actually started (there is nothing to lock yet).

### 5.6 Invigilator / admin

1. When creating or editing an exam: **Settings → Supervised exam (requires one-time code)** toggle, and **If a student switches device:** `Block and alert me` (default) / `Submit automatically`.
2. On the exam day: **Exams → (exam) → Open Hall Screen** (`/dashboard/admin/exams/{examId}/hall`), with a fullscreen/projector mode.
3. The Hall Screen shows:
   - the **current 6-digit code** in large type, a **countdown** to the next code, and the exam's live window;
   - a **live roster**: Not started / In progress (started at, device, last activity) / Submitted / Alerts;
   - **alerts** with actions: device-change requests (**Allow move** / **Submit now**), repeated wrong codes;
   - per-student actions: **Submit now**, **Extend time** (optional, Phase 2).
4. Nothing needs generating: the code rotates by itself.

---

## 6. Access code design

- **Rotating, not stored:** `code = HOTP(exam.accessCodeSecret, floor(now / 600s))` truncated to 6 digits. No database write per rotation; any backend instance computes the same code.
- `accessCodeSecret` is 32 random bytes, created the first time an exam is made supervised, regenerated on demand ("Reset codes" on the Hall Screen, e.g. if a code was photographed and shared).
- **Validity:** the current window's code, plus the **previous** window's code for **60 seconds** after a rotation, so a student mid-typing is not rejected.
- **Only accepted inside the exam's live window** (`startDate` ≤ now ≤ `endDate`, status `PUBLISHED`/`ONGOING`).
- **"One-time" means one use per student:** many students use the same room code during its 10 minutes, but each student needs it only to *start*. Resuming on the same device never asks for it.
- **Brute force protection:** 1,000,000 combinations, 10-minute lifetime, plus rate limits: **5 wrong codes per student per exam → 5-minute lock**, and an IP-level limit. Wrong attempts appear on the Hall Screen.

---

## 7. Backend design

New module: `backend/src/modules/exam-hall/` (routes, controller, service). Mounted at `/exam-hall` **without** the global `authenticateToken` (it has its own auth per endpoint).

### 7.1 Student endpoints

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /exam-hall/identify` | none (rate-limited) or normal login | Body `{ studentCode }`. Returns `{ firstName, photoUrl, liveExams: [{ id, title, category, papers: [{ title, durationMinutes, questionCount }], durationMinutes, endsAt }] }` **only for supervised exams live right now for that student**. If a normal login is present, the code must belong to that student. Returns the same generic "No live exam found for this code" for unknown codes and for students with nothing live, so codes cannot be enumerated. |
| `POST /exam-hall/:examId/enter` | none (rate-limited) or normal login | Body `{ studentCode, accessCode, deviceId }`. Runs the checks in 7.3, starts/resumes the attempt, sets cookies (7.4). Returns the **same attempt shape as `POST /exams/:id/start`**, so the taker needs no changes. |
| `GET /exam-hall/session` | device token cookie | Resume check. If the device token matches an `IN_PROGRESS` supervised attempt, (re)issues the exam session and returns `{ examId, attemptId, expiresAt }`. Otherwise 404 and clears stale cookies. |
| `POST /exam-hall/:examId/device-change` | none (rate-limited) | Called by a blocked device. Records/refreshes a `PENDING` device-change request. Device B then polls `GET /exam-hall/:examId/device-change/:requestId`. |
| `GET /exam-hall/exams/:examId` | exam session | Exam with papers and questions for the taker (same data as `GET /exams/:id` for students). |
| `GET /exam-hall/exams/:examId/attempt` | exam session | Same as `GET /exams/:id/attempt`. |
| `POST /exam-hall/exams/:examId/answers` | exam session | Same as `POST /exams/:id/answers` (reuses `saveExamAnswerService`). |
| `POST /exam-hall/exams/:examId/papers/:paperId/submit` | exam session | Same as the existing paper submit. |
| `POST /exam-hall/exams/:examId/submit` | exam session | Same as the existing final submit, then clears the exam cookies. |

The `/exam-hall/exams/...` endpoints are thin wrappers that call the **existing services**, so scoring, grading, autosave and results logic are unchanged.

### 7.2 Admin endpoints

All require normal login + `validateAdminSchoolAccess` (or the exam's teacher, if teachers may invigilate; see open decisions).

| Method & path | Purpose |
|---|---|
| `PATCH /exams/:id` (existing) | Accepts `requiresAccessCode` and `deviceChangePolicy`. Creates `accessCodeSecret` when turned on. |
| `GET /exam-hall/admin/:examId/code` | `{ code, windowEndsAt, previousCodeValidUntil }`. Polled by the Hall Screen every ~5 s (cheap: no DB write; exam row cached briefly). |
| `POST /exam-hall/admin/:examId/code/reset` | Regenerates `accessCodeSecret` (old codes stop working immediately). |
| `GET /exam-hall/admin/:examId/roster` | Roster with status, startedAt, lastActivityAt, device label, pending alerts. Polled every ~10 s. One query for attempts + one for eligible students. |
| `POST /exam-hall/admin/:examId/device-requests/:requestId/approve` | Re-binds the attempt to the requesting device (new token hash), revokes the old device. |
| `POST /exam-hall/admin/:examId/device-requests/:requestId/reject` | Marks the request rejected; device B shows "Request declined". |
| `POST /exam-hall/admin/:examId/attempts/:attemptId/submit` | Force-submit with saved answers (reuses the submit service). |
| `POST /exam-hall/admin/:examId/attempts/:attemptId/extend` | *(Phase 2, optional)* Adds minutes to `expiresAt`. |

### 7.3 Checks on `POST /exam-hall/:examId/enter`

In order, failing fast, with **at most 2–3 queries** on the happy path:

1. Rate limit (per IP, per student code) not exceeded.
2. Load student by `studentCode` (indexed, unique) **and** exam by id, in parallel.
3. If a normal login is present: it is a `STUDENT` and its id equals the student found.
4. Exam is supervised, `PUBLISHED`/`ONGOING`, inside its live window.
5. Student is eligible: same school, class/department scope (reuse the existing department guard logic used by the detail page).
6. `accessCode` matches the current window, or the previous window within the 60 s grace.
7. Existing attempt for `(examId, studentId)`:
   - **none** → create attempt (existing create logic), `entryMode = HALL`, store device token hash;
   - **`IN_PROGRESS`, same device token** → resume;
   - **`IN_PROGRESS`, different/no device token** → apply `deviceChangePolicy` (Section 5.4);
   - **`SUBMITTED` / `SCORED` / expired** → refuse: *"You have already taken this exam."* **No retakes in Hall Mode** (the existing delete-and-retake behaviour is skipped for supervised exams).
8. Issue cookies, write an audit event, return the attempt.

### 7.4 Cookies and tokens

| Cookie | Content | Lifetime | Flags |
|---|---|---|---|
| `qefas_exam_device` | Random 32-byte device secret (server stores only `sha256`). | 24 h | `HttpOnly`, `Secure`, `SameSite=Lax`, `Domain=EXAM_COOKIE_DOMAIN` |
| `qefas_exam` | Exam session JWT: `{ sub: studentId, examId, attemptId, dth: deviceTokenHash prefix, scope: "exam", exp: attempt.expiresAt + 2 min }`, signed with a **separate secret** `EXAM_SESSION_JWT_SECRET`. | Until the attempt expires | `HttpOnly`, `Secure`, `SameSite=Lax`, `Domain=EXAM_COOKIE_DOMAIN` |

- If the attempt has no `expiresAt` (exam without a duration), the exam session and cookie expire at the exam's `endDate`; supervised exams must have either a duration or an end date (enforced when the toggle is switched on).
- `EXAM_COOKIE_DOMAIN` (env), e.g. `.qefashub.com`, so `www.`, the apex and school subdomains all see the lock. If more than one public domain is in use (e.g. `qefas.com` and `qefashub.com`), one must redirect to the other, or the lock will not follow the student across them.
- New middleware `authenticateExamSession`: verifies the JWT **and** that `sha256(qefas_exam_device)` equals the attempt's stored hash, so a copied `qefas_exam` cookie is useless on another device.
- The exam session is **not** accepted by `authenticateToken`, so it cannot reach the dashboard APIs.

### 7.5 Locking the normal account during the exam

In `authMiddleware.ts`, for `userType = STUDENT` only:

- Look up "does this student have an `IN_PROGRESS` supervised attempt?" using a small in-memory LRU cache (key `studentId`, TTL 30 s, the same pattern as `utils/session-cache.ts`).
- If yes, and the request is not on an allow-list (`/auth/logout`, `/auth/me`, `/auth/refresh`, `/exam-hall/*`), respond **`423 Locked`** with `{ code: "EXAM_IN_PROGRESS", examId }`.
- The cache entry is invalidated on enter/submit on the same instance; other instances catch up within 30 s (acceptable: after submit, the dashboard returns within 30 s).

### 7.6 Changes to existing exam endpoints

- `POST /exams/:id/start` for a supervised exam → **`403 { code: "EXAM_ACCESS_CODE_REQUIRED", hallUrl: "/exam/{id}" }`**. This closes the "call the old API directly" bypass.
- `POST /exams/:id/answers`, `/papers/:paperId/submit`, `/submit` for a supervised exam via normal login → `403 EXAM_ACCESS_CODE_REQUIRED` (they must go through the exam session).
- `GET /exams/:id` for students on a supervised exam: unchanged for the detail page, but **questions are not returned** (only metadata), so the questions are only reachable through the exam session.
- `startExamAttemptService`: unchanged for non-supervised exams (current retake and device behaviour stay as they are for practice quizzes etc.).

---

## 8. Data model changes (Prisma)

```prisma
enum ExamDeviceChangePolicy {
  BLOCK
  AUTO_SUBMIT
}

enum ExamEntryMode {
  DASHBOARD
  HALL
}

enum ExamDeviceRequestStatus {
  PENDING
  APPROVED
  REJECTED
  EXPIRED
}

model Exam {
  // ...existing fields
  requiresAccessCode  Boolean                @default(false)
  accessCodeSecret    String?                // 32 random bytes, base64; never returned to students
  deviceChangePolicy  ExamDeviceChangePolicy @default(BLOCK)
}

model ExamAttempt {
  // ...existing fields
  entryMode        ExamEntryMode @default(DASHBOARD)
  deviceTokenHash  String?       // sha256 of the device secret, HALL attempts only
  lastActivityAt   DateTime?     // updated by answer saves (throttled), for the Hall Screen
  deviceRequests   ExamDeviceChangeRequest[]

  @@index([studentId, status])   // fast "has an in-progress attempt" lookup for the account lock
}

model ExamDeviceChangeRequest {
  id              String                  @id @default(uuid())
  attemptId       String
  deviceTokenHash String                  // requesting device
  deviceLabel     String?                 // e.g. "Chrome on Android" from user agent
  ipAddress       String?
  status          ExamDeviceRequestStatus @default(PENDING)
  resolvedById    String?
  createdAt       DateTime                @default(now())
  resolvedAt      DateTime?
  attempt         ExamAttempt             @relation(fields: [attemptId], references: [id])

  @@index([attemptId, status])
  @@map("exam_device_change_requests")
}

model ExamHallEvent {
  id         String   @id @default(uuid())
  examId     String
  studentId  String?
  attemptId  String?
  type       String   // ENTERED, RESUMED, WRONG_CODE, DEVICE_BLOCKED, DEVICE_MOVED, AUTO_SUBMITTED_DEVICE, FORCE_SUBMITTED, CODE_RESET
  detail     Json?
  createdAt  DateTime @default(now())

  @@index([examId, createdAt])
  @@map("exam_hall_events")
}
```

- All new columns are nullable or defaulted: the migration is additive and safe for existing data.
- Index SQL must be shown and applied with `CREATE INDEX CONCURRENTLY` on production (see `backend/docs/db-perf-indexes-concurrently.sql` for the pattern); migrations are not run against production automatically.

---

## 9. Frontend design

### 9.1 New routes (outside the dashboard)

```
frontend/src/app/exam/
  layout.tsx                 # minimal layout: logo, no sidebar/nav, no links into the dashboard
  page.tsx                   # "Enter your student code" (shared/lab devices)
  [examId]/page.tsx          # gate: confirm student code → confirmation card → access code → enter
  [examId]/live/page.tsx     # renders <ExamTaker mode="hall" />
  [examId]/blocked/page.tsx  # "running on another device" + live request status
```

- Every gate screen shows: **"Ask your admin or invigilator for the exam's one-time code."**
- Error messages are short and actionable: "That code has expired. Check the board for the new code.", "Too many wrong codes. Try again in 5 minutes or ask your invigilator.", "You have already taken this exam."

### 9.2 Reusing the exam taker (same experience as the normal flow)

- Move the body of `frontend/src/app/Exams&Quizzes/exam/[examId]/page.tsx` into a component, e.g. `frontend/src/components/exam-taker/ExamTaker.tsx`, with a `mode: "standard" | "hall"` prop.
- `mode` only switches the **data source** (normal `/exams/...` hooks vs `/exam-hall/exams/...` hooks, which send cookies via `withCredentials`) and the **exit target** after submit. Question rendering, navigation, local backup, autosave, sequential paper submit and the submit modal stay identical for single- and multi-paper exams.
- The old route `Exams&Quizzes/exam/[examId]` keeps rendering `mode="standard"` for non-supervised exams, and **redirects to `/exam/{examId}` for supervised ones**.

### 9.3 Exam detail page changes

`frontend/src/app/dashboard/student/exams&quizzes/[examId]/page.tsx`:

- If `exam.requiresAccessCode`: show the supervised-exam notice (Section 5.1) and make **Start/Continue Exam** navigate to `/exam/{examId}` instead of calling `startAttempt`.
- Otherwise: unchanged.

### 9.4 Exam-first routing (Next.js middleware)

In `frontend/src/middleware.ts`, **before** the subdomain and `/dashboard` logic:

- If the `qefas_exam` cookie is present and its `exp` (read from the JWT payload, no verification needed for routing) is in the future, and the path is **not** `/exam/*`, `/api/*`, `/_next/*` or a static asset → **redirect to `/exam/{examId}/live`**.
- This covers the homepage, `www.`, `/dashboard`, `/login`, typed URLs and the back button, **before any page code runs**: no flash of the dashboard.
- The server is still the authority (Section 7.5); this redirect is for experience, not security.
- Expired cookie → ignored (the device is free even if the student never came back to see the submit).

### 9.5 Homepage and dashboard prompts

- `frontend/src/app/page.tsx`: before `resolveUserDashboard`, if the logged-in student has a live supervised exam not yet started (from a light `GET /exam-hall/live-for-me`, cached), show the **"Exam is live: Enter exam / Not now"** screen.
- For visitors who are not logged in: a visible **"Taking an exam? Enter here"** button linking to `/exam`.

### 9.6 Handling `423 EXAM_IN_PROGRESS`

- `apiClient` interceptor: on `423` with `code = EXAM_IN_PROGRESS`, replace the current screen with an **"Exam in progress"** page linking to `/exam/{examId}` (on the exam device) or explaining *"Your exam is running on another device."* (elsewhere).

### 9.7 Admin pages

- Exam settings modal (`dashboard/admin/exams/[examId]/papers/page.tsx` Settings, and the create form): **Supervised exam** toggle + **device-change policy** select.
- New page `frontend/src/app/dashboard/admin/exams/[examId]/hall/page.tsx`: code + countdown + roster + alerts, with a **Fullscreen** button for projectors. Polls the code (~5 s) and roster (~10 s); pauses polling when the tab is hidden.

---

## 10. Reliability during the exam

- **Timer:** server-side `expiresAt`; nothing pauses on logout or tab close. The existing expiry sweep auto-submits.
- **Answers:** saved per question as today, and also kept in `localStorage` (existing backup keys). Any answers that failed to save are sent with the final submit (existing behaviour in the taker).
- **Network drop:** the taker keeps working on local state and retries saves; on reconnect it syncs. If the exam session expired during the drop, `GET /exam-hall/session` re-issues it from the device token.
- **Load:** `enter` is 2–3 queries; answer saves reuse the optimised `saveExamAnswerService`; Hall Screen polling is light and admin-only. No per-request DB lookup is added for non-student users; the student lock check is cached (Section 7.5).

---

## 11. Security summary

| Threat | Mitigation |
|---|---|
| Student starts without the room code (calls old API) | `POST /exams/:id/start`, answers and submit refuse supervised exams without an exam session (7.6). |
| Student uses a classmate's student code | Needs the room code (only visible in the room) **and** shows on the Hall Screen live roster with start time and device; the real student then sees "already running on another device" and the invigilator can act. `BLOCK` policy stops forced submission of a classmate's exam. |
| Code shared outside the room | 10-minute lifetime; only valid during the exam window; "Reset codes" invalidates immediately; all entries logged. |
| Guessing codes | 6 digits, rate limits per student and IP, wrong attempts shown to the invigilator. |
| Enumerating student codes | `identify` returns the same response for unknown codes and students with nothing live; rate-limited. |
| Copying the exam cookie to another device | Exam session is bound to the device secret hash (`authenticateExamSession`). |
| Using the dashboard to look things up during the exam | Normal login returns `423 EXAM_IN_PROGRESS` for non-exam endpoints while the exam is in progress. (A browser cannot stop other apps; see non-goals.) |
| Retaking a supervised exam | No delete-and-retake in Hall Mode. |
| Token secrets | Separate `EXAM_SESSION_JWT_SECRET`; device secret never stored in plain text. |

---

## 12. Edge cases

| Case | Behaviour |
|---|---|
| Student types the code just as it rotates | Previous code accepted for 60 s. |
| Browser data cleared / incognito on the same physical device | Device token is lost → treated as a new device → `BLOCK`: invigilator approves the move in one tap. |
| School lab "bypassed" devices (see `LOGIN_FLOW.md`) | Unaffected: Hall Mode uses its own cookies and does not depend on the trusted-device cookie. |
| Exam window ends while students are still inside | Each attempt still ends at its own `expiresAt` (current behaviour); new entries are refused after `endDate`. |
| Two tabs on the same device | Same device token → both work; existing save logic handles last-write-wins per answer. |
| Student never returns after time is up | Sweep auto-submits; the lock cookie expires on its own; the account lock clears within 30 s of the attempt leaving `IN_PROGRESS`. |
| Admin turns supervision off mid-exam | Existing in-progress HALL attempts keep their lock until they end; new starts use the normal flow. |
| Non-supervised exams, quizzes, assignments | Completely unchanged. |

---

## 13. Rollout plan

| Phase | Scope | Done when |
|---|---|---|
| **1. Backend core** | Prisma changes + migration; `exam-hall` module (identify, enter, session, exam-session endpoints); access code generation; cookies; `authenticateExamSession`; supervised-exam guards on existing endpoints; account lock (423); audit events; rate limits. | Unit tests for code windows, device binding, policy branches, no-retake; `tsc --noEmit` passes. |
| **2. Hall Screen + settings** | Supervised toggle and policy in exam settings/create form; Hall Screen with code, countdown, roster, alerts and actions; code reset. | An admin can run a mock exam end to end on staging. |
| **3. Student web flow** | `/exam` routes; `ExamTaker` extraction with `mode`; detail page notice and redirect; middleware exam-first routing; homepage prompts; 423 handling. | A full mock exam on staging with ~20 students on mixed devices, including logout/resume, a device switch and a forced submit. |
| **4. Mobile app** | Same flow in the Mobile app using the same endpoints. | Mobile parity. |

Load test before the first real exam: extend `backend/scripts/load-test/save-answers.k6.js` with an `enter` stage (≈100 students entering within 2 minutes).

---

## 14. Testing checklist

- [ ] Supervised exam: Start from dashboard → `/exam/{id}` → wrong student code rejected → correct code → wrong access code (counted) → correct code → exam starts.
- [ ] Single-paper and multi-paper exams both behave exactly as in the standard flow (navigation, autosave, sequential paper submit, result page).
- [ ] Code rotation: code from the previous window works for 60 s, then fails.
- [ ] Logout mid-exam → open homepage → lands on the exam, no code asked, timer correct.
- [ ] Every site URL (`/`, `/dashboard/...`, `/login`) redirects to the exam while locked; nothing redirects after submit.
- [ ] Second device with `BLOCK`: blocked screen, request on Hall Screen, approve moves the exam, reject keeps it on device A.
- [ ] Second device with `AUTO_SUBMIT`: attempt submitted, both devices show submitted.
- [ ] Normal login during the exam: dashboard APIs return 423 and the app shows "Exam in progress"; unlocked within 30 s after submit.
- [ ] Old API bypass: `POST /exams/:id/start`, `/answers`, `/submit` with normal login on a supervised exam → 403.
- [ ] Copying `qefas_exam` to another browser does not work.
- [ ] Submitted supervised exam cannot be retaken.
- [ ] Non-supervised exams and quizzes: no change.
- [ ] Rate limits: 5 wrong codes → 5-minute lock, shown on the Hall Screen.

---

## 15. Open decisions

1. **Which exams default to supervised?** Proposal: off by default; admins switch it on per exam (or default on for category `EXAM` only).
2. **Who may run the Hall Screen?** Admins only, or also the exam's teacher?
3. **Extend time** from the Hall Screen: include in Phase 2 or later?
4. **Public domain(s):** confirm the single canonical domain for the lock cookie (`qefashub.com` vs `qefas.com`).
5. **Photo on the confirmation card:** use the existing profile photo if present; otherwise name and class only.

---

## 16. Change log

| Date | Change |
|---|---|
| 2026-12-05 | Initial design. |

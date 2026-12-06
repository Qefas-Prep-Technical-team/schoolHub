# Exam Hall Mode: Supervised Exam Entry, Device Lock & Exam-First Routing

> **Status:** Phases 0–3 built on `feat/exam-hall-mode` (web only; mobile, Phase 4, not started). Not yet run against a database or load-tested. See [Implementation notes](#17-implementation-notes) for where the build differs from this design.
> **Branch for implementation:** `feat/exam-hall-mode` (from `staging`).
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
| Timing | `ExamAttempt.expiresAt` set at start; server-side expiry and auto-submit sweep (throttled). `saveExamAnswerService` accepts saves for **10 minutes after expiry** (`AUTO_SUBMIT_GRACE_MS`), **but the sweeps submit the attempt as soon as `expiresAt` passes** (cron `scripts/cron.ts` and the request-time sweeps in `getExamAttemptsService` / `getSubjectPaperByIdService`), so in practice late answers are usually rejected because the attempt is already submitted. | `exam-attempt.service.ts`, `exam-timer.util.ts`, `scripts/cron.ts` |
| Start response | `POST /exams/:id/start` returns every paper's questions **including `correctAnswer` and `explanation`** (the create/resume queries use `questions: true` and the result is not scrubbed). `GET /exams/:id` and `GET /exams/:id/attempt` do scrub them. **This is an existing leak and must be fixed before (and independently of) Hall Mode.** | `exam-attempt.service.ts` (`startExamAttemptService` return paths) |
| Answer saves | One request per answer: `POST /exams/:id/answers` with `{ subjectPaperId, questionId, answer }`. Already optimised to one attempt query + one upsert. | `exam-attempt.controller.ts`, `exam-attempt.service.ts` |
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
   - per-student actions: **Submit now**, **Extend time**; and **Extend all** for everyone in progress (after an outage).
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
| `POST /exam-hall/identify` | none (rate-limited) or normal login | Body `{ studentCode }`. Returns `{ firstName, photoUrl, liveExams: [{ id, title, category, papers: [{ title, durationMinutes, questionCount }], durationMinutes, endsAt }] }` **only for supervised exams live right now for that student**. If a normal login is present, the code must belong to that student. Returns the same generic "No live exam found for this code" for unknown codes and for students with nothing live, so codes cannot be enumerated. Live supervised exams are read from an in-memory list per school (Section 10.1), so this is **one indexed query** (student by code). |
| `POST /exam-hall/:examId/enter` | none (rate-limited) or normal login | Body `{ studentCode, accessCode, deviceId }`. Runs the checks in 7.3, starts/resumes the attempt, sets cookies (7.4). Returns **only attempt metadata and the student's saved answers** (`{ attemptId, expiresAt, serverNow, papers: [{ subjectPaperId, subjectAttemptId }], answers }`), **not the questions**. **Idempotent**: retrying with the same student, exam and device returns the same attempt, so a timed-out request can be safely retried. |
| `GET /exam-hall/session` | device token cookie | Resume check. If the device token matches an `IN_PROGRESS` supervised attempt, (re)issues the exam session and returns `{ examId, attemptId, expiresAt, serverNow }`. Otherwise 404 and clears stale cookies. |
| `POST /exam-hall/:examId/device-change` | none (rate-limited) | Called by a blocked device. Records/refreshes a `PENDING` device-change request. Device B then polls `GET /exam-hall/:examId/device-change/:requestId` (5 s, backing off to 15 s). |
| `GET /exam-hall/exams/:examId/paper-set` | exam session | **The question set for the exam, served from memory** (Section 10.1): papers, questions, options, images; **never** `correctAnswer` or `explanation`. Identical for every student, so it is built once per exam and cached; per-student shuffling is applied in memory with the attempt id as the seed (no query). Sent with `Cache-Control: private, max-age=300` and gzip. |
| `GET /exam-hall/exams/:examId/attempt` | exam session | Attempt state and saved answers (same data as `GET /exams/:id/attempt`, without questions). |
| `POST /exam-hall/exams/:examId/answers/batch` | exam session | **Batched saves**: body `{ answers: [{ subjectPaperId, questionId, answer, clientSavedAt }] }`, up to 50. One attempt check + **one** `INSERT ... ON CONFLICT DO UPDATE` for the whole batch (Section 10.2). |
| `POST /exam-hall/exams/:examId/papers/:paperId/submit` | exam session | Same as the existing paper submit. |
| `POST /exam-hall/exams/:examId/submit` | exam session | Same as the existing final submit (accepts any unsaved answers in the body, as today), then clears the exam cookies. **Idempotent**: a repeated submit returns the already-submitted result. |

The `/exam-hall/exams/...` endpoints call the **existing services** for attempt state, scoring, grading and results, so that logic is unchanged.

### 7.2 Admin endpoints

All require normal login + `validateAdminSchoolAccess` (or the exam's teacher, if teachers may invigilate; see open decisions).

| Method & path | Purpose |
|---|---|
| `PATCH /exams/:id` (existing) | Accepts `requiresAccessCode` and `deviceChangePolicy`. Creates `accessCodeSecret` when turned on. |
| `GET /exam-hall/admin/:examId/code` | `{ current: { code, validUntil }, next: { code, validFrom } }`. Fetched **once per 10-minute window** (and on tab focus), not polled: the screen counts down locally and switches to `next` by itself, so a network blip on the invigilator's device never blanks the board. Computed from the cached exam secret: no DB write. |
| `POST /exam-hall/admin/:examId/code/reset` | Regenerates `accessCodeSecret` (old codes stop working immediately). |
| `GET /exam-hall/admin/:examId/roster?since=` | Roster with status, startedAt, lastActivityAt, device label, pending alerts. Polled every **15 s**, paused while the tab is hidden. The eligible-student list is loaded once; each poll then returns **only attempts and requests changed since the last poll** (`updatedAt > since`), using the `(examId, updatedAt)` index. |
| `POST /exam-hall/admin/:examId/device-requests/:requestId/approve` | Re-binds the attempt to the requesting device (new token hash), revokes the old device. |
| `POST /exam-hall/admin/:examId/device-requests/:requestId/reject` | Marks the request rejected; device B shows "Request declined". |
| `POST /exam-hall/admin/:examId/attempts/:attemptId/submit` | Force-submit with saved answers (reuses the submit service). |
| `POST /exam-hall/admin/:examId/attempts/:attemptId/extend` | Adds minutes to `expiresAt` for one student. |
| `POST /exam-hall/admin/:examId/extend-all` | Adds minutes to every `IN_PROGRESS` attempt of the exam in **one** `UPDATE`. For use after an outage (Section 10.4). |

### 7.3 Checks on `POST /exam-hall/:examId/enter`

In order, failing fast. Steps 1, 4 and 6 use no database; the happy path is **2 queries for a new attempt, 1–2 for a resume**:

1. Rate limit (per IP, per student code) not exceeded: in-memory, no DB.
2. Load the student by `studentCode` (unique index). The exam, its supervision settings and its code secret come from the in-memory exam cache (Section 10.1).
3. If a normal login is present: it is a `STUDENT` and its id equals the student found.
4. Exam is supervised, `PUBLISHED`/`ONGOING`, inside its live window (from cache).
5. Student is eligible: same school, class/department scope (reuse the department guard logic used by the detail page; the student row loaded in step 2 includes the fields it needs).
6. `accessCode` matches the current window, or the previous window within the 60 s grace (HMAC, no DB).
7. Create-or-resume in **one statement**: `INSERT ... ON CONFLICT (examId, studentId) DO NOTHING RETURNING ...`, then read the existing row only if nothing was inserted:
   - **inserted** → new attempt with `entryMode = HALL`, device token hash, and its subject attempts (created in the same transaction);
   - **`IN_PROGRESS`, same device token** → resume;
   - **`IN_PROGRESS`, different/no device token** → apply `deviceChangePolicy` (Section 5.4);
   - **`SUBMITTED` / `SCORED` / expired** → refuse: *"You have already taken this exam."* **No retakes in Hall Mode** (the existing delete-and-retake behaviour is skipped for supervised exams).
8. Set the account lock on the student row (Section 7.5) in the same transaction, issue cookies, record the `ENTERED` event (fire-and-forget), return attempt metadata.

The response **never includes questions**; the taker loads them from the cached paper set (Section 10.1). This keeps the entry burst small even when hundreds of students enter at once.

### 7.4 Cookies and tokens

| Cookie | Content | Lifetime | Flags |
|---|---|---|---|
| `qefas_exam_device` | Random 32-byte device secret (server stores only `sha256`). | 24 h | `HttpOnly`, `Secure`, `SameSite=Lax`, `Domain=EXAM_COOKIE_DOMAIN` |
| `qefas_exam` | Exam session JWT: `{ sub: studentId, examId, attemptId, dth: deviceTokenHash prefix, scope: "exam", exp: attempt.expiresAt + 2 min }`, signed with a **separate secret** `EXAM_SESSION_JWT_SECRET`. | Until the attempt expires | `HttpOnly`, `Secure`, `SameSite=Lax`, `Domain=EXAM_COOKIE_DOMAIN` |

- If the attempt has no `expiresAt` (exam without a duration), the exam session and cookie expire at the exam's `endDate`; supervised exams must have either a duration or an end date (enforced when the toggle is switched on).
- `EXAM_COOKIE_DOMAIN` (env), e.g. `.qefashub.com`, so `www.`, the apex and school subdomains all see the lock. If more than one public domain is in use (e.g. `qefas.com` and `qefashub.com`), one must redirect to the other, or the lock will not follow the student across them.
- New middleware `authenticateExamSession` does **no database query**: it verifies the JWT signature and expiry, and checks that `sha256(qefas_exam_device)` equals the `dth` claim, so a copied `qefas_exam` cookie is useless on another device.
- **Revocation without extra queries:** when an invigilator moves an attempt to another device, the attempt's `deviceTokenHash` changes. The batch-save and submit statements already read the attempt row, so they compare its `deviceTokenHash` with the JWT claim in that same query; a mismatch returns `409 DEVICE_MOVED` and the old device shows "This exam was moved to another device." Read-only endpoints (paper set) need no revocation.
- The exam session lasts until the attempt ends, so **there are no token refresh calls during the exam**: an auth or refresh-token problem cannot interrupt a student mid-exam.
- The exam session is **not** accepted by `authenticateToken`, so it cannot reach the dashboard APIs.

### 7.5 Locking the normal account during the exam

The lock is stored **on the student row**, so checking it costs **no extra query**:

- New columns `Student.examLockExamId` and `Student.examLockUntil`. They are set in the `enter` transaction (`examLockUntil = attempt expiry + 10-minute grace`) and cleared on submit / force-submit / auto-submit.
- `authMiddleware.ts` already loads (and, on `perf/exam-pool-pressure`, caches for 30 s) the student row on every request. Add the two columns to that `select`.
- For `userType = STUDENT`: if `examLockUntil > now` and the request is not on the allow-list (`/auth/logout`, `/auth/me`, `/auth/refresh`, `/exam-hall/*`), respond **`423 Locked`** with `{ code: "EXAM_IN_PROGRESS", examId }`.
- **Self-healing:** the lock is a timestamp, so it ends on its own even if a clear is missed (crash, sweep failure). After a submit, the auth cache is invalidated by the existing write hook on `Student`, so the dashboard returns immediately on that instance and within 30 s on others.

### 7.6 Changes to existing exam endpoints

- `POST /exams/:id/start` for a supervised exam → **`403 { code: "EXAM_ACCESS_CODE_REQUIRED", hallUrl: "/exam/{id}" }`**. This closes the "call the old API directly" bypass.
- `POST /exams/:id/answers`, `/papers/:paperId/submit`, `/submit` for a supervised exam via normal login → `403 EXAM_ACCESS_CODE_REQUIRED` (they must go through the exam session).
- `GET /exams/:id` for students on a supervised exam: unchanged for the detail page, but **questions are not returned** (only metadata), so the questions are only reachable through the exam session.
- Expiry sweeps (cron, `getExamAttemptsService`, `getSubjectPaperByIdService`): for `entryMode = HALL`, auto-submit only after `expiresAt + AUTO_SUBMIT_GRACE_MS`, so answers made offline just before time ran out can still arrive (Section 10.4). Non-hall attempts keep today's behaviour.
- `startExamAttemptService`: unchanged for non-supervised exams (current retake and device behaviour stay as they are for practice quizzes etc.), **except** that its responses must scrub `correctAnswer` and `explanation` like `getExamAttempt` does (prerequisite fix, Section 4).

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

model Student {
  // ...existing fields
  examLockExamId  String?    // set while a supervised exam is in progress
  examLockUntil   DateTime?  // lock ends on its own at this time (attempt expiry + grace)
}

model ExamAttempt {
  // ...existing fields
  entryMode        ExamEntryMode @default(DASHBOARD)
  deviceTokenHash  String?       // sha256 of the device secret, HALL attempts only
  lastActivityAt   DateTime?     // written at most every 2 minutes, inside the batch-save statement
  deviceRequests   ExamDeviceChangeRequest[]

  @@index([examId, updatedAt])   // incremental Hall Screen roster polling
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
  type       String   // ENTERED, RESUMED, WRONG_CODE_LOCKOUT, DEVICE_BLOCKED, DEVICE_MOVED, AUTO_SUBMITTED_DEVICE, FORCE_SUBMITTED, CODE_RESET, TIME_EXTENDED
  detail     Json?    // e.g. { wrongCodeCount } for lockouts
  createdAt  DateTime @default(now())

  @@index([examId, createdAt])
  @@map("exam_hall_events")
}
```

- All new columns are nullable or defaulted: the migration is additive and safe for existing data.
- Events are written **fire-and-forget** and only for meaningful moments. Wrong codes are counted in memory and written **once per lockout** (`WRONG_CODE_LOCKOUT`), not one row per wrong guess.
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
- `mode` only switches the **data source** (normal `/exams/...` hooks vs `/exam-hall/exams/...` hooks, which send cookies via `withCredentials`), the **save transport** (batched queue in hall mode, Section 10.2) and the **exit target** after submit. Question rendering, navigation, local backup, sequential paper submit and the submit modal stay identical for single- and multi-paper exams.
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
- New page `frontend/src/app/dashboard/admin/exams/[examId]/hall/page.tsx`: code + countdown + roster + alerts, with a **Fullscreen** button for projectors and an **Extend all** button. Fetches the code once per window (it already holds the next code), polls the roster every 15 s incrementally, and pauses polling when the tab is hidden. Shows a small "Offline, retrying" badge instead of clearing the screen if a request fails.

---

## 10. Performance and resilience

Design rule: **the database only sees work that is genuinely per-student and per-answer.** Everything identical for all students (exam settings, questions, codes) is computed or cached in memory; everything time-based (codes, locks, token expiry) is a timestamp or an HMAC, not a row that needs updating.

### 10.1 What is cached in memory (per backend instance)

| Data | Cache | Invalidated by |
|---|---|---|
| Exam row + supervision settings + code secret | `platform-cache` namespace `HallExam`, 60 s TTL | Exam writes (existing write hook), code reset |
| Live supervised exams per school (for `identify`) | 30 s TTL | Exam writes |
| **Paper set** (papers, questions, options, images; answers stripped) | 5 min TTL, single-flight (one DB load even if 300 students ask at once) | `SubjectExamQuestion` / `SubjectExamPaper` writes (existing namespace) |
| Rate-limit counters, wrong-code counts | in-memory maps, bounded | time |

With two instances, each loads these at most once per TTL. Nothing here is security-sensitive to serve slightly stale (answers are never in the cache).

### 10.2 Answer saves (the hot path)

- The taker writes every answer to `localStorage` immediately (as today) and adds it to a **save queue**.
- The queue is flushed **every 5 s, on question change, on paper change and on page hide**, as one `answers/batch` request with only the answers that changed. A student answering one question every 20–40 s therefore sends about one small request per question at most, and far fewer when they change answers quickly.
- The server does **one** statement per batch: read the attempt (`IN_PROGRESS`, within expiry + grace, device hash matches) and upsert all answers with `INSERT ... ON CONFLICT (subjectExamAttemptId, questionId) DO UPDATE`, updating `lastActivityAt` only if it is older than 2 minutes, all in one round trip.
- Question metadata used for validation comes from the in-memory paper set, not the database.

### 10.3 Load estimate (one exam, 500 students)

| Moment | Requests | Database work |
|---|---|---|
| Entry burst (500 students over ~3 min) | ~3 req/s | 2 queries each → ~6 queries/s |
| Paper set download | 500 × 1 | **1** load per instance per 5 min |
| Answering | ~15–25 batches/s | 1 statement each |
| Hall Screen (one per room) | 1 roster poll / 15 s / room | 1 small indexed query |
| Account lock checks | every student request | **0** (column on the cached student row) |
| Exam-session auth | every exam request | **0** (JWT + cookie hash) |
| Code rotation | — | **0** (HMAC of time) |

This fits comfortably inside the current pool (`connection_limit` 12–20 per instance). Before the first real exam, extend `backend/scripts/load-test/save-answers.k6.js` with an entry burst and batched saves and run it on staging.

### 10.4 Slow networks and outages (student side)

| Situation | Behaviour |
|---|---|
| **Slow connection on entry** | The gate pages are small. While the student types the codes, the browser prefetches the taker's JavaScript (Next.js prefetch). After entry, the paper set downloads once (gzipped) and **all question images are preloaded**, so moving between questions needs no network. |
| **Entry request times out** | The client retries automatically with backoff; `enter` is idempotent, so a retry never creates a second attempt. If the code expired meanwhile, the message says to use the new code on the board. |
| **Connection drops mid-exam** | The exam keeps working: questions are in memory and in IndexedDB, answers in `localStorage`. A banner shows **"Offline: your answers are saved on this device"**; the queue retries with exponential backoff + jitter and sends everything when the connection returns. |
| **Page refresh while offline** | The taker restores the paper set from IndexedDB and answers from `localStorage`; the device token and exam cookies are unaffected. |
| **Server busy (503 / `P2024`)** | The client waits for the `Retry-After` header before retrying (the backend already sends it), so a busy moment is not made worse by a retry storm. |
| **Timer** | Remaining time = `expiresAt − (now + serverOffset)`, where `serverOffset` comes from `serverNow` in the `enter`/`session` responses; a wrong device clock does not change the student's time. The timer keeps running offline. |
| **Time runs out while offline** | The screen locks with **"Time's up. Reconnect to submit; your answers are safe on this device."** On reconnect the final submit sends all queued answers. The server accepts them for **10 minutes after expiry** (existing `AUTO_SUBMIT_GRACE_MS`) as long as each answer's `clientSavedAt` is before `expiresAt`. **Required change:** for `HALL` attempts, all three sweeps must only auto-submit when `expiresAt + grace` has passed (today they submit at `expiresAt`). Students cannot gain time from this: the screen locks at `expiresAt`, and answers stamped after it are ignored. |
| **Backend outage during the exam** | Students keep answering offline (above). When service returns, the invigilator presses **Extend all** on the Hall Screen to give back the lost minutes in one `UPDATE`. The browser redirect to the exam (middleware) works from the cookie alone, even while the backend is down. |
| **Student logged out of their account** | Irrelevant to the exam: the exam session is a separate cookie and needs no refresh. |
| **Hall Screen loses connection** | It already holds the next code and keeps counting down locally; the roster shows "Offline, retrying" and resumes on reconnect. |

### 10.5 Things deliberately avoided

- No polling from student devices except the device-change wait screen.
- No new cron jobs: expiry and auto-submit reuse the existing throttled sweep.
- No per-request database lookups for auth, lock or code checks.
- No storage of every wrong-code guess or every save as an event row.
- No questions in the `enter` response, so the entry burst stays small.
- No subscription check on every exam request: `/exams` runs `checkSubscription` per request today; `/exam-hall` checks the school's subscription **once, at `enter`** (using the cached `getSchoolById`), and an exam already in progress is never interrupted by a billing state change.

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
| Answers visible in the browser | Paper set never contains `correctAnswer`/`explanation`; Phase 0 removes them from the existing start response. |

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
| Two backend instances | Codes, exam sessions and locks work identically on both (HMAC, JWT, timestamps). Caches may differ for up to their TTL; nothing security-relevant depends on them. |
| Paper edited during a live exam | The paper-set cache is invalidated by the existing write hook; students who already downloaded keep their copy until they reload. Editing a live supervised exam should show a warning to the admin. |
| Non-supervised exams, quizzes, assignments | Completely unchanged. |

---

## 13. Rollout plan

| Phase | Scope | Done when |
|---|---|---|
| **0. Prerequisite fix** | Scrub `correctAnswer` and `explanation` from every `POST /exams/:id/start` response path. Independent of Hall Mode; ship first. | A student start response contains no answers; `tsc --noEmit` passes. |
| **1. Backend core** | Prisma changes + migration; `exam-hall` module (identify, enter, session, paper set, batched saves, submit); in-memory caches; access code generation; cookies; `authenticateExamSession`; supervised-exam guards on existing endpoints; account lock (423) on the student row; extend / extend-all; audit events; rate limits. | Unit tests for code windows, device binding, policy branches, no-retake, idempotent enter/submit, late answers within grace; k6 load test (entry burst + batched saves) passes on staging; `tsc --noEmit` passes. |
| **2. Hall Screen + settings** | Supervised toggle and policy in exam settings/create form; Hall Screen with code, countdown, roster, alerts and actions; code reset. | An admin can run a mock exam end to end on staging. |
| **3. Student web flow** | `/exam` routes; `ExamTaker` extraction with `mode`; save queue with batching, backoff and offline banner; IndexedDB paper-set cache and image preloading; server-time offset; detail page notice and redirect; middleware exam-first routing; homepage prompts; 423 handling. | A full mock exam on staging with ~20 students on mixed devices, including logout/resume, a device switch and a forced submit. |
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
- [ ] Start response (normal and hall) contains no `correctAnswer` / `explanation`.
- [ ] Network throttled to "Slow 3G" in DevTools: entry completes, questions and images load once, navigation works without further requests.
- [ ] Go offline for 3 minutes mid-exam: banner shows, answers kept, everything syncs on reconnect, nothing lost.
- [ ] Go offline, let time expire, reconnect within 10 minutes: final submit includes the offline answers, and the cron sweep did not submit the attempt early.
- [ ] Refresh while offline: exam reappears with answers.
- [ ] Device clock set 10 minutes wrong: timer still shows the correct remaining time.
- [ ] Stop the backend for 2 minutes mid-exam: students continue offline; after restart, **Extend all** restores the time.
- [ ] k6: 500 simulated students entering within 3 minutes and saving in batches; no `P2024`, p95 latency acceptable.

---

## 15. Open decisions

1. ~~Which exams default to supervised?~~ **Decided:** off by default; an admin (or the exam's teacher) switches it on per exam.
2. ~~Who may run the Hall Screen?~~ **Decided:** admins of the exam's school, super admins, and the teacher who owns the exam or one of its papers.
3. ~~Extend time from the Hall Screen~~: **decided, included in Phase 1/2** (needed to recover from outages).
4. ~~Public domain(s)~~: **Decided:** `.qefashub.com`.
5. **Photo on the confirmation card:** use the existing profile photo if present; otherwise name and class only.

---

## 16. Change log

| Date | Change |
|---|---|
| 2026-12-05 | Initial design. |
| 2026-12-05 | Load and resilience review: questions served from an in-memory paper set instead of each `enter`; batched answer saves (one statement per batch); zero-query exam auth and account lock; code fetched once per window with the next code preloaded; incremental roster polling; idempotent enter/submit; offline queue, IndexedDB cache, server-time offset, late answers within the existing 10-minute grace; Extend all for outages; events written only for meaningful moments. Recorded the existing `correctAnswer` leak in the start response as Phase 0. |
| 2026-12-05 | Built Phases 1–3 (web). Open decisions 1, 2 and 4 settled. Added Section 17 (implementation notes). |

---

## 17. Implementation notes

Where the build differs from, or adds to, the design above.

**Transport: headers, not HttpOnly API cookies (changes 7.4).** The API may be served from a different host than the website, so cookies set by the API would not reach the web middleware. Instead:
- The frontend stores the exam session JWT in `qefas_exam` (1 day) and the device secret in `qefas_exam_device` (7 days) as `Secure`, `SameSite=Lax` cookies on `NEXT_PUBLIC_EXAM_COOKIE_DOMAIN`. They are readable by JavaScript, the same as the existing `token` cookie.
- Every hall API call sends them as the `x-exam-session` and `x-exam-device` headers. The server checks that `sha256(device secret)` matches the JWT's device claim, so a copied `qefas_exam` alone is still useless on another device.
- `middleware.ts` reads the (unverified) payload of `qefas_exam` only to decide the redirect; the API verifies the signature on every call.

**Exam session secret.** `EXAM_SESSION_JWT_SECRET`. If it is not set, a key is derived from `JWT_ACCESS_SECRET` by HMAC, so the two token types can never be confused. Set it explicitly in production.

**Access-code secret.** `exams.accessCodeSecret` is excluded from every Prisma read by a global `omit` in `config/database.ts`; the hall module reads it with one raw query and caches it.

**Account lock.** Stored on the student row (`examLockExamId`, `examLockUntil`) and read from the cached auth row, so it adds no query. `/api/auth/*` and `/api/exam-hall/*` are exempt. The lock is released when the attempt is scored.

**Rate limits** are in memory per backend instance, keyed by the first `X-Forwarded-For` hop (the app does not set `trust proxy`).

**Files.**

| Area | Location |
|---|---|
| Backend module | `backend/src/modules/exam-hall/` (`hall-crypto`, `exam-session`, `hall-cache`, `hall-limits`, `hall-errors`, `exam-hall.service`, `exam-hall-admin.service`, controller, routes) mounted at `/api/exam-hall` |
| Migration | `backend/prisma/migrations/20261206000000_add_exam_hall_mode/` (idempotent; on production create the `exam_attempts (examId, updatedAt)` index with `CONCURRENTLY` first) |
| Student pages | `frontend/src/app/exam/` (`/exam`, `/exam/[examId]`, `/live`, `/blocked`, `/done`) |
| Shared taker | `frontend/src/app/Exams&Quizzes/exam/[examId]/ExamTakerView.tsx` (`mode: "standard" | "hall"`) |
| Client libs | `frontend/src/lib/exam-hall/` (session cookies, API, save queue, IndexedDB paper set, messages) |
| Hall Screen | `frontend/src/components/exam-hall/HallScreen.tsx`, routes `/dashboard/admin/exams/[examId]/hall` and `/dashboard/teacher/exams&quizzes/[examId]/hall` |
| Settings | `HallSettingsSection` in the exam papers page Settings dialog (admin and teacher) |

**Environment.**

| Variable | Where | Example |
|---|---|---|
| `EXAM_SESSION_JWT_SECRET` | backend | long random string |
| `NEXT_PUBLIC_EXAM_COOKIE_DOMAIN` | frontend | `.qefashub.com` |

**Not done yet:** Phase 4 (mobile), unit tests, the k6 `enter` stage, and an end-to-end run on staging.

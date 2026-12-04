# Exam answer-save load test

Simulates ~100 students saving answers at the same time, to confirm there are no
`P2024` pool timeouts (HTTP 503) before an exam. **Run against local or staging only.** It starts
the exam attempt for each test student and overwrites their answers.

## 1. Prepare
1. Install k6 once: `winget install k6 --source winget`
2. On the target environment, have a published exam that is open now, assigned to a class with
   your test students (password login, no 2FA).
3. Create `scripts/load-test/students.csv` (do not commit real passwords):
   ```
   email,password
   loadtest01@example.test,Secret123!
   loadtest02@example.test,Secret123!
   ```
4. Start the backend you are testing. Its startup log prints the effective pool settings:
   `[DB] Pool config: ... connection_limit=20 pool_timeout=20s`.

## 2. Run (from `backend/`)
```powershell
k6 run -e BASE_URL=http://localhost:5000 -e EXAM_ID=<examId> -e STUDENTS_CSV=./scripts/load-test/students.csv scripts/load-test/save-answers.k6.js
```
Optional: `-e VUS=100 -e DURATION=3m -e THINK_MS=3000`. Use `-e THINK_MS=0` for a worst-case burst.

## 3. Read the result
- Pass = all thresholds green: `status_503_pool_or_unavailable` count 0, `http_req_failed` < 1%,
  `answer_save_ms` p95 < 1000 ms.
- In the backend log, `[DB pool]` warnings mean requests were queuing for a pooled connection.
  `[DB slow]` lines show queries over 200 ms. Both should be rare or absent.
- In development (`NODE_ENV=development`) each save logs `[DB count] POST /api/exams/<id>/answers -> N queries`.
  Expect 2 handler queries (3 when the question is not yet cached), plus 0 auth queries on a cache hit.

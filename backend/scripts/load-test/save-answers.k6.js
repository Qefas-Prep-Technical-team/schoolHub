/**
 * k6 load test: ~100 students saving exam answers concurrently.
 *
 * Run ONLY against local or staging. It starts the exam attempt for every test student and
 * overwrites their saved answers.
 *
 * Prerequisites (on the target environment):
 *   - A published exam that is open now, assigned to the test students' class.
 *   - Test student accounts (password login, no 2FA), listed in a CSV file:
 *       email,password
 *       student1@example.test,Secret123!
 *   - Logins send `x-device-type: mobile`, which skips the new-device OTP check for these accounts.
 *
 * Run (PowerShell), from the backend folder:
 *   k6 run -e BASE_URL=http://localhost:5000 -e EXAM_ID=<examId> -e STUDENTS_CSV=./scripts/load-test/students.csv scripts/load-test/save-answers.k6.js
 *
 * Optional env: VUS (default 100), DURATION (default 3m), THINK_MS (default 3000, pause
 * between saves per student, randomized +/-50%), STUDENT_COUNT (cap on CSV rows used).
 *
 * Pass criteria (thresholds below): zero 503 responses (pool timeouts), <1% failed requests,
 * p95 save latency < 1000ms.
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";
import { SharedArray } from "k6/data";

const BASE_URL = (__ENV.BASE_URL || "http://localhost:5000").replace(/\/$/, "");
const EXAM_ID = __ENV.EXAM_ID;
const VUS = Number(__ENV.VUS || 100);
const DURATION = __ENV.DURATION || "3m";
const THINK_MS = Number(__ENV.THINK_MS || 3000);

const students = new SharedArray("students", () => {
  const raw = open(__ENV.STUDENTS_CSV || "./students.csv");
  const rows = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.toLowerCase().startsWith("email,"))
    .map((l) => {
      const [email, password] = l.split(",");
      return { email: email.trim(), password: (password || "").trim() };
    });
  const cap = Number(__ENV.STUDENT_COUNT || rows.length);
  return rows.slice(0, cap);
});

const saveLatency = new Trend("answer_save_ms", true);
const status503 = new Counter("status_503_pool_or_unavailable");
const status5xx = new Counter("status_5xx_other");
const status4xx = new Counter("status_4xx");

export const options = {
  setupTimeout: "10m",
  scenarios: {
    save_answers: {
      executor: "constant-vus",
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    status_503_pool_or_unavailable: ["count==0"],
    http_req_failed: ["rate<0.01"],
    answer_save_ms: ["p(95)<1000"],
  },
};

function headersFor(token, i) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "x-device-type": "mobile",
    "x-device-model": `k6-loadtest-${i}`,
  };
}

/** Finds { subjectPaperId, questionIds[] } pairs anywhere in the attempt payload. */
function extractPapers(body) {
  const papers = [];
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const paper = node.subjectPaper;
    if (paper && Array.isArray(paper.questions) && paper.questions.length > 0) {
      papers.push({
        subjectPaperId: node.subjectPaperId || paper.id,
        questionIds: paper.questions.map((q) => q.id).filter(Boolean),
      });
      return;
    }
    Object.keys(node).forEach((k) => visit(node[k]));
  };
  visit(body);
  return papers.filter((p) => p.subjectPaperId && p.questionIds.length > 0);
}

export function setup() {
  if (!EXAM_ID) throw new Error("Set -e EXAM_ID=<examId>");
  if (students.length === 0) throw new Error("No students in STUDENTS_CSV");

  const sessions = [];
  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    const login = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({ email: s.email, password: s.password, userType: "STUDENT" }),
      { headers: { "Content-Type": "application/json", "x-device-type": "mobile", "x-device-model": `k6-loadtest-${i}` } },
    );
    const lb = login.json() || {};
    const token = lb.accessToken || (lb.data && lb.data.accessToken);
    if (login.status !== 200 || !token) {
      console.warn(`login failed for ${s.email}: ${login.status} ${String(login.body).slice(0, 200)}`);
      continue;
    }

    const h = { headers: headersFor(token, i) };
    http.post(`${BASE_URL}/api/exams/${EXAM_ID}/start`, JSON.stringify({ deviceId: `k6-${i}` }), h);
    const attempt = http.get(`${BASE_URL}/api/exams/${EXAM_ID}/attempt`, h);
    const papers = attempt.status === 200 ? extractPapers(attempt.json()) : [];
    if (papers.length === 0) {
      console.warn(`no attempt/questions for ${s.email}: ${attempt.status} ${String(attempt.body).slice(0, 200)}`);
      continue;
    }
    sessions.push({ i, token, papers });
  }

  console.log(`setup: ${sessions.length}/${students.length} students ready`);
  if (sessions.length === 0) throw new Error("No student could log in and start the exam");
  return { sessions };
}

export default function (data) {
  const session = data.sessions[(__VU - 1) % data.sessions.length];
  const paper = session.papers[Math.floor(Math.random() * session.papers.length)];
  const questionId = paper.questionIds[Math.floor(Math.random() * paper.questionIds.length)];
  const answer = ["A", "B", "C", "D"][Math.floor(Math.random() * 4)];

  const res = http.post(
    `${BASE_URL}/api/exams/${EXAM_ID}/answers`,
    JSON.stringify({ subjectPaperId: paper.subjectPaperId, questionId, answer }),
    { headers: headersFor(session.token, session.i), tags: { name: "save_answer" } },
  );

  saveLatency.add(res.timings.duration);
  if (res.status === 503) status503.add(1);
  else if (res.status >= 500) status5xx.add(1);
  else if (res.status >= 400) status4xx.add(1);

  check(res, {
    "saved (200)": (r) => r.status === 200,
    "no pool timeout (503)": (r) => r.status !== 503,
  });

  // Students do not save continuously: pause THINK_MS +/- 50% between saves.
  sleep((THINK_MS * (0.5 + Math.random())) / 1000);
}

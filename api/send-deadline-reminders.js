// Runs once a day on its own (see vercel.json's cron entry) -- no one has
// to open the app for this to fire. Checks every task that has a real,
// specific deadline (not just a "due in N days" countdown, which has no
// fixed date to count down to) for assigned students who haven't submitted
// yet and are within 2 days of that deadline, and reminds each one exactly
// once per task.
import { sendTemplatedEmail } from "./send-email.js";
import { canHandIn, dueOf } from "../src/lib/capstone.js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
// Tasks and students are private tables, so the public key gets "permission
// denied" on them -- this job has to use the server-only service key. (It
// used the public key before, which meant it could never actually read a task
// and no deadline reminder was ever sent.)
const SUPABASE_ANON_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REMINDER_WINDOW_DAYS = 2;

async function supaGet(table, query) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!r.ok) throw new Error(`${table} fetch failed: ${r.status}`);
  return r.json();
}
// Remembers who was reminded, on the newest copy of the task, and only if nobody (a student handing in)
// saved in between. Otherwise it reads again.
async function rememberReminded(id, ids) {
  const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" };
  for (let i = 0; i < 6; i++) {
    const [now] = await supaGet("tasks", `select=data,updated_at&id=eq.${encodeURIComponent(id)}`);
    if (!now) return;
    const data = { ...now.data, remindedIds: [...new Set([...(now.data.remindedIds || []), ...ids])] };
    const r = await fetch(`${SUPABASE_URL}/rest/v1/tasks?id=eq.${encodeURIComponent(id)}&updated_at=${now.updated_at ? `eq.${encodeURIComponent(now.updated_at)}` : "is.null"}`, { method: "PATCH", headers, body: JSON.stringify({ data, updated_at: new Date().toISOString() }) });
    if (!r.ok) { console.error("task reminder-state save failed", id, r.status, await r.text().catch(() => "")); return; }
    if ((await r.json()).length) return;
  }
}

function formatDeadline(iso) {
  const d = new Date(iso);
  return isNaN(d) ? null : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default async function handler(req, res) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) { res.status(200).json({ skipped: true, reason: "SUPABASE_SERVICE_ROLE_KEY is not set on the hosting site yet, so reminders can't run." }); return; }

  let taskRows, studentRows, courseRows;
  try {
    [taskRows, studentRows, courseRows] = await Promise.all([
      supaGet("tasks", "select=id,data"),
      supaGet("students", "select=id,name,email,cohort_id,enrollments"),
      supaGet("courses", "select=id,data"),
    ]);
  } catch (e) {
    console.error("send-deadline-reminders fetch failed", e);
    res.status(500).json({ error: String(e) });
    return;
  }
  const courseTitleById = Object.fromEntries(courseRows.map((r) => [r.id, r.data?.title]));
  const now = Date.now();

  let sent = 0;
  for (const row of taskRows) {
    const t = row.data || {};
    // A capstone can be due on a different day for each cohort, so the day is worked out per person.
    const remindedIds = new Set(t.remindedIds || []);
    const submissions = t.submissions || {};
    let changed = false;

    for (const row2 of studentRows) {
      const sid = row2.id, who = { id: sid, cohortId: row2.cohort_id, enrollments: row2.enrollments || [] };
      if (!canHandIn(t, who)) continue;
      const due = dueOf(t, who); if (!due) continue;
      const daysLeft = (new Date(due).getTime() - now) / 86400000;
      if (daysLeft <= 0 || daysLeft > REMINDER_WINDOW_DAYS) continue;
      if (submissions[sid]) continue; // already submitted -- nothing to remind about
      if (remindedIds.has(sid)) continue; // already reminded for this deadline
      const s = row2;
      if (!s?.email) continue;

      const result = await sendTemplatedEmail({
        kind: "task-deadline-reminder",
        email: s.email,
        name: s.name,
        taskTitle: t.title,
        courseName: courseTitleById[t.courseId],
        deadlineText: formatDeadline(due),
      });
      if (result.ok) { remindedIds.add(sid); changed = true; sent++; }
      else console.error("deadline reminder send failed", t.title, sid, result.error);
    }

    if (changed) await rememberReminded(row.id, [...remindedIds]);
  }

  res.status(200).json({ ok: true, sent });
}

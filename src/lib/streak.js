// Streaks: a "day" is the student's own calendar day, written 2026-12-22.
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const add = (key, n) => { const [y, m, d] = key.split("-").map(Number); return dayKey(new Date(y, m - 1, d + n)); };
export function streakOf(enrollments, today = dayKey()) {
  const days = new Set((enrollments || []).flatMap((e) => e.activeDays || []));
  const run = (from) => { let n = 0, k = from; while (days.has(k)) { n += 1; k = add(k, -1); } return n; };
  const now = days.has(today) ? run(today) : run(add(today, -1));
  let best = 0; for (const k of days) if (!days.has(add(k, 1))) best = Math.max(best, run(k));
  const [y, m, d] = today.split("-").map(Number); const back = (new Date(y, m - 1, d).getDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => { const k = add(today, i - back); return { key: k, on: days.has(k), today: k === today, future: k > today }; });
  return { now, best, week, doneToday: days.has(today), ever: days.size > 0 };
}

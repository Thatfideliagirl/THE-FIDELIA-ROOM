import { enrolCohort } from "./cohort.js";

// Someone who applied again with a mistyped email becomes a second student. These find and join the two.
const mail = (x) => String(x?.email || "").trim().toLowerCase();
const nameKey = (x) => { const w = String(x?.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean); return w.length > 1 ? w.sort().join(" ") : ""; };
// "Uloma Chisom" and "Uloma Chisom Eze": every name in the shorter one is in the longer one.
const sameName = (x, y) => { const a = nameKey(x).split(" "), b = nameKey(y).split(" "); if (a.length < 2 || b.length < 2) return false; const [s, l] = a.length <= b.length ? [a, b] : [b, a]; return s.every((w) => l.includes(w)); };
export const pairId = (a, b) => [a.id, b.id].sort().join("|");
const age = (s) => Math.min(...(s.enrollments || []).map((e) => Number(String(e.id || "").replace(/\D/g, "")) || Infinity), Infinity);
// [{ a, b, sure }]: a is the older record. sure = the same email; otherwise only the same full name.
export function doubles(students) {
  const out = [];
  for (let i = 0; i < students.length; i++) for (let j = i + 1; j < students.length; j++) {
    const x = students[i], y = students[j], sure = !!mail(x) && mail(x) === mail(y);
    if (!sure && !sameName(x, y)) continue;
    const [a, b] = age(y) < age(x) ? [y, x] : [x, y]; out.push({ a, b, sure });
  }
  return out;
}
// A student with this applicant's name but another email: probably the same person, and one email is mistyped.
export const alike = (applicant, students) => students.some((s) => mail(s) === mail(applicant)) ? null : students.find((s) => sameName(s, applicant)) || null;

// Everything on `drop` goes onto `keep`. The same course on both: the one with more progress stays.
export function joinedCourses(keep, drop) {
  const far = (e) => (e.status === "awaiting-code" ? 0 : 1000) + (e.completedModuleIds || []).length; const list = keep.enrollments.map((e) => ({ ...e, cohortId: enrolCohort(keep, e) }));
  for (const d of drop.enrollments) { const e = { ...d, cohortId: enrolCohort(drop, d) }, i = list.findIndex((x) => x.courseId === e.courseId); if (i < 0) list.push(e); else if (far(e) > far(list[i])) list[i] = e; }
  return list;
}
export function moveInTask(task, from, to) {
  const swap = (l) => l?.includes(from) ? [...new Set(l.map((x) => x === from ? to : x))] : l; const next = { ...task };
  if (task.assigned?.includes(from)) next.assigned = swap(task.assigned);
  if (task.submissions?.[from]) { const { [from]: mine, ...rest } = task.submissions; const both = rest[to]; next.submissions = { ...rest, [to]: !both || (mine.status === "approved" && both.status !== "approved") ? mine : both }; }
  if (Object.values(task.rollout || {}).some((r) => r.only?.includes(from) || r.toldIds?.includes(from))) next.rollout = Object.fromEntries(Object.entries(task.rollout).map(([k, r]) => [k, { ...r, ...(r.only ? { only: swap(r.only) } : {}), ...(r.toldIds ? { toldIds: swap(r.toldIds) } : {}) }]));
  return next;
}
export const inTask = (t, id) => !!(t.assigned?.includes(id) || t.submissions?.[id] || Object.values(t.rollout || {}).some((r) => r.only?.includes(id) || r.toldIds?.includes(id)));

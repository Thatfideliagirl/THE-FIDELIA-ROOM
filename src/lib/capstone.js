import { enrolCohort } from "./cohort.js";

// A course's capstone is kept with the tasks (isCapstone), so scores, Submissions, the Gradebook and the
// certificate all already know about it. What is extra:
//   rollout: { [cohortId]: { on, dueAt, only, opened, toldAt, told } }  which cohorts can hand it in, who in them, by when
//   more:    [{ id, title, description, files }]          further tasks inside the same capstone (a post task)
//   requiredLinks[].part                                  which of those tasks a link belongs to ("" = the first)
// Someone Fidelia adds by name is in `assigned`, exactly like any other task.
export const PASS = 80;
export const courseCapstone = (tasks, courseId) => (tasks || []).find((t) => t.isCapstone && t.courseId === courseId) || null;
const seatOf = (task, student) => (student?.enrollments || []).find((e) => e.courseId === task.courseId && e.status !== "awaiting-code" && task.rollout?.[enrolCohort(student, e)]);
const roomOf = (task, student) => { const e = seatOf(task, student); return e ? task.rollout[enrolCohort(student, e)] : null; };
// `only` is the list of people she ticked in that cohort. No list = everyone, and whoever joins later.
const chosen = (r, student) => !!r && (!r.only || r.only.includes(student.id));
export const byName = (task, student) => (task?.assigned || []).includes(student?.id);
// Can they hand it in now? On = yes. Off = they still see it, but can't hand it in.
// (Someone she sent it back to can always fix it and send it again.)
export function canHandIn(task, student) {
  if (byName(task, student)) return true;
  if (!task?.isCapstone || !student) return false;
  const r = roomOf(task, student);
  return (!!r?.on && chosen(r, student)) || task.submissions?.[student.id]?.status === "waiting on student";
}
// Is this task meant for this student? (For a capstone: do they see it, even if handing in is off?)
export function onTask(task, student) {
  if (canHandIn(task, student)) return true;
  if (!task?.isCapstone || !student) return false;
  const r = roomOf(task, student);
  return !!task.submissions?.[student.id] || (!!r?.opened && chosen(r, student));
}
export function dueOf(task, student) {
  if (task?.isCapstone && student) { const r = roomOf(task, student); if (r?.on && chosen(r, student)) return r.dueAt || null; }
  return task?.deadlineAt || null;
}
export const partsOf = (task) => [{ id: "", title: task.title, description: task.description, files: task.files }, ...(task.more || [])].map((p) => ({ ...p, links: (task.requiredLinks || []).map((r, i) => ({ ...r, i })).filter((r) => (r.part || "") === p.id) }));
// Links were added, removed or moved after people handed in: every answer and score follows its own link.
// `rows` are the new links; row.from is where that link used to be (undefined = new).
export function moveAnswers(submissions, rows) {
  if (rows.every((r, i) => r.from === i)) return submissions;
  return Object.fromEntries(Object.entries(submissions || {}).map(([sid, sub]) => {
    if (!sub.links) return [sid, sub]; const links = {}, linkGrades = {};
    rows.forEach((r, i) => { if (r.from !== undefined) { if (sub.links[r.from] !== undefined) links[i] = sub.links[r.from]; if (sub.linkGrades?.[r.from]) linkGrades[i] = sub.linkGrades[r.from]; } else if (sub.status === "approved") linkGrades[i] = { decision: "approved", score: 0, feedback: "", late: true }; });
    const { draft, ...rest } = sub; return [sid, { ...rest, links, linkGrades }];
  }));
}
export const dayName = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });

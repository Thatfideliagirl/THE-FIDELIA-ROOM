// A person can take one course in one cohort and another course in the next one, so the cohort
// belongs to each course they are taking (enrollment.cohortId). Anyone from before this existed
// has it only on their profile (student.cohortId), which is used whenever a course has none.
export const enrolCohort = (student, e) => e?.cohortId || student?.cohortId || null;
export const courseCohort = (student, courseId) => { const e = (student?.enrollments || []).find((x) => x.courseId === courseId); return e ? enrolCohort(student, e) : student?.cohortId || null; };
export function cohortIdsOf(student) {
  const l = student?.enrollments || [];
  return [...new Set((l.length ? l.map((e) => enrolCohort(student, e)) : [student?.cohortId]).filter(Boolean))];
}
// In this cohort (and, if a course is given, taking that course in it).
export function inCohort(student, cohortId, courseId = "all") {
  if (!courseId || courseId === "all") return cohortIdsOf(student).includes(cohortId);
  return (student?.enrollments || []).some((e) => e.courseId === courseId && enrolCohort(student, e) === cohortId);
}
export const cohortName = (cohorts, id) => (cohorts || []).find((c) => c.id === id)?.name || "";
export const cohortNames = (cohorts, student) => cohortIdsOf(student).map((id) => cohortName(cohorts, id)).filter(Boolean).join(", ");
// Moves chosen courses to another cohort. Every other course first gets its own cohort written
// down, so changing the profile's cohort can never drag them along.
export function moveCourses(student, enrollmentIds, cohortId) {
  const enrollments = student.enrollments.map((e) => ({ ...e, cohortId: enrollmentIds.includes(e.id) ? cohortId : enrolCohort(student, e) }));
  return { ...student, enrollments, cohortId: enrollments.some((e) => e.cohortId === student.cohortId) ? student.cohortId : cohortId };
}
// The cohort someone joining these courses now most likely belongs to: the newest one that offers them all.
export function likelyCohort(cohorts, courseIds, now = Date.now()) {
  const l = (cohorts || []).filter((c) => courseIds.every((id) => (c.courseIds || []).includes(id)));
  const open = l.filter((c) => !c.endDate || new Date(`${c.endDate}T23:59:59`).getTime() >= now);
  return [...(open.length ? open : l)].sort((a, b) => String(b.startDate || "").localeCompare(String(a.startDate || "")))[0] || null;
}

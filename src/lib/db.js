import { mergeChange } from "./merge.js";
import { supabase } from "./supabaseClient.js";

const applicantOut = (a) => ({
  id: a.id, name: a.name, email: a.email, phone: a.phone,
  courseId: a.course_id, cohortId: a.cohort_id, studentRef: a.student_ref,
  answers: a.answers || [], status: a.status, authUserId: a.auth_user_id,
  // Already written by Postgres on every insert and already used to order
  // this list -- just never handed to the UI before now.
  createdAt: a.created_at,
  // Payment step (see supabase-payments-waitlist.sql). All empty until a coupon/receipt is used.
  couponCode: a.coupon_code || null, discountPercent: a.discount_percent ?? null, amountDue: a.amount_due ?? null,
  receiptUrl: a.receipt_url || null, receiptName: a.receipt_name || null, receiptAt: a.receipt_at || null,
  openedAt: a.opened_at || null,
});
const applicantIn = (a) => ({
  name: a.name, email: a.email, phone: a.phone || null,
  course_id: a.courseId, cohort_id: a.cohortId || null, student_ref: a.studentRef || null,
  answers: a.answers || [], status: a.status || "pending", auth_user_id: a.authUserId || null,
});

const studentOut = (s) => ({
  id: s.id, studentId: s.student_code, name: s.name, email: s.email, cohortId: s.cohort_id,
  photo: s.photo_url ? { name: "photo", dataUrl: s.photo_url } : null, bio: s.bio || "",
  socialLinks: s.social_links || [],
  seenTour: s.seen_tour, accountStatus: s.account_status, authUserId: s.auth_user_id,
  enrollments: s.enrollments || [],
});
const studentIn = (s) => ({
  student_code: s.studentId, name: s.name, email: s.email, cohort_id: s.cohortId || null,
  photo_url: s.photo?.dataUrl || null, bio: s.bio || "",
  social_links: s.socialLinks || [],
  seen_tour: !!s.seenTour, account_status: s.accountStatus || "active", auth_user_id: s.authUserId || null,
  enrollments: s.enrollments || [],
});

const resourceOut = (r) => ({
  id: r.id, courseId: r.course_id, cohortId: r.cohort_id, folder: r.folder, title: r.title, description: r.description || "",
  type: r.type, kind: r.kind, url: r.url || "", file: r.file_url ? { name: r.title, dataUrl: r.file_url } : null,
  visibility: r.visibility, isPublic: r.is_public,
});
const resourceIn = (r) => ({
  course_id: r.courseId || null, cohort_id: r.cohortId || null, folder: r.folder, title: r.title, description: r.description || "",
  type: r.type, kind: r.kind || "link", url: r.url || null, file_url: r.file?.dataUrl || null,
  visibility: r.visibility || "course", is_public: !!r.isPublic,
});

export async function fetchResources() {
  const { data, error } = await supabase.from("resources").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return (data || []).map(resourceOut);
}
export async function insertResource(resource) {
  const { data, error } = await supabase.from("resources").insert(resourceIn(resource)).select().single();
  if (error) throw error;
  return resourceOut(data);
}
export async function updateResource(id, resource) {
  const { data, error } = await supabase.from("resources").update(resourceIn(resource)).eq("id", id).select().single();
  if (error) throw error;
  return resourceOut(data);
}
export async function deleteResource(id) {
  const { error } = await supabase.from("resources").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchApplicants() {
  const { data, error } = await supabase.from("applicants").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return (data || []).map(applicantOut);
}
export async function insertApplicant(applicant) {
  const { data, error } = await supabase.from("applicants").insert(applicantIn(applicant)).select().single();
  if (error) throw error;
  return applicantOut(data);
}
// Writes back the applicant's whole current shape (status, studentRef, etc.) --
// simpler than tracking sparse patches, and fine for a single-admin app.
export async function updateApplicant(id, applicant) {
  const { status, studentRef } = applicant;
  const { data, error } = await supabase.from("applicants").update({ status, student_ref: studentRef || null }).eq("id", id).select().single();
  if (error) throw error;
  return applicantOut(data);
}
// Used when Fidelia picks which "reviewed" email to send: the choice is kept as a small
// marker inside the application's answers (see lib/payments.js), so no database change is needed.
export async function setApplicantAnswers(id, answers) {
  const { error } = await supabase.from("applicants").update({ answers }).eq("id", id);
  if (error) throw error;
}
export async function deleteApplicant(id) {
  const { error } = await supabase.from("applicants").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchStudents() {
  const { data, error } = await supabase.from("students").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return (data || []).map(studentOut);
}
export async function insertStudent(student) {
  const { data, error } = await supabase.from("students").insert(studentIn(student)).select().single();
  if (error) throw error;
  return studentOut(data);
}
function studentColumns(s) {
  return { name: s.name, email: s.email, student_code: s.studentId, cohort_id: s.cohortId || null, account_status: s.accountStatus, seen_tour: !!s.seenTour, photo_url: s.photo?.dataUrl || null, bio: s.bio || "", social_links: s.socialLinks || [], enrollments: s.enrollments || [] };
}
// Only the columns that actually differ from `before` are written. Writing
// the whole row meant whoever saved held an older copy of everything else --
// the admin approving a quick check would quietly put back the photo/bio the
// student had just replaced, and vice versa. name/email/student_code are
// still gated by the database's protect_student_identity trigger.
export async function updateStudent(id, student, before) {
  const next = studentColumns(student);
  let dbPatch = next;
  if (before) {
    const prev = studentColumns(before);
    dbPatch = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(prev[k])));
    if (Object.keys(dbPatch).length === 0) return student;
    // A phone that slept may hold an old copy of their courses: lay only the change over the newest one.
    if (dbPatch.enrollments) { const { data: now, error: e } = await supabase.from("students").select("enrollments").eq("id", id).maybeSingle(); if (e) throw e; if (Array.isArray(now?.enrollments)) dbPatch.enrollments = mergeChange({ l: now.enrollments }, { l: prev.enrollments || [] }, { l: next.enrollments || [] }).l; }
  }
  const { data, error } = await supabase.from("students").update(dbPatch).eq("id", id).select().single();
  if (error) throw error;
  return studentOut(data);
}
// Only removes the students row -- their login account itself isn't touched
// (deleting an auth user needs the service-role key, which never belongs in
// this app's own code). Any applicant row that referenced them auto-clears
// that reference at the database level rather than breaking.
export async function deleteStudent(id) {
  const { error } = await supabase.from("students").delete().eq("id", id);
  if (error) throw error;
}

// Courses are stored as one opaque jsonb blob per row (keyed by the app's
// own string id, e.g. "va") rather than a normalized schema -- the shape
// (nested modules, quizzes, meetings) already lives in this exact form
// throughout the app, so this is just giving that same object a place to
// persist instead of reinventing it as columns.
// modules/applicationQuestions default to [] before the real data spreads
// over them -- dozens of places across the app read course.modules.* or
// course.applicationQuestions.* directly with no fallback of their own
// (matching how a real course, created through the app, always has both).
// A course missing either one -- from before this default existed, or
// touched some other way -- would otherwise crash whatever screen reads
// it, exactly like the applicationQuestions gap that broke Accept.
const courseOut = (row) => ({ id: row.id, modules: [], applicationQuestions: [], ...row.data });
export async function fetchCourses() {
  const { data, error } = await supabase.from("courses").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return (data || []).map(courseOut);
}
export async function upsertCourse(course) {
  const { id, ...rest } = course;
  const { data, error } = await supabase.from("courses").upsert({ id, data: rest, updated_at: new Date().toISOString() }).select().single();
  if (error) throw error;
  return courseOut(data);
}
export async function deleteCourse(id) {
  const { error } = await supabase.from("courses").delete().eq("id", id);
  if (error) throw error;
}

// Cohorts follow the same opaque-jsonb-blob pattern as courses.
// Same reasoning as courseOut above -- courseIds/unlockedCourseIds get read
// with .map/.includes directly (no per-call-site fallback) in several
// places, so a cohort missing either would crash rather than just show
// nothing.
const cohortOut = (row) => ({ id: row.id, courseIds: [], unlockedCourseIds: [], ...row.data });
export async function fetchCohorts() {
  const { data, error } = await supabase.from("cohorts").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return (data || []).map(cohortOut);
}
export async function upsertCohort(cohort) {
  const { id, ...rest } = cohort;
  const { data, error } = await supabase.from("cohorts").upsert({ id, data: rest, updated_at: new Date().toISOString() }).select().single();
  if (error) throw error;
  return cohortOut(data);
}
export async function deleteCohort(id) {
  const { error } = await supabase.from("cohorts").delete().eq("id", id);
  if (error) throw error;
}

// Testimonials, FAQs, notices, tasks, and community posts all follow the
// same opaque-jsonb-blob-per-row shape as courses/cohorts above -- each is
// just a flat list of small objects the UI already treats as plain data,
// so this reuses that exact pattern instead of inventing five new ones.
const blobOut = (row) => ({ id: row.id, ...row.data });
// Ordering by created_at alone left the order undefined (and inconsistent
// between browsers/devices) whenever two or more rows shared the exact same
// timestamp -- which several rows inserted by one SQL statement always do,
// e.g. restoring the original testimonials/FAQs tonight. id is added as a
// tiebreaker purely to make ties resolve the same way everywhere, every time.
async function fetchBlobs(table) {
  const { data, error } = await supabase.from(table).select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return (data || []).map(blobOut);
}
// Changes one saved item safely: read the newest copy, change it, and save only if nobody else saved in between
// (otherwise do it again on the newer copy). null = it no longer exists.
export async function changeBlob(table, id, fn) {
  for (let i = 0, lost = 0; ; i++) {
    let err = null;
    try {
      const { data: row, error } = await supabase.from(table).select("*").eq("id", String(id)).maybeSingle();
      if (error) throw error; if (!row) return null;
      const now = blobOut(row), next = fn(now); if (next === now) return now;
      const { id: _id, ...rest } = next; let q = supabase.from(table).update({ data: rest, updated_at: new Date().toISOString() }).eq("id", String(id));
      q = row.updated_at ? q.eq("updated_at", row.updated_at) : q.is("updated_at", null);
      const { data, error: e2 } = await q.select(); if (e2) throw e2;
      if (data?.length) return blobOut(data[0]);
    } catch (e) { err = e; if (++lost > 2) throw e; }
    if (i > 25) throw err || new Error("Too many people are saving at once.");
    await new Promise((r) => setTimeout(r, err ? 900 * lost : 60 + Math.random() * 60 * Math.min(i + 2, 10)));
  }
}
// Saves an edit made on a screen that may be a little behind: only what changed is written.
const saveBlobChange = (table, item, before) => before ? changeBlob(table, item.id, (now) => mergeChange(now, before, item)) : upsertBlob(table, item);
async function upsertBlob(table, item) {
  const { id, ...rest } = item;
  const { data, error } = await supabase.from(table).upsert({ id: String(id), data: rest, updated_at: new Date().toISOString() }).select().single();
  if (error) throw error;
  return blobOut(data);
}
async function deleteBlob(table, id) {
  const { error } = await supabase.from(table).delete().eq("id", String(id));
  if (error) throw error;
}

export async function fetchTestimonials() { return fetchBlobs("testimonials"); }
export async function upsertTestimonial(t) { return upsertBlob("testimonials", t); }
export async function deleteTestimonial(id) { return deleteBlob("testimonials", id); }

export async function fetchFaqs() { return fetchBlobs("faqs"); }
export async function upsertFaq(f) { return upsertBlob("faqs", f); }
export async function deleteFaq(id) { return deleteBlob("faqs", id); }

export async function fetchNotices() { return fetchBlobs("notices"); }
export async function upsertNotice(n, before) { return saveBlobChange("notices", n, before); }

export async function fetchTasks() { return fetchBlobs("tasks"); }
export async function upsertTask(t, before) { return saveBlobChange("tasks", t, before); }
export const changeTask = (id, fn) => changeBlob("tasks", id, fn);
export async function deleteTask(id) { return deleteBlob("tasks", id); }

export async function fetchCommunityPosts() { return fetchBlobs("community_posts"); }
export async function upsertCommunityPost(p, before) { return saveBlobChange("community_posts", p, before); }

// Direct messages are the one exception to the blob shape above -- a
// thread is an ever-growing list of individual messages, not a single
// object to replace wholesale, so each message is its own row keyed by
// its thread (pairKey(a, b) from lib/data.js), and reads are grouped back
// into the same { [threadKey]: [...messages] } shape the UI already uses.
export async function fetchDirectMessages() {
  const { data, error } = await supabase.from("direct_messages").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  const grouped = {};
  (data || []).forEach((row) => { (grouped[row.thread_key] ||= []).push({ from: row.from_id, text: row.text, at: row.created_at ? new Date(row.created_at).getTime() : undefined }); });
  return grouped;
}
export async function insertDirectMessage({ threadKey, from, text }) {
  const { error } = await supabase.from("direct_messages").insert({ thread_key: threadKey, from_id: String(from), text });
  if (error) throw error;
}

// Which notification IDs this signed-in person has already dismissed, and
// which ones they've deliberately cleared out of the list entirely -- one
// shared row per person covers both their admin-side and student-side
// notifications, since the two sides' IDs are prefixed differently and
// never collide.
export async function fetchNotifSeen(viewerKey) {
  const { data, error } = await supabase.from("notif_seen").select("seen_ids, cleared_ids").eq("viewer_key", viewerKey).maybeSingle();
  if (error) throw error;
  return { seenIds: data?.seen_ids || [], clearedIds: data?.cleared_ids || [] };
}
export async function saveNotifSeen(viewerKey, seenIds, clearedIds) {
  const { error } = await supabase.from("notif_seen").upsert({ viewer_key: viewerKey, seen_ids: seenIds, cleared_ids: clearedIds, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// Branding and the admin's own profile are both single-object, single-admin
// settings -- one row in site_settings covers both rather than two tables.
export async function fetchSettings() {
  const { data, error } = await supabase.from("site_settings").select("*").eq("id", "main").maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { brand: data.brand, adminProfile: data.admin_profile };
}
// Pass only the half that changed, so saving branding can never put back an
// older copy of the admin profile (photo, bio) that this tab happened to be
// holding, and vice versa. It has to be an UPDATE of the existing row, not
// an upsert: both columns are NOT NULL, and an upsert checks that on the
// would-be new row before it ever notices the row exists.
export async function updateSettings({ brand, adminProfile }) {
  const patch = { updated_at: new Date().toISOString() };
  if (brand !== undefined) patch.brand = brand;
  if (adminProfile !== undefined) patch.admin_profile = adminProfile;
  const { data, error } = await supabase.from("site_settings").update(patch).eq("id", "main").select("id");
  if (error) throw error;
  if (data?.length) return;
  // No row yet (a brand-new project): create it with both halves filled in.
  const { error: insertError } = await supabase.from("site_settings").insert({
    id: "main", brand: brand ?? {}, admin_profile: adminProfile ?? { name: "Fidelia Joseph", photo: null, bio: "" }, updated_at: patch.updated_at,
  });
  if (insertError) throw insertError;
}

// Notes that a student opened a lesson today (for their streak and "continue where you stopped").
// Reads the newest copy of their enrollments first and adds only these two small facts to the one
// course, so it can't undo an approval or progress saved a moment ago from somewhere else.
export async function recordLearning(studentId, enrollmentId, { day, moduleId }) {
  const { data, error } = await supabase.from("students").select("enrollments").eq("id", studentId).single();
  if (error) throw error;
  const list = data?.enrollments;
  const e = Array.isArray(list) ? list.find((x) => x.id === enrollmentId) : null;
  if (!e) return null;
  const days = Array.isArray(e.activeDays) ? e.activeDays : [];
  const facts = { lastModuleId: moduleId, activeDays: days.includes(day) ? days : [...days, day].slice(-400) };
  if (days.includes(day) && e.lastModuleId === moduleId) return facts;
  const next = list.map((x) => x !== e ? x : { ...x, ...facts });
  const { error: err } = await supabase.from("students").update({ enrollments: next }).eq("id", studentId);
  if (err) throw err;
  return facts;
}

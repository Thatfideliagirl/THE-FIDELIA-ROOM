import { supabase } from "./supabaseClient.js";

// Attendance lives in the same private "forms" store as waitlists and testimonials (so no database change):
//  - the LINK row (kind "attendance") is what a student's phone reads, and only while attendance is open.
//    It holds the course, the cohort, today's class and the student numbers. Never names. `wait` are the
//    numbers of people who haven't used their access code: they are asked to use it before they can mark.
//    `wait` are the numbers of people who haven't used their access code: they can mark, and their
//    marks are kept, but their names join the sheet only after the code is used.
//  - the BOOK row (kind "attendance-book") is always private to Fidelia: every class date and her own corrections.
//  - each student who marks is one entry on the link row, one per class.
export const LINK_PREFIX = "class--";
export const isAttendance = (w) => /^attendance/.test(w?.kind || "");
export const classLink = (id) => `${window.location.origin}/?class=${id}`;
const slug = (s) => String(s || "").toLowerCase().replace(/\bcohort\b/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const initials = (s) => String(s || "").split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0]).join("").toLowerCase();
export const newLinkId = (cohort, course) => `${LINK_PREFIX}${[slug(cohort).slice(0, 18), initials(course).slice(0, 6), Math.random().toString(36).slice(2, 6)].filter(Boolean).join("-")}`;
const row = (r) => r && { id: r.id, ...(r.data || {}) };
async function getRow(id) { const { data, error } = await supabase.from("waitlists").select("*").eq("id", id).maybeSingle(); if (error) throw error; return row(data); }
async function putRow({ id, ...data }) {
  for (let i = 0; ; i++) { // saving the same thing twice is harmless, so try again when the connection drops
    const { error } = await supabase.from("waitlists").upsert({ id, data, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (!error) return; if (i >= 2) throw error; await new Promise((r) => setTimeout(r, 700 * (i + 1)));
  }
}

// ---- numbers: "27", "027", "2026/27", "fj 2026 027" and "FJ/2026/027" all mean the same student.
const parts = (s) => String(s || "").split(/\D+/).filter(Boolean); const bare = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export function matchNumber(typed, ids) {
  const exact = ids.filter((id) => bare(id) === bare(typed)); if (exact.length) return exact;
  const t = parts(typed); if (!t.length) return []; const n = Number(t.at(-1)), y = t.length > 1 ? t.at(-2) : "";
  return ids.filter((id) => { const p = parts(id); return Number(p.at(-1)) === n && (!y || p.at(-2) === y || String(p.at(-2) || "").slice(2) === y); });
}

// ---- what a student's phone does
export async function fetchOpenClass(id) { const w = await getRow(id); return w?.kind === "attendance" && w.active ? w : null; }
// The link says who is still to use their code, but it may be a little behind. Someone signed in on this
// phone can read their own record, so a code used a minute ago counts straight away. Nobody can read anyone else's.
export async function justUsedCode(w, no) {
  try { const { data } = await supabase.from("students").select("student_code,enrollments").eq("student_code", no).maybeSingle(); return data?.student_code === no && (data.enrollments || []).some((e) => e.courseId === w.courseId && e.status !== "awaiting-code"); } catch { return false; }
}
export const isOver = (c, now = Date.now()) => !!c?.session?.closeAt && now > new Date(c.session.closeAt).getTime();
const keyFor = (session, no) => `${session}.${bare(no).toLowerCase()}@attendance.fjroom.com`;
export async function markPresent(linkId, session, no) {
  for (let i = 0; ; i++) {
    const { data, error } = await supabase.rpc("submit_waitlist", { p_waitlist_id: linkId, p_name: no, p_email: keyFor(session, no), p_answers: { kind: "attendance", session, no } });
    if (!error) return data?.ok ? { ok: true, already: !!data.already, retried: i > 0 } : { ok: false, closed: data?.reason === "closed" };
    if (i >= 2) { console.error("attendance", error); return { ok: false }; } // marking twice is harmless, so a dropped connection is simply tried again
    await new Promise((r) => setTimeout(r, 900 * (i + 1)));
  }
}

// ---- Fidelia's side
export const bookId = (cohortId, courseId) => `book--${cohortId}--${courseId}`;
export const fetchBook = (cohortId, courseId) => getRow(bookId(cohortId, courseId));
// `since` = only the newest marks, so a long course with many classes stays as quick as the first week.
export async function fetchMarks(linkId, since = "") {
  const all = new Map();
  for (let from = 0; ; from += 1000) {
    let ask = supabase.from("waitlist_entries").select("id,name,answers,created_at").eq("waitlist_id", linkId); if (since) ask = ask.gte("created_at", since);
    const { data, error } = await ask.order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error; for (const e of data || []) all.set(e.id, e); if ((data || []).length < 1000) return [...all.values()];
  }
}
// Every change is made on the newest saved copy, one after another, so her phone and laptop can't undo each other.
let queue = Promise.resolve();
export function changeBook(seed, fn) {
  const job = queue.then(async () => { const now = (await getRow(seed.id)) || seed; const next = fn(now); await putRow(next); return next; });
  queue = job.catch(() => {}); return job;
}
export const freshBook = (cohort, course) => ({ id: bookId(cohort.id, course.id), kind: "attendance-book", active: false, cohortId: cohort.id, courseId: course.id, linkId: newLinkId(cohort.name, course.title), sessions: [], fixes: {}, closeAfter: 60 });
export const publishLink = (book, { cohort, course, ids, wait = [], open }) => { const s = book.sessions.at(-1); return putRow({ id: book.linkId, kind: "attendance", active: !!open, showOnLanding: false, title: course.title, courseId: course.id, cohort: cohort.name, session: open && s ? { id: s.id, at: s.at, closeAt: s.windows.at(-1)?.to || null } : null, ids: open ? ids : [], wait: open ? wait : [] }); };

const dayOf = (t) => new Date(t).toDateString();
export const openWindow = (s, now = Date.now()) => { const w = s?.windows?.at(-1); return !!w && (!w.to || new Date(w.to).getTime() > now); };
// Opening on a new day adds a new date. Opening again on the same day carries on with that day, unless she asks for a second class.
export function openToday(book, { second = false, now = Date.now() } = {}) {
  const w = { from: new Date(now).toISOString(), to: book.closeAfter ? new Date(now + book.closeAfter * 60000).toISOString() : null };
  const todays = book.sessions.filter((s) => dayOf(s.at) === dayOf(now)).at(-1);
  if (todays && !second) return { ...book, sessions: [...book.sessions.filter((s) => s.id !== todays.id), { ...todays, windows: [...(todays.windows || []), w] }] };
  return { ...book, sessions: [...closeNow(book, now).sessions, { id: `s${now.toString(36)}`, at: new Date(now).toISOString(), windows: [w] }] };
}
export function closeNow(book, now = Date.now()) { return { ...book, sessions: book.sessions.map((s) => openWindow(s, now) ? { ...s, windows: s.windows.map((w, i) => i === s.windows.length - 1 ? { ...w, to: new Date(now).toISOString() } : w) } : s) }; }
export const inOrder = (sessions) => [...sessions].sort((a, b) => String(a.at).localeCompare(String(b.at)));
// P = present, A = absent, "" = still open and not marked, "-" = joined the course after that class.
export function markOf({ session, student, joined, hits, fixes, now = Date.now() }) {
  const fix = fixes?.[session.id]?.[student]; if (fix) return fix;
  const at = hits.get(`${session.id}|${bare(student)}`);
  // A minute's grace: whoever pressed the button just as it closed still counts.
  if (at && (session.windows || []).some((w) => !w.to || at <= new Date(w.to).getTime() + 60000)) return "P";
  if (openWindow(session, now)) return "";
  if (joined && new Date(joined).setHours(0, 0, 0, 0) > new Date(session.at).setHours(0, 0, 0, 0)) return "-";
  return "A";
}
export const hitsOf = (marks) => new Map(marks.map((m) => [`${m.answers?.session}|${bare(m.answers?.no || m.name)}`, new Date(m.created_at).getTime()]));

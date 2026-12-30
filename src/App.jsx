import { enrolCohort, moveCourses } from "./lib/cohort.js";
import React, { useState, useEffect, useRef } from "react";
import { moveDataUrlToStorage } from "./lib/imageCompress.js";
import { noticePlain, FONT_STYLE, genCode, nextStudentId, noticeReaches, meetingBellItems, courseEligibility } from "./lib/data.js";
import {
  CoursesIndex, CourseDetail, ResourcesPage, TestimonialsPage, ApplicationForm,
  SignInScreen, InReviewScreen, CodeRedeemScreen, LogoMark, Field, ResourceDetail,
} from "./components.jsx";
// Loaded on demand instead of bundled into the initial page -- these two
// screens (the student dashboard and the full admin panel) are by far the
// heaviest code in the app, and a first-time visitor just landing on the
// marketing site or applying never needs either. Splitting them into their
// own chunks means that visitor's first load only pays for components.jsx.
const MyCourses = lazyPage(() => import("./student.jsx").then((m) => ({ default: m.MyCourses })));
const TestimonialFormPage = lazyPage(() => import("./testimonialForm.jsx"));
const ClassPage = lazyPage(() => import("./classPage.jsx"));
const AdminDashboard = lazyPage(() => import("./admin.jsx").then((m) => ({ default: m.AdminDashboard })));
import { lazyPage } from "./safe.jsx";
import { inTask, joinedCourses, moveInTask } from "./lib/samePerson.js";
import { canHandIn, dueOf, onTask } from "./lib/capstone.js";
import { supabase } from "./lib/supabaseClient.js";
import { signIn, signOut, signUpApplicant, sendPasswordReset, isAdminEmail } from "./lib/auth.js";
import { recordLearning, fetchApplicants, insertApplicant, updateApplicant, deleteApplicant, fetchStudents, insertStudent, updateStudent, deleteStudent, fetchResources, insertResource, updateResource, deleteResource, fetchCourses, upsertCourse, deleteCourse, fetchCohorts, upsertCohort, deleteCohort, fetchSettings, updateSettings, fetchTestimonials, upsertTestimonial, deleteTestimonial, fetchFaqs, upsertFaq, deleteFaq, fetchNotices, upsertNotice, fetchTasks, upsertTask, changeTask, deleteTask, fetchCommunityPosts, upsertCommunityPost, fetchDirectMessages, insertDirectMessage, fetchNotifSeen, saveNotifSeen } from "./lib/db.js";
import { fetchFreeResourceEmails } from "./lib/leads.js";
import { PaymentPage } from "./payment.jsx";
import { WaitlistPage, WaitlistBanner } from "./waitlist.jsx";
import { fetchWaitlists, fetchWaitlistEntries } from "./lib/waitlist.js";
import { isTestimonialForm } from "./lib/testimonialForms.js";
import { LoadRing } from "./studentHome.jsx";
import { Landing } from "./landing.jsx";
import { brandAccent } from "./lib/theme.js";
import { isCouponApplicant } from "./lib/payments.js";
import { sendWelcomeEmail, sendAcceptanceEmail, logSignupBranch, notifyAdminMessageReceived, sendMessageReceivedEmail } from "./lib/email.js";
import { checkTeamInvite, signUpTeamMember, getMyTeamAccess, logActivity } from "./lib/team.js";

// Captured the instant this module evaluates -- before Supabase's own client
// (imported above) gets any chance to run its background session-detection
// and silently strip these tokens from the URL. Reading this later, e.g.
// inside a useEffect, races that background work and loses often enough to
// be the actual bug: the tokens are gone by the time React's first effect
// runs, so a recovery link falls through to a normal sign-in instead of the
// reset-password screen.
// The reset email links to ?reset=<token>. Opening that page uses nothing up (double taps and email apps that
// open links to check them are harmless); the token is only used when the new password is saved.
const resetToken = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("reset") : null;
const isRecoveryLink = typeof window !== "undefined" && (!!resetToken || window.location.hash.includes("type=recovery") || window.location.search.includes("type=recovery"));
// A reset/confirmation link that's expired or was already clicked once
// (email links are single-use) redirects here with "error=..." in the URL
// instead of the tokens -- previously this fell through to a plain landing
// page with no explanation, so it looked like the link "just didn't work".
const isExpiredAuthLink = typeof window !== "undefined" && (window.location.hash.includes("error=") || window.location.search.includes("error="));
// The team sign-up link is a fixed "?team=1" address (copyable from the
// admin's Team tab), separate from the normal student sign-up flow, which
// asks course-application questions that don't apply to a teammate.
const isTeamSignupLink = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("team") === "1";
// A single shareable link straight to the public Resource Library, so it
// can be posted anywhere without pointing at any one person's own copied
// link for a single resource (that's what ?r=<id> is for -- this is the
// whole library page instead).
const classLinkId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("class") : null;
const testimonialLinkId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("testimonial") : null;
const waitlistLinkId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("waitlist") : null;
const courseLinkId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("course") : null;
const applyLinkId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("apply") : null;
const isLibraryLink = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("library") === "1";

function cacheBrand(brand) {
  try { localStorage.setItem("fjroom_brand_cache", JSON.stringify(brand)); } catch { /* ignore -- just means the next load won't have a cached color to start from */ }
}

// Brief fallback shown only while the student/admin dashboard chunk is
// still downloading (it's cached after the first time, so this is normally
// a flash rather than a real wait).
function LazyLoadingScreen() {
  return <LoadRing title="Opening your room" line="One moment" />;
}

// An email link that was already used or replaced by a newer one. A fresh one can be asked for right here.
function LinkExpired({ onSend, onSignIn }) {
  const [email, setEmail] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [sent, setSent] = useState(false);
  async function send(e) {
    e.preventDefault(); if (busy) return; const to = email.trim(); if (!/^\S+@\S+\.\S+$/.test(to)) { setErr("Type the email address you use for FJ Room."); return; }
    setBusy(true); setErr(""); const bad = await onSend(to); setBusy(false);
    if (bad) setErr(/rate limit|too many|security purposes/i.test(bad) ? "A link was sent very recently. Wait a few minutes, then try again." : bad === "network" ? "It didn't go through. Check your internet and try again." : `It couldn't be sent: ${bad}`); else setSent(true);
  }
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="reveal in w-full max-w-[440px]"><div className="flex justify-center"><LogoMark height={64} /></div>
        <h1 className="f-display text-[27px] mt-6 mb-3 text-center" style={{ fontWeight: 600 }}>{sent ? "Check your email" : "This link can't be used any more"}</h1>
        {sent ? <p className="text-[16px] leading-relaxed text-center" role="status" style={{ color: "var(--mut)" }}>We sent a new link to <strong style={{ overflowWrap: "anywhere" }}>{email.trim()}</strong>. Open the <strong>newest</strong> email, because the older ones no longer work. Look in Spam or Promotions if you don't see it.</p>
          : <><p className="text-[16px] leading-relaxed mb-6 text-center" style={{ color: "var(--mut)" }}>It was already used, or a newer one was sent after it. Get a new one here.</p>
            <form onSubmit={send} noValidate className="flex flex-col gap-4"><Field label="Your email address" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
              {err && <div role="alert" className="text-[15px]" style={{ color: "var(--bad)" }}>{err}</div>}
              <button type="submit" disabled={busy} className="btn-primary rounded-full text-[16px]" style={{ minHeight: 50 }}>{busy ? "Sending…" : "Send me a new link"}</button></form>
            <p className="text-[15px] leading-relaxed mt-6 text-center" style={{ color: "var(--mut)" }}>Were you confirming your email after signing up? That may already be done. Try signing in.</p></>}
        <button onClick={onSignIn} className="block mx-auto mt-3 text-[15px] accent-text underline underline-offset-4" style={{ minHeight: 44 }}>Go to sign in</button>
      </div>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState(() => (isRecoveryLink ? "resetPassword" : isExpiredAuthLink ? "linkExpired" : isTeamSignupLink ? "teamSignup" : classLinkId ? "classPage" : testimonialLinkId ? "testimonialForm" : waitlistLinkId ? "waitlist" : courseLinkId ? "courseDetail" : applyLinkId ? "signup" : isLibraryLink ? "resources" : "landing"));
  // Waitlist forms that are switched on (the public sees only open ones). A direct link
  // (?waitlist=…) opens that form; the home page banner opens one too.
  const [waitlists, setWaitlists] = useState([]); const [waitlistsLoaded, setWaitlistsLoaded] = useState(false);
  const [activeWaitlistId, setActiveWaitlistId] = useState(waitlistLinkId);
  const [adminWaitlists, setAdminWaitlists] = useState([]); const [waitlistEntries, setWaitlistEntries] = useState([]);
  useEffect(() => { fetchWaitlists().then(setWaitlists).catch(() => {}).finally(() => setWaitlistsLoaded(true)); }, []);
  // Switching "page" swaps which screen renders, but the browser itself
  // never navigates (no new URL, no real page load), so it has no reason
  // to reset scroll on its own -- without this, opening a new screen from
  // partway down a long one (e.g. clicking Resources after scrolling the
  // landing page) left you looking at that new screen's own partway-down
  // scroll position, its top content already scrolled past.
  useEffect(() => { window.scrollTo(0, 0); }, [page]);
  const [presetCourseId, setPresetCourseId] = useState(applyLinkId || null);
  const [viewCourseId, setViewCourseId] = useState(courseLinkId || null);
  const [applyingAsExisting, setApplyingAsExisting] = useState(null);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState("");
  // A resource's "copy shareable link" produces a URL like /?r=<id> -- read
  // that on first load so anyone opening a shared link lands directly on
  // that resource, layered over the normal public site behind it (rather
  // than a bare, isolated page), so they see the rest of FJ Room too.
  const [sharedResourceId, setSharedResourceId] = useState(() => new URLSearchParams(window.location.search).get("r"));
  const [leadRows, setLeadRows] = useState([]);
  const [courses, setCourses] = useState([]);
  const [cohorts, setCohorts] = useState([]);
  // These all start empty and get replaced within moments by their real
  // fetch below -- never seed/demo data. Starting from seedX here was a
  // leftover from before the database existed: for that brief window
  // before the real fetch resolves, admin screens were showing sample
  // tasks/students/testimonials that looked exactly like real (if stale
  // or already-deleted) data, which is exactly what made deleted tasks
  // appear to "come back" for a moment on every page load.
  const [students, setStudents] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [resources, setResources] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [community, setCommunity] = useState([]);
  const [notices, setNotices] = useState([]);
  const [directThreads, setDirectThreads] = useState({});
  // Real brand settings (including the chosen accent color) only exist in
  // Supabase, so they can't be known until that fetch below resolves -- on
  // every load, however fast, the page briefly shows this hardcoded
  // default color first and then visibly swaps to the real one.
  // Caching the last-fetched settings in localStorage and reading them
  // back here closes that gap on every visit after the first: the real
  // color is already in `brand` before the first paint, and the fetch
  // below just quietly confirms (or updates) it in the background. A
  // true first-ever visit, with nothing cached yet, still shows this
  // default for a moment -- that part isn't avoidable without a server
  // render.
  const [brand, setBrand] = useState(() => {
    try {
      const cached = localStorage.getItem("fjroom_brand_cache");
      if (cached) return JSON.parse(cached);
    } catch { /* ignore -- fall through to the default below */ }
    return { name: "FJ Room", accent: "#54408F", email: "FJRoomm@gmail.com", whatsapp: "2348135793935", instagram: "VA_WEY_DEY_PAMPER", twitter: "VA_WeyDeyPamper" };
  });
  const [adminProfile, setAdminProfile] = useState({ name: "Fidelia Joseph", photo: null, bio: "" });
  const [activeStudent, setActiveStudent] = useState(null);
  const [activeApplicant, setActiveApplicant] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
  // Set only for a signed-in team member (never the owner) -- their own
  // name/permissions, fetched from their own team_members row. Drives which
  // admin tabs render for them, and whether a "switch to student view" link
  // shows at all (only when they also have a real student enrollment).
  const [teamAccess, setTeamAccess] = useState(null);
  const [teamViewMode, setTeamViewMode] = useState("admin"); // "admin" | "student"
  // The signed-in user's own Supabase auth id -- needed when a team member
  // applies for a course themselves (they already have a login, so that
  // application must link to their existing account, not create a new one).
  const [currentAuthUserId, setCurrentAuthUserId] = useState(null);
  // One shared "already seen" list per signed-in person -- covers both
  // their admin-side and student-side notifications, since the two
  // sides' IDs are prefixed differently (ap-/sub-/mod- vs assigned-/
  // grade-/cert-) and never collide. Persisted per person (see
  // fetchNotifSeen/syncNotifSeen below) so it survives a refresh or
  // signing in on another device, instead of resetting every reload.
  const [notifSeen, setNotifSeen] = useState([]);
  // Separate from notifSeen -- "seen" just removes the red dot and keeps the
  // notification listed; "cleared" is a deliberate action that drops it from
  // the list entirely, until whatever caused it happens again (a fresh id).
  const [notifCleared, setNotifCleared] = useState([]);
  // Re-renders once a minute so a "starting soon" alert appears (and counts down) on its own.
  const [, setMinuteTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setMinuteTick((n) => n + 1), 60000); return () => clearInterval(i); }, []);
  function syncNotifSeen(updater) {
    setNotifSeen((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (currentAuthUserId) saveNotifSeen(currentAuthUserId, next, notifCleared).catch(reportSaveError("saveNotifSeen failed"));
      return next;
    });
  }
  function syncNotifCleared(updater) {
    setNotifCleared((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (currentAuthUserId) saveNotifSeen(currentAuthUserId, notifSeen, next).catch(reportSaveError("saveNotifSeen failed"));
      return next;
    });
  }
  useEffect(() => {
    if (!currentAuthUserId) { setNotifSeen([]); setNotifCleared([]); return; }
    fetchNotifSeen(currentAuthUserId).then(({ seenIds, clearedIds }) => { setNotifSeen(seenIds); setNotifCleared(clearedIds); }).catch((e) => console.error("fetchNotifSeen failed", e));
  }, [currentAuthUserId]);

  useEffect(() => { const el = document.createElement("style"); el.innerHTML = FONT_STYLE; document.head.appendChild(el); return () => document.head.removeChild(el); }, []);

  // Real accounts (Phase 1): applicants + students live in Supabase now, guarded
  // by real login. These wrapped setters keep every existing setStudents/
  // setApplicants call site in student.jsx/admin.jsx working unchanged --
  // whatever record actually changed (a new object reference, from the usual
  // `.map(x => x.id !== id ? x : {...x, ...})` pattern) gets written back to
  // Supabase in the background. Everything else (courses, cohorts, tasks,
  // community, notices, chat) is still local/mock -- that's the rest of Phase 2.
  //
  // These background writes have no UI of their own to show a failure in --
  // callers just call setX and move on. saveError/reportSaveError gives every
  // sync wrapper below a single shared place to surface "that didn't actually
  // save" instead of only logging to a console nobody's watching.
  const [saveError, setSaveError] = useState("");
  // The red save warning clears itself after a while so it never lingers over the page.
  useEffect(() => { if (!saveError) return; const t = setTimeout(() => setSaveError(""), 15000); return () => clearTimeout(t); }, [saveError]);
  // Showing only a generic "check your connection" message hid the real
  // cause for every one of these -- Accept's actual error (a duplicate
  // student code) turned out to have nothing to do with connectivity, and
  // wouldn't have been found nearly as fast without seeing the real text.
  function reportSaveError(context) {
    return (e) => {
      console.error(context, e);
      const label = String(context || "").replace(/ failed$/, "");
      const blip = /failed to fetch|networkerror|load failed|network request failed/i.test(String(e?.message || e));
      setSaveError(blip
        ? `Your connection dropped for a moment, so that change may not have saved. Check it is still there — if not, do it again. (${label})`
        : e?.message ? `Didn't save: ${e.message} (${label})` : `Something didn't save -- check your connection and try that again. (${label})`);
    };
  }
  function syncStudents(updater) {
    setStudents((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      next.forEach((item) => { const before = prev.find((x) => x.id === item.id); if (before && before !== item) updateStudent(item.id, item, before).catch(reportSaveError("updateStudent failed")); });
      return next;
    });
  }
  // Saved by recordLearning itself, then copied into this screen's list (plain setStudents, so it
  // isn't saved a second time) -- otherwise the next lesson they finish would save an older list over it.
  function noteLearning(studentId, enrollmentId, info) {
    recordLearning(studentId, enrollmentId, info).then((facts) => {
      if (facts) setStudents((prev) => prev.map((s) => s.id !== studentId ? s : { ...s, enrollments: s.enrollments.map((e) => e.id === enrollmentId ? { ...e, ...facts } : e) }));
    }).catch((e) => console.warn("couldn't note today's learning", e));
  }
  async function removeStudent(id) {
    setStudents((prev) => prev.filter((s) => s.id !== id));
    try { await deleteStudent(id); } catch (e) { reportSaveError("deleteStudent failed")(e); }
  }
  // One person who ended up as two students. The kept one is saved with everything first; the other is removed
  // only at the very end, so if the internet drops half way nothing is lost and it can simply be done again.
  async function joinStudents(keep, drop) {
    const saved = await updateStudent(keep.id, { ...keep, enrollments: joinedCourses(keep, drop), photo: keep.photo || drop.photo }, keep);
    if (drop.enrollments.some((d) => !saved.enrollments.some((e) => e.courseId === d.courseId))) throw new Error("not all courses were saved");
    for (const t of tasks.filter((x) => inTask(x, drop.id))) await taskStore.change(t.id, (now) => moveInTask(now, drop.id, keep.id));
    const theirs = applicants.filter((a) => a.studentRef === drop.id); for (const a of theirs) await updateApplicant(a.id, { ...a, studentRef: keep.id });
    await deleteStudent(drop.id);
    setApplicants((prev) => prev.map((a) => a.studentRef === drop.id ? { ...a, studentRef: keep.id } : a));
    setStudents((prev) => prev.filter((s) => s.id !== drop.id).map((s) => s.id === saved.id ? saved : s));
  }
  function syncApplicants(updater) {
    setApplicants((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      next.forEach((item) => { const before = prev.find((x) => x.id === item.id); if (before && before !== item) updateApplicant(item.id, item).catch(reportSaveError("updateApplicant failed")); });
      return next;
    });
  }
  async function removeApplicant(id) {
    setApplicants((prev) => prev.filter((a) => a.id !== id));
    try { await deleteApplicant(id); } catch (e) { reportSaveError("deleteApplicant failed")(e); }
  }

  // Resources are real too, now -- fetched on load regardless of login (the
  // public Resources page needs them without anyone signed in). add/edit
  // return an error string (or null) so the form can show it instead of
  // silently closing on failure.
  useEffect(() => { fetchResources().then(setResources).catch((e) => console.error("fetchResources failed", e)); }, []);

  // Live sync: a student applying, submitting a quick check, or an admin
  // action in a different tab/device previously only showed up here after a
  // manual refresh. Supabase Realtime pushes a change notification the
  // instant any row in these tables is inserted/updated/deleted, and the
  // simplest correct reaction is just refetching that table -- these fetches
  // are cheap, and it sidesteps any risk of a hand-patched local update
  // drifting from what's actually in the database. The admin notification
  // bell and dashboard counts are computed directly from this same state, so
  // they go live for free, no separate wiring needed.
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel("live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => { fetchStudents().then(setStudents).catch((e) => console.error("realtime fetchStudents failed", e)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "applicants" }, () => { fetchApplicants().then(setApplicants).catch((e) => console.error("realtime fetchApplicants failed", e)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "resources" }, () => { fetchResources().then(setResources).catch((e) => console.error("realtime fetchResources failed", e)); })
      // Submissions, community mentions, and messages all feed the same
      // notification bell as students/applicants above, but were never
      // wired into live sync -- a tab left open from before one of these
      // happened never found out until it was manually reloaded.
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => { fetchTasks().then(setTasks).catch((e) => console.error("realtime fetchTasks failed", e)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => { fetchCommunityPosts().then(setCommunity).catch((e) => console.error("realtime fetchCommunityPosts failed", e)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages" }, () => { fetchDirectMessages().then(setDirectThreads).catch((e) => console.error("realtime fetchDirectMessages failed", e)); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Courses and branding/admin-profile are real now too -- both fetched on
  // load regardless of login (the public landing/courses pages need them).
  // syncCourses mirrors syncStudents/syncApplicants: any item whose reference
  // changed (existing edit) or that's missing from prev (a brand-new course
  // from addCourse) gets upserted in the background, so every existing
  // setCourses call site in admin.jsx keeps working unchanged. Anything
  // present in prev but missing from next (CourseManager's delete) gets
  // deleted in the background too, same as syncCohorts below.
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  useEffect(() => { fetchCourses().then((c) => { setCourses(c); setCoursesLoaded(true); }).catch((e) => console.error("fetchCourses failed", e)); }, []);
  function syncCourses(updater) {
    setCourses((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      next.forEach((item) => { const before = prev.find((x) => x.id === item.id); if (before !== item) { upsertCourse(item).catch(reportSaveError("upsertCourse failed")); if (teamAccess) logActivity(`Edited course "${item.title}"`); } });
      prev.forEach((item) => { if (!next.find((x) => x.id === item.id)) { deleteCourse(item.id).catch(reportSaveError("deleteCourse failed")); if (teamAccess) logActivity(`Deleted course "${item.title}"`); } });
      return next;
    });
  }
  // Cohorts too -- same shape as syncCourses, but cohorts can also be
  // deleted (admin.jsx's remove()), so anything present in prev but missing
  // from next gets deleted in the background as well.
  useEffect(() => { fetchCohorts().then(setCohorts).catch((e) => console.error("fetchCohorts failed", e)); }, []);
  function syncCohorts(updater) {
    setCohorts((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      next.forEach((item) => { const before = prev.find((x) => x.id === item.id); if (before !== item) upsertCohort(item).catch(reportSaveError("upsertCohort failed")); });
      prev.forEach((item) => { if (!next.find((x) => x.id === item.id)) deleteCohort(item.id).catch(reportSaveError("deleteCohort failed")); });
      return next;
    });
  }
  // Shared by testimonials/faqs/notices/tasks/community below -- same
  // add-or-edit-or-delete diffing as syncCohorts, just generalized since
  // five near-identical copies of that block would just be noise.
  function makeBlobSync(setState, upsertFn, deleteFn, label) {
    return (updater) => {
      setState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        next.forEach((item) => { const before = prev.find((x) => x.id === item.id); if (before !== item) upsertFn(item, before).catch(reportSaveError(`${label} save failed`)); });
        if (deleteFn) prev.forEach((item) => { if (!next.find((x) => x.id === item.id)) deleteFn(item.id).catch(reportSaveError(`${label} delete failed`)); });
        return next;
      });
    };
  }
  const [testimonialsLoaded, setTestimonialsLoaded] = useState(false);
  useEffect(() => { fetchTestimonials().then((t) => { setTestimonials(t); setTestimonialsLoaded(true); }).catch((e) => console.error("fetchTestimonials failed", e)); }, []);
  const syncTestimonials = makeBlobSync(setTestimonials, upsertTestimonial, deleteTestimonial, "Testimonial");
  useEffect(() => { fetchFaqs().then(setFaqs).catch((e) => console.error("fetchFaqs failed", e)); }, []);
  const syncFaqs = makeBlobSync(setFaqs, upsertFaq, deleteFaq, "FAQ");
  useEffect(() => { fetchNotices().then(setNotices).catch((e) => console.error("fetchNotices failed", e)); }, []);
  const syncNotices = makeBlobSync(setNotices, upsertNotice, null, "Notice");
  useEffect(() => { fetchTasks().then(setTasks).catch((e) => console.error("fetchTasks failed", e)); }, []);
  const syncTasks = makeBlobSync(setTasks, upsertTask, deleteTask, "Task");
  // For things that must be known to be saved before saying so (handing in, scoring, the capstone itself).
  const taskStore = {
    change: async (id, fn) => { const next = await changeTask(id, fn); if (next) setTasks((prev) => prev.map((t) => t.id === id ? next : t)); return next; },
    add: async (task) => { const saved = await upsertTask(task); setTasks((prev) => [...prev.filter((t) => t.id !== saved.id), saved]); return saved; },
  };
  useEffect(() => { fetchCommunityPosts().then(setCommunity).catch((e) => console.error("fetchCommunityPosts failed", e)); }, []);
  const syncCommunity = makeBlobSync(setCommunity, upsertCommunityPost, null, "Community post");
  // Direct messages are pure appends in every call site (sendMsg/send just
  // push one new message onto the thread's array), so instead of diffing
  // whole objects like the blob tables above, this just inserts whatever's
  // new past each thread's previous length.
  useEffect(() => { fetchDirectMessages().then(setDirectThreads).catch((e) => console.error("fetchDirectMessages failed", e)); }, []);
  function syncDirectThreads(updater) {
    setDirectThreads((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      Object.keys(next).forEach((key) => {
        const newMsgs = (next[key] || []).slice((prev[key] || []).length);
        newMsgs.forEach((m) => {
          insertDirectMessage({ threadKey: key, from: m.from, text: m.text }).catch(reportSaveError("Message send failed"));
          // The recipient is whichever half of the pair isn't the sender --
          // a thread is either admin<->student or two students messaging
          // each other, so this covers all three directions the same way.
          const otherId = key.split("__").find((id) => id !== m.from);
          if (otherId === "admin") {
            const sender = students.find((x) => x.id === m.from);
            if (sender) notifyAdminMessageReceived({ studentName: sender.name });
          } else {
            const recipient = students.find((x) => x.id === otherId);
            if (recipient) sendMessageReceivedEmail({ email: recipient.email, name: recipient.name });
          }
        });
      });
      return next;
    });
  }
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  useEffect(() => { fetchSettings().then((s) => { if (s) { setBrand(s.brand); if (s.adminProfile) setAdminProfile(s.adminProfile); cacheBrand(s.brand); } setSettingsLoaded(true); }).catch((e) => console.error("fetchSettings failed", e)); }, []);
  function syncBrand(updater) {
    setBrand((prev) => { const next = typeof updater === "function" ? updater(prev) : updater; updateSettings({ brand: next }).catch(reportSaveError("updateSettings failed")); cacheBrand(next); return next; });
  }
  function syncAdminProfile(updater) {
    setAdminProfile((prev) => { const next = typeof updater === "function" ? updater(prev) : updater; updateSettings({ adminProfile: next }).catch(reportSaveError("updateSettings failed")); return next; });
  }
  // Images saved before uploads were shrunk and sent to Storage sit in the
  // database as inline base64 -- the testimonial/ID-card templates alone were
  // ~4 MB that every visitor downloaded before a single card could draw. The
  // first time an admin opens the dashboard, each oversized one is shrunk,
  // uploaded, and swapped for its link, but only if it's still unchanged.
  useEffect(() => {
    if (page !== "adminDash" || teamAccess) return;
    let live = true;
    const load = () => {
      fetchFreeResourceEmails().then((rows) => { if (live) setLeadRows(rows); }).catch(() => {});
      fetchWaitlistEntries({ days: 7 }).then((rows) => { if (live) setWaitlistEntries(rows); }).catch(() => {});
      fetchWaitlists().then((rows) => { if (live) setAdminWaitlists(rows); }).catch(() => {});
    };
    load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, [page, teamAccess]);
  const imagesMovedRef = useRef(false);
  useEffect(() => {
    if (page !== "adminDash" || !settingsLoaded || !testimonialsLoaded || !coursesLoaded || imagesMovedRef.current) return;
    imagesMovedRef.current = true;
    const heavy = (u) => typeof u === "string" && u.startsWith("data:image") && u.length > 200000;
    (async () => {
      for (const key of ["testimonialTemplate", "idCardTemplate"]) {
        const old = brand[key]?.file?.dataUrl;
        if (!heavy(old)) continue;
        try {
          const url = await moveDataUrlToStorage(old, `${key}.png`, { maxDim: 2100, quality: 0.9 });
          syncBrand((b) => b[key]?.file?.dataUrl !== old ? b : { ...b, [key]: { ...b[key], file: { ...b[key].file, dataUrl: url } } });
        } catch (e) { console.error("moving image to storage failed", key, e); }
      }
      for (const t of testimonials) {
        const old = t.photo?.dataUrl;
        if (!heavy(old)) continue;
        try {
          const url = await moveDataUrlToStorage(old, `testimonial-${t.id}.jpg`, { maxDim: 1000 });
          syncTestimonials((prev) => prev.map((x) => x.id === t.id && x.photo?.dataUrl === old ? { ...x, photo: { ...x.photo, dataUrl: url } } : x));
        } catch (e) { console.error("moving image to storage failed", t.id, e); }
      }
      for (const c of courses) {
        const oldImage = c.image, oldCert = c.certificateTemplate?.file?.dataUrl;
        try {
          if (heavy(oldImage)) {
            const url = await moveDataUrlToStorage(oldImage, `course-${c.id}.jpg`, { maxDim: 1600 });
            syncCourses((prev) => prev.map((x) => x.id === c.id && x.image === oldImage ? { ...x, image: url } : x));
          }
          if (heavy(oldCert)) {
            const url = await moveDataUrlToStorage(oldCert, `certificate-${c.id}.png`, { maxDim: 2400, quality: 0.92 });
            syncCourses((prev) => prev.map((x) => x.id === c.id && x.certificateTemplate?.file?.dataUrl === oldCert ? { ...x, certificateTemplate: { ...x.certificateTemplate, file: { ...x.certificateTemplate.file, dataUrl: url } } } : x));
          }
        } catch (e) { console.error("moving image to storage failed", c.id, e); }
      }
    })();
  }, [page, settingsLoaded, testimonialsLoaded, coursesLoaded]);
  async function addResource(data) {
    try { const saved = await insertResource(data); setResources((prev) => [...prev, saved]); if (teamAccess) logActivity(`Added a resource to the Library: "${data.title}"`); return null; }
    catch (e) { console.error("insertResource failed", e); return "Couldn't save this resource — check your connection and try again."; }
  }
  async function editResource(id, data) {
    try { const saved = await updateResource(id, data); setResources((prev) => prev.map((r) => r.id === id ? saved : r)); if (teamAccess) logActivity(`Edited a Library resource: "${data.title}"`); return null; }
    catch (e) { console.error("updateResource failed", e); return "Couldn't save this resource — check your connection and try again."; }
  }
  async function removeResource(id) {
    setResources((prev) => prev.filter((r) => r.id !== id));
    try { await deleteResource(id); } catch (e) { console.error("deleteResource failed", e); }
  }

  // Who this tab has already been opened for. Coming back to a tab (or waking the phone) makes
  // Supabase announce "SIGNED_IN" again for the same person -- that is not a new sign-in, so it
  // must never move them off the page they are on.
  const openedForRef = useRef(null);
  const pageRef = useRef(page); pageRef.current = page;
  const onFormLink = () => (classLinkId && pageRef.current === "classPage") || (testimonialLinkId && pageRef.current === "testimonialForm") || (waitlistLinkId && pageRef.current === "waitlist");
  async function refreshQuietly(session) {
    try {
      const [studs, apps] = await Promise.all([fetchStudents(), fetchApplicants()]);
      if (openedForRef.current !== session.user.id) return;
      setStudents(studs); setApplicants(apps);
      if (teamAccessRef.current) { const access = await getMyTeamAccess(); if (openedForRef.current !== session.user.id) return; if (access) setTeamAccess(access); else { openedForRef.current = null; loadForSession(session); } }
    } catch (e) { console.error("quiet refresh failed", e); }
  }
  const teamAccessRef = useRef(null); teamAccessRef.current = teamAccess;
  async function loadForSession(session, isFreshSignIn = false) {
    if (!session) { openedForRef.current = null; setStudents([]); setApplicants([]); setCurrentAuthUserId(null); return; }
    if (openedForRef.current === session.user.id && ["adminDash", "studentDash", "signup"].includes(pageRef.current)) return refreshQuietly(session);
    openedForRef.current = null;
    setCurrentAuthUserId(session.user.id);
    const [studs, apps] = await Promise.all([fetchStudents(), fetchApplicants()]);
    setStudents(studs); setApplicants(apps);
    const email = session.user.email;
    if (isAdminEmail(email)) { setIsAdminSession(true); setTeamAccess(null); openedForRef.current = session.user.id; setPage("adminDash"); return; }
    setIsAdminSession(false);
    const myStudent = studs.find((s) => s.authUserId === session.user.id || s.email.toLowerCase() === email.toLowerCase());
    // A team member is checked before the plain student match, since they
    // may also have a student enrollment -- their own dashboard is where
    // they should land by default, with the switch-to-student-view link
    // (rendered only when myStudent exists) as how they reach that side.
    try {
      const access = await getMyTeamAccess();
      if (access) {
        setTeamAccess(access); openedForRef.current = session.user.id;
        if (myStudent) setActiveStudent(myStudent);
        setPage("adminDash");
        // loadForSession runs on plenty of things that aren't a real sign-in
        // (restoring the session on a page reload, a background token
        // refresh every ~50 minutes while the tab stays open). Only a
        // genuine SIGNED_IN event (or a fresh team sign-up, which calls this
        // with isFreshSignIn itself) counts as a real sign-in: logging on
        // every call turned one real sign-in into three or four entries, and
        // forcing teamViewMode back to "admin" on every call meant a team
        // member who deliberately switched to student view got silently
        // switched back the next time a background refresh fired, whether
        // they wanted that or not.
        if (isFreshSignIn) { setTeamViewMode("admin"); logActivity("Signed in"); }
        return;
      }
    } catch (e) {
      console.error("getMyTeamAccess failed", e);
      // loadForSession re-runs on a background token refresh (~every 50 min
      // while the tab stays open) as well as a real sign-in -- if this one
      // call fails transiently (a network blip, not an actual access
      // change), falling through to the student/applicant checks below
      // would misclassify an already-signed-in team member as having no
      // account at all and land them on "Account Not Found" mid-session,
      // wiping out whatever they were doing. A genuine sign-in still falls
      // through to work out where they land; a background refresh just
      // leaves them exactly where they already are and tries again next
      // time one fires, instead of forcing them off the page they're on.
      if (!isFreshSignIn) return;
      // On a real sign-in with no student or application either, say it is the connection,
      // not "account not found".
      const known = myStudent || apps.some((a) => a.email.toLowerCase() === email.toLowerCase());
      if (!known) { setPage("couldNotLoad"); return; }
    }
    openedForRef.current = session.user.id;
    setTeamAccess(null);
    if (myStudent) { setActiveStudent(myStudent); setPage("studentDash"); return; }
    // If they have more than one application, land on the one that needs something from them:
    // payment first, then a receipt we're confirming, then whatever is newest.
    const mine = [...apps].reverse().filter((a) => a.email.toLowerCase() === email.toLowerCase());
    const myApplicant = mine.find((a) => a.status === "reviewed") || mine.find((a) => a.status === "receipt") || mine[0];
    if (myApplicant) { setActiveApplicant(myApplicant); setPage("inReview"); return; }
    // A real, working login with no matching applicant/student record --
    // e.g. the account got created but the application step right after it
    // failed. Silently landing on the plain landing page here looked
    // exactly like "nothing happened" with no way to tell what went wrong.
    setPage("accountNotFound");
  }
  useEffect(() => {
    // isRecoveryLink (module-level, captured before Supabase's client could
    // touch the URL) already put us on the resetPassword screen via the
    // initial page state above. Skipping getSession() here too -- on a
    // recovery link it would resolve to the temporary recovery session and
    // call loadForSession(), dumping the user on whatever their account
    // normally opens to instead of letting them set a new password.
    if (!isRecoveryLink) {
      supabase?.auth.getSession().then(({ data }) => {
        // Someone already signed in who opens a form link must see the form, not their dashboard.
        if (onFormLink()) return;
        // The team link opened in a browser that is already signed in: say so, rather than
        // letting a second person's sign-up replace whoever is signed in.
        if (isTeamSignupLink && data.session) { setSignedInAs(data.session.user.email); if (!isAdminEmail(data.session.user.email)) loadForSession(data.session); return; }
        loadForSession(data.session);
      });
    }
    const { data: listener } = supabase?.auth.onAuthStateChange((event, session) => {
      // Establishing the recovery link's temporary session fires its own
      // auth event (not only "PASSWORD_RECOVERY" -- versions/timing vary,
      // and a plain SIGNED_IN/INITIAL_SESSION can fire right alongside it).
      // Routing that through loadForSession() signed the user straight into
      // their dashboard the instant the link was opened, before they ever
      // got a chance to type a new password -- the reset screen would flash
      // and immediately get replaced. While handling a recovery link, every
      // auth event is ignored here; only the explicit "Continue" button
      // after a successful save is allowed to route them onward.
      // "INITIAL_SESSION" fires immediately on subscribing, carrying the
      // exact same session the explicit getSession() call above already
      // handles -- reacting to it too ran the whole loadForSession flow
      // (two fetches, one navigation decision) twice on every page load,
      // and could momentarily land a freshly-signed-up applicant on
      // "account not found" before their own submit flow's insert had a
      // chance to land.
      if (isRecoveryLink || event === "INITIAL_SESSION" || onFormLink()) return;
      loadForSession(session, event === "SIGNED_IN");
    }) || { data: null };
    return () => listener?.subscription.unsubscribe();
  }, []);
  const [newPassword, setNewPassword] = useState(""); const [resetSaving, setResetSaving] = useState(false); const [resetError, setResetError] = useState(""); const [resetDone, setResetDone] = useState(false);
  const resetOpened = useRef(!resetToken);
  async function submitNewPassword() {
    if (resetSaving) return;
    if (newPassword.length < 6) { setResetError("Needs at least 6 characters."); return; }
    setResetSaving(true); setResetError("");
    try {
      if (!resetOpened.current) {
        const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: resetToken });
        if (error) {
          if (/fetch|network/i.test(error.message || "")) throw error;
          setResetSaving(false); window.history.replaceState({}, "", window.location.pathname); setPage("linkExpired"); return;
        }
        resetOpened.current = true;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error && /fetch|network/i.test(error.message || "")) throw error;
      setResetSaving(false);
      if (error) { setResetError(/different from the old/i.test(error.message) ? "That is already your password. Choose a different one, or go back and sign in with it." : /session/i.test(error.message) ? "This page has been open too long. Ask for a new link from the sign-in page." : error.message); return; }
      window.history.replaceState({}, "", window.location.pathname); setResetDone(true);
    } catch (e) { console.error("reset password", e); setResetSaving(false); setResetError("It didn't go through. Check your internet and press Save again."); }
  }

  async function handleSignIn(identifier, password) {
    const result = await signIn(identifier, password);
    if (!result.error) return null;
    return result.error === "unknown" && result.detail ? result.detail : result.error;
  }

  // Team sign-up: a two-step form (check the invite, then set a password)
  // rather than everything at once, since we don't know who's visiting
  // until they type their email -- checkTeamInvite is what actually
  // confirms it's a real invite and supplies the name/role to show them.
  const [signedInAs, setSignedInAs] = useState(null);
  const [teamStep, setTeamStep] = useState("email"); // "email" | "password"
  const [teamEmail, setTeamEmail] = useState(""); const [teamName, setTeamName] = useState(""); const [teamRoleLabel, setTeamRoleLabel] = useState("");
  const [teamPassword, setTeamPassword] = useState(""); const [teamError, setTeamError] = useState(""); const [teamChecking, setTeamChecking] = useState(false); const [teamSubmitting, setTeamSubmitting] = useState(false); const [teamAwaitingConfirm, setTeamAwaitingConfirm] = useState(false);
  async function submitTeamEmail() {
    if (!teamEmail.trim()) return;
    setTeamChecking(true); setTeamError("");
    try {
      const invite = await checkTeamInvite(teamEmail.trim());
      if (!invite) { setTeamError("This email hasn't been invited yet — check with whoever invited you."); return; }
      setTeamName(invite.name); setTeamRoleLabel(invite.roleLabel); setTeamStep("password");
    } catch (e) {
      console.error("checkTeamInvite failed", e);
      setTeamError("Couldn't reach the server — check your connection and try again.");
    } finally { setTeamChecking(false); }
  }
  async function submitTeamPassword() {
    if (teamPassword.length < 6) { setTeamError("Needs at least 6 characters."); return; }
    setTeamSubmitting(true); setTeamError("");
    const { error, hasSession, alreadyHasAccount } = await signUpTeamMember({ name: teamName, email: teamEmail.trim().toLowerCase(), password: teamPassword });
    setTeamSubmitting(false);
    if (alreadyHasAccount || (error && error.toLowerCase().includes("already registered"))) {
      // They already have an FJ Room login (as a student or applicant). The same password opens
      // their team dashboard, so sign them straight in when it matches.
      setTeamSubmitting(true); const result = await signIn(teamEmail.trim(), teamPassword); setTeamSubmitting(false);
      if (result.error) setTeamError("This email already has an FJ Room account. Use the password you already have for it, or go to Sign in and tap “Forgot password”.");
      return;
    }
    if (error) { setTeamError(error); return; }
    if (hasSession) { supabase.auth.getSession().then(({ data }) => loadForSession(data.session, true)); }
    else { setTeamAwaitingConfirm(true); }
  }
  async function handleForgotPassword(email) { const { error } = await sendPasswordReset(email); return error; }
  async function handleSignOut() { await signOut(); setActiveStudent(null); setActiveApplicant(null); setIsAdminSession(false); setTeamAccess(null); setTeamViewMode("admin"); setPage("landing"); }

  // insertApplicant/insertStudent/updateStudent/updateApplicant throw on failure
  // (a real DB error, or a blocked/dropped connection) -- caught here so a
  // failure always resolves the caller's loading state and shows a message,
  // instead of leaving a "Submitting..." button stuck forever.
  // The "application received" email, sent at most once per person + course in
  // this browser session (so a double-click or a retry can't email them twice).
  const welcomeSentRef = useRef(new Set());
  function sendWelcomeOnce(d) {
    const key = `${String(d.email || "").toLowerCase()}|${d.courseId}`;
    if (welcomeSentRef.current.has(key)) return;
    welcomeSentRef.current.add(key);
    sendWelcomeEmail({ email: d.email, name: d.name, courseName: courses.find((c) => c.id === d.courseId)?.title || "your course" });
  }
  async function submitApplication(data) {
    try {
      const { password, ...rest } = data;
      logSignupBranch(applyingAsExisting?.isReapplicant ? "reapplicant" : applyingAsExisting?.isTeamMember ? "teammember" : applyingAsExisting ? "existing-student" : "new-applicant", rest.email);
      if (applyingAsExisting?.isReapplicant) {
        // Someone who already applied (and has a login) applying again --
        // lands as a brand-new entry in the applicants list, flagged there
        // as a reapplication, never merged into or blocked by the old one.
        const saved = await insertApplicant({ ...rest, status: "pending", studentRef: null, authUserId: currentAuthUserId });
        setApplicants((prev) => [...prev, saved]);
        setActiveApplicant(saved); setApplyingAsExisting(null); setPage("inReview");
        sendWelcomeOnce(rest);
        return null;
      }
      if (applyingAsExisting?.isTeamMember) {
        // A team member applying for their first course -- they already
        // have a login (their team account), so this links straight to
        // it instead of going through signUpApplicant's create-a-new-
        // account flow, which would just fail with "already registered".
        const saved = await insertApplicant({ ...rest, status: "pending", studentRef: null, authUserId: currentAuthUserId });
        setApplicants((prev) => [...prev, saved]);
        setActiveApplicant(saved); setApplyingAsExisting(null); setPage("inReview");
        sendWelcomeOnce(rest);
        return null;
      }
      if (applyingAsExisting) {
        const saved = await insertApplicant({ ...rest, status: "pending", studentRef: applyingAsExisting.id });
        setApplicants((prev) => [...prev, saved]);
        setActiveStudent(applyingAsExisting); setPage("studentDash");
        sendWelcomeOnce(rest);
        return null;
      }
      const { error, authUserId, needsConfirmation } = await signUpApplicant({ name: rest.name, email: rest.email, password, courseId: rest.courseId, answers: rest.answers });
      logSignupBranch(error ? "signup-error:" + error.slice(0, 60) : needsConfirmation ? "needs-confirmation" : "immediate", rest.email);
      if (error) return error.toLowerCase().includes("already registered") ? "That email already has an FJ Room account, so you don't need a new one. Go back, sign in, then open Explore More Courses and tap Apply on the course you want." : /invalid format|unable to validate email/i.test(error) ? "That email address doesn't look right. Go back to the first step and check it for a typo (it needs an @ and a dot, like name@gmail.com)." : error;
      if (needsConfirmation) {
        // No session yet, so nothing can be saved until they confirm --
        // the applicant row gets created automatically by a database
        // trigger the moment their email is confirmed (see signUpApplicant).
        setPendingConfirmEmail(rest.email);
        setPage("checkEmail");
        sendWelcomeOnce(rest);
        return null;
      }
      const saved = await insertApplicant({ ...rest, status: "pending", studentRef: null, authUserId });
      setApplicants((prev) => [...prev, saved]);
      setActiveApplicant(saved); setApplyingAsExisting(null); setPage("inReview");
      sendWelcomeOnce(rest);
      return null;
    } catch (e) {
      // A unique-violation here (code 23505) means a matching pending
      // application already exists -- most likely a double-click on
      // Submit racing itself. That application already went through
      // correctly, so this isn't a real failure worth showing an error
      // for; it just quietly stops here instead of leaving a second copy.
      if (e?.code === "23505") { sendWelcomeOnce(data); return null; }
      console.error("submitApplication failed", e);
      return "Couldn't reach the server — check your connection and try again.";
    }
  }
  // A student just handed in a receipt (or confirmed a free enrolment): show it straight away.
  function applicantPaid(patch) { setApplicants((prev) => prev.map((a) => a.id === patch.id ? { ...a, ...patch } : a)); }
  // Always the newest list, so accepting several people one after another gives each their own Student ID.
  const studentsRef = useRef(students); studentsRef.current = students;
  async function acceptApplicant(applicant, cohortId, { byHand = false } = {}) {
    try {
      let code = genCode();
      const mail = String(applicant.email || "").toLowerCase();
      const student = studentsRef.current.find((s) => s.id === applicant.studentRef) || studentsRef.current.find((s) => String(s.email || "").toLowerCase() === mail);
      const already = student?.enrollments.find((e) => e.courseId === applicant.courseId);
      if (already) {
        const from = enrolCohort(student, already);
        if (already.status === "awaiting-code" || !cohortId || from === cohortId) code = already.code || code; // an earlier try stopped halfway: keep the code they have
        if (cohortId && from !== cohortId) {
          // Taking the same course again with a new cohort: move it over with a fresh code, progress kept.
          const moved = moveCourses(student, [already.id], cohortId);
          const updated = await updateStudent(student.id, { ...moved, enrollments: moved.enrollments.map((e) => e.id === already.id ? { ...e, code, status: "awaiting-code" } : e) }, student);
          studentsRef.current = studentsRef.current.map((s) => s.id === updated.id ? updated : s);
          setStudents((prev) => prev.map((s) => s.id === updated.id ? updated : s));
        }
      } else if (student) {
        const updated = await updateStudent(student.id, { ...student, enrollments: [...student.enrollments, { id: "e" + Date.now(), cohortId: cohortId || student.cohortId || null, courseId: applicant.courseId, code, status: "awaiting-code", completedModuleIds: [], certificateReady: false, certificateFile: null }] }, student);
        studentsRef.current = studentsRef.current.map((s) => s.id === updated.id ? updated : s);
        setStudents((prev) => prev.map((s) => s.id === updated.id ? updated : s));
      } else {
        const studentId = nextStudentId(studentsRef.current);
        const newStudent = await insertStudent({ studentId, name: applicant.name, email: applicant.email, cohortId, photo: null, seenTour: false, accountStatus: "active", authUserId: applicant.authUserId, enrollments: [{ id: "e" + Date.now(), cohortId: cohortId || null, courseId: applicant.courseId, code, status: "awaiting-code", completedModuleIds: [], certificateReady: false, certificateFile: null }] });
        studentsRef.current = [...studentsRef.current, newStudent];
        setStudents((prev) => [...prev, newStudent]);
      }
      const acceptedApplicant = await updateApplicant(applicant.id, { ...applicant, status: "accepted" });
      setApplicants((prev) => prev.map((a) => a.id === acceptedApplicant.id ? acceptedApplicant : a));
      const acceptCourse = courses.find((c) => c.id === applicant.courseId);
      // She is sending this one from her own Gmail: hand the code back instead of emailing it.
      if (byHand) return { name: applicant.name, email: applicant.email, byHand: true, code };
      const out = await sendAcceptanceEmail({ email: applicant.email, name: applicant.name, courseName: acceptCourse?.title || "your course", accessCode: code, loginUrl: window.location.origin, couponWording: isCouponApplicant(applicant, acceptCourse) });
      return { name: applicant.name, email: applicant.email, emailOk: !!out?.ok, emailMessage: out?.message };
    } catch (e) {
      console.error("acceptApplicant failed", e);
      // PGRST116 = .single() matched zero (or more than one) row -- the
      // browser's own copy of this applicant is stale (e.g. it was already
      // accepted, or removed by the duplicate-cleanup) and a plain refetch
      // fixes it, which is a different, better message than "check your
      // connection" for something that was never a network problem.
      if (e?.code === "PGRST116") return "This application has changed since you loaded the page — refresh and try again.";
      return e?.message ? `Couldn't accept this applicant: ${e.message}` : "Couldn't accept this applicant — check your connection and try again.";
    }
  }
  function redeemCode(enrollmentId) { syncStudents((prev) => prev.map((s) => s.id !== activeStudent.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id === enrollmentId ? { ...e, status: "active" } : e) })); }
  const liveStudent = activeStudent ? students.find((s) => s.id === activeStudent.id) || activeStudent : null;
  const liveApplicant = activeApplicant ? applicants.find((a) => a.id === activeApplicant.id) || activeApplicant : null;
  // Courses a signed-in applicant could still apply for: live ones they
  // don't already have waiting (pending/reviewed). A declined one can be
  // applied for again.
  const reapplyTaken = liveApplicant ? applicants.filter((x) => x.email.toLowerCase() === liveApplicant.email.toLowerCase() && (x.status === "pending" || x.status === "reviewed")).map((x) => ({ courseId: x.courseId })) : [];
  const reapplyCourses = liveApplicant ? courses.filter((c) => c.status === "live" && !reapplyTaken.some((t) => t.courseId === c.id)) : [];
  function startReapply() {
    if (!liveApplicant) return;
    setApplyingAsExisting({ isReapplicant: true, name: liveApplicant.name, email: liveApplicant.email, cohortId: null, enrollments: reapplyTaken });
    setPresetCourseId(null); setPage("signup");
  }
  const viewCourse = viewCourseId ? courses.find((c) => c.id === viewCourseId) : null;
  // A shared course link (?course=… or ?apply=…) that points at a course that isn't open falls back to the home page.
  useEffect(() => {
    if (!coursesLoaded || !(courseLinkId || applyLinkId)) return;
    const c = courses.find((x) => x.id === (courseLinkId || applyLinkId));
    if (!c || c.status !== "live") { window.history.replaceState({}, "", window.location.pathname); setPresetCourseId(null); setViewCourseId(null); setPage((pg) => (pg === "courseDetail" || pg === "signup") && !activeApplicant && !applyingAsExisting ? "landing" : pg); }
    // eslint-disable-next-line
  }, [coursesLoaded]);
  // Only gate the whole dashboard behind the code-entry screen for a genuinely
  // brand-new student (nothing usable yet). A student who already has an
  // active course and gets accepted into a second one shouldn't be locked
  // out of the first while that second code is still unredeemed -- they
  // redeem it inline from My Courses instead (see MyCourses).
  const hasUsableEnrollment = liveStudent?.enrollments.some((e) => e.status !== "awaiting-code");
  const pendingEnrollment = !hasUsableEnrollment ? liveStudent?.enrollments.find((e) => e.status === "awaiting-code") : null;

  const adminNotifItems = [
    // Someone new took a free resource (an email that has joined the list in
    // the last week) -- the list is re-read every minute while she has the
    // dashboard open.
    ...waitlistEntries.filter((e) => Date.now() - new Date(e.created_at).getTime() < 7 * 86400000).map((e) => ({ id: `wl-${e.id}`, t: isTestimonialForm(adminWaitlists.find((w) => w.id === e.waitlist_id)) ? `${e.name || e.email} sent you a testimonial` : `${e.name || e.email} joined the waitlist "${adminWaitlists.find((w) => w.id === e.waitlist_id)?.title || "waitlist"}"`, at: new Date(e.created_at).getTime() })),
    ...leadRows.filter((l) => l.first_seen && Date.now() - new Date(l.first_seen).getTime() < 7 * 86400000).map((l) => ({ id: `lead-${l.email}`, t: `New on your email list: ${l.email}${l.last_resource ? ` (took "${l.last_resource}")` : ""}`, at: new Date(l.first_seen).getTime() })),
    ...applicants.filter((a) => a.status === "pending").map((a) => ({ id: `ap-${a.id}`, t: `${a.name} applied for a course`, at: a.createdAt })),
    // A student handed in a payment receipt (or confirmed a free enrolment with a 100% coupon).
    // A student ran out of attempts on a timed quick check and asked for more.
    ...students.flatMap((s) => s.enrollments.flatMap((e) => Object.entries(e.timed || {}).filter(([, t]) => t.requestedAt).map(([mid, t]) => ({ id: `treq-${e.id}-${mid}-${t.requestedAt}`, t: `${s.name} asked for more attempts on "${courses.find((c) => c.id === e.courseId)?.modules.find((m) => String(m.id) === String(mid))?.title || "a quick check"}"`, at: t.requestedAt })))),
    ...applicants.filter((a) => a.status === "receipt").map((a) => ({ id: `receipt-${a.id}-${a.receiptAt || ""}`, t: `${a.name} ${a.discountPercent === 100 ? "confirmed a free enrolment" : "uploaded a payment receipt"} for ${courses.find((c) => c.id === a.courseId)?.title || "a course"}`, at: a.receiptAt ? new Date(a.receiptAt).getTime() : undefined })),
    // "needs review" covers both a first submission and a resubmission on
    // a task with required links -- the round number keeps the id fresh
    // each time, so a resubmission can't get silently swallowed by the
    // "seen" flag the first submission already earned.
    ...tasks.flatMap((t) => Object.entries(t.submissions).filter(([, v]) => v.status === "in review" || v.status === "needs review").map(([sid, v]) => ({ id: `sub-${t.id}-${sid}-${v.round || 0}`, t: t.isCapstone ? `${students.find((s) => s.id === sid)?.name || "A student"} handed in the capstone "${t.title}"` : `New submission for "${t.title}"`, at: v.lastActivityAt }))),
    // Same reasoning as the task "round" above -- an enrollment covers the
    // whole course, so a bare `mod-${e.id}` reused the same id for every
    // module's review request and every resubmission in that enrollment.
    // The moment the first one was seen, every later one -- a different
    // module, or a "send back" resubmission of the same one -- silently
    // inherited that same seen flag and never raised the badge again.
    // moduleId + submittedAt makes each actual review request its own id.
    ...students.flatMap((s) => s.enrollments.filter((e) => e.pendingReview).map((e) => ({ id: `mod-${e.id}-${e.pendingReview.moduleId}-${e.pendingReview.submittedAt}`, t: `${s.name} submitted a module quick check for review`, at: e.pendingReview.submittedAt }))),
    ...community.filter((p) => p.mentionedIds?.includes("admin")).map((p) => ({ id: `mention-${p.id}`, t: `${p.author} tagged you in the community`, at: p.id })),
    // Messages have no id or seen-flag of their own -- the key + its index
    // in that thread is stable and unique, so it doubles as the notif id
    // (same trick as everything else here, which is all keyed off some
    // existing id rather than a separate notification record).
    ...Object.entries(directThreads).flatMap(([key, msgs]) => {
      const [a, b] = key.split("__");
      if (a !== "admin" && b !== "admin") return [];
      const otherId = a === "admin" ? b : a;
      const student = students.find((s) => s.id === otherId);
      if (!student) return [];
      return msgs.flatMap((m, i) => m.from !== "admin" ? [{ id: `chat-${key}-${i}`, t: `New message from ${student.name}`, at: m.at }] : []);
    }),
  ];
  const studentNotifItems = liveStudent ? [
    ...tasks.filter((t) => canHandIn(t, liveStudent) && !t.submissions[liveStudent.id]).map((t) => ({ id: `assigned-${t.id}`, t: t.isCapstone ? `Your capstone has been assigned to you: "${t.title}"` : `You've been assigned a new task: "${t.title}"` })),
    // Computed fresh on every load from the task's own deadline, not a
    // stored notification -- so there's nothing to clean up, and it simply
    // stops appearing the moment they submit or the deadline passes.
    ...tasks.filter((t) => canHandIn(t, liveStudent) && !t.submissions[liveStudent.id] && dueOf(t, liveStudent)).flatMap((t) => {
      const daysLeft = (new Date(dueOf(t, liveStudent)).getTime() - Date.now()) / 86400000;
      return daysLeft > 0 && daysLeft <= 2 ? [{ id: `deadline-${t.id}`, t: `"${t.title}" closes ${daysLeft < 1 ? "today" : "soon"} — you haven't submitted it yet` }] : [];
    }),
    ...community.filter((p) => p.mentionedIds?.includes(liveStudent.id)).map((p) => ({ id: `mention-${p.id}`, t: `${p.author} tagged you in the community`, at: p.id })),
    ...Object.entries(directThreads).flatMap(([key, msgs]) => {
      const [a, b] = key.split("__");
      if (a !== liveStudent.id && b !== liveStudent.id) return [];
      const otherId = a === liveStudent.id ? b : a;
      const otherName = otherId === "admin" ? "Fidelia" : students.find((s) => s.id === otherId)?.name;
      if (!otherName) return [];
      return msgs.flatMap((m, i) => m.from !== liveStudent.id ? [{ id: `chat-${key}-${i}`, t: `New message from ${otherName}`, at: m.at }] : []);
    }),
    // Both ids carry the submission's round number for the same reason as
    // the admin's "new submission" notif above -- a task can be approved
    // or sent back more than once across its lifetime (a different link
    // each time), and a stable id would only ever notify the first time.
    // Gated on notifiedRound matching the current round -- a plain "Save"
    // (no notify) still updates status and score right away, it just
    // never moves notifiedRound up, so no notification goes out until she
    // explicitly asks for one with "Save & notify".
    ...tasks.filter((t) => onTask(t, liveStudent)).flatMap((t) => { const sub = t.submissions[liveStudent.id]; return sub && sub.status === "approved" && sub.notifiedRound === sub.round ? [{ id: `grade-${t.id}-${sub.round || 0}`, t: `Your task "${t.title}" was reviewed — ${sub.score}%`, at: sub.lastActivityAt }] : []; }),
    ...tasks.filter((t) => onTask(t, liveStudent)).flatMap((t) => { const sub = t.submissions[liveStudent.id]; return sub && sub.status === "waiting on student" && sub.notifiedRound === sub.round ? [{ id: `resubmit-${t.id}-${sub.round || 0}`, t: `Your task "${t.title}" has feedback — one or more links need a resubmission`, at: sub.lastActivityAt }] : []; }),
    // A written/file-upload/milestone submission reviewed by an admin never
    // gave the student any feedback at all -- unlike an auto-graded quick
    // check, which shows "well done" the instant it passes, this happened in
    // a separate admin session with nobody there to see it. modapproved- is
    // also what LessonView checks (same notifSeen id) to show that same
    // "well done, continue" screen the first time they open the module.
    ...liveStudent.enrollments.flatMap((e) => {
      const course = courses.find((c) => c.id === e.courseId);
      if (!course) return [];
      return e.completedModuleIds.flatMap((mid) => {
        const mod = course.modules.find((m) => m.id === mid);
        if (!mod || !["written", "file-upload", "milestone"].includes(mod.testType)) return [];
        return [{ id: `modapproved-${e.id}-${mid}`, t: `Your submission for "${mod.title}" was approved — the next module is unlocked` }];
      });
    }),
    // More attempts approved on a timed quick check.
    ...liveStudent.enrollments.flatMap((e) => Object.entries(e.timed || {}).filter(([, t]) => t.approvedAt).map(([mid, t]) => ({ id: `tappr-${e.id}-${mid}-${t.approvedAt}`, t: `Fidelia gave you more attempts on "${courses.find((c) => c.id === e.courseId)?.modules.find((m) => String(m.id) === String(mid))?.title || "your quick check"}"`, at: t.approvedAt }))),
    // Fidelia reassigned a quick check she had edited after the student passed it.
    ...liveStudent.enrollments.flatMap((e) => Object.entries(e.redo || {}).map(([mid, r]) => ({ id: `redo-${e.id}-${mid}-${r.at}`, t: `Fidelia updated a quick check for you to redo: "${courses.find((c) => c.id === e.courseId)?.modules.find((m) => String(m.id) === String(mid))?.title || "a module"}"`, at: r.at }))),
    // A remark Fidelia left on a quick check (any outcome, including ones that passed by themselves).
    ...liveStudent.enrollments.flatMap((e) => (e.quickChecks || []).filter((q) => q.remark && q.remarkAt).map((q) => ({ id: `qcremark-${e.id}-${q.id}-${q.remarkAt}`, t: `Fidelia left a remark on "${courses.find((c) => c.id === e.courseId)?.modules.find((m) => m.id === q.moduleId)?.title || "your quick check"}"`, at: q.remarkAt }))),
    ...liveStudent.enrollments.filter((e) => e.certificateReady).map((e) => ({ id: `cert-${e.id}`, t: "Your certificate is ready to download" })),
    ...liveStudent.enrollments.filter((e) => { const c = courses.find((x) => x.id === e.courseId); return !e.certificateReady && c?.certificateTemplate && courseEligibility(tasks, c, e, liveStudent.id).eligible; }).map((e) => ({ id: `certopen-${e.id}`, t: `Your certificate for ${courses.find((c) => c.id === e.courseId).title} is ready` })),
    // Only notices posted since notices started carrying a time (older ones
    // have none), and only until the student has marked it seen on the board.
    ...notices.filter((n) => n.postedAt && noticeReaches(n, liveStudent) && !(n.seenBy || []).includes(liveStudent.id)).map((n) => ({ id: `notice-${n.id}`, t: `New notice: ${noticePlain(n.text).length > 70 ? noticePlain(n.text).slice(0, 70) + "…" : noticePlain(n.text)}`, at: n.postedAt })),
    // Every class meant for them, not only ones they were tagged on -- see
    // meetingBellItems in data.js for who counts and what "soon" means.
    ...meetingBellItems(courses, liveStudent, Date.now()),
  ] : [];

  return (
    <div className="lms-root" style={{ "--accent": brandAccent(brand.accent) }}>
      {saveError && (
        <div className="fixed left-1/2 z-[999] flex items-center gap-3 rounded-xl px-5 py-3 text-[13px]" style={{ top: 16, transform: "translateX(-50%)", background: "var(--bad-fill)", color: "#FAF6EC", boxShadow: "0 14px 30px -10px rgba(0,0,0,.35)", fontWeight: 600 }}>
          {saveError}
          <button onClick={() => setSaveError("")} className="f-label text-[11px]" style={{ opacity: .85 }}>Dismiss</button>
        </div>
      )}
      {page === "landing" && (isAdminSession || teamAccess || liveStudent) && (
        <button onClick={() => setPage(isAdminSession || teamAccess ? "adminDash" : "studentDash")} className="fixed z-[999] f-label text-[11px] px-4 py-2 rounded-full" style={{ bottom: 20, left: 18, minHeight: 46, padding: "0 20px", fontSize: 15, background: "#231C40", color: "#FAF6EC", fontWeight: 500, boxShadow: "0 10px 22px -10px rgba(0,0,0,.4)" }}>Back to dashboard</button>
      )}
      {sharedResourceId && resources.find((r) => r.id === sharedResourceId) && (
        <ResourceDetail
          resource={resources.find((r) => r.id === sharedResourceId)}
          onClose={() => { setSharedResourceId(null); window.history.replaceState({}, "", window.location.pathname); }}
          onBrowseMore={() => { setSharedResourceId(null); window.history.replaceState({}, "", window.location.pathname); setPage("resources"); }}
        />
      )}
      {page === "landing" && <Landing waitlistBanner={<WaitlistBanner waitlists={waitlists} courses={courses} onJoin={(id) => { setActiveWaitlistId(id); setPage("waitlist"); }} />} courses={courses} resources={resources} testimonials={testimonials} faqs={faqs} brand={brand} onSignIn={() => setPage("login")} onSignUp={(courseId) => { setPresetCourseId(typeof courseId === "string" ? courseId : null); setApplyingAsExisting(null); setPage("signup"); }} onViewCourses={() => setPage("courses")} onViewResources={() => setPage("resources")} onViewCourseDetail={(id) => { setViewCourseId(id); setPage("courseDetail"); }} onViewTestimonials={() => setPage("testimonials")} />}
      {page === "waitlist" && (!waitlistsLoaded ? <div className="min-h-screen flex items-center justify-center text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div> : <WaitlistPage waitlist={waitlists.find((w) => w.id === activeWaitlistId && w.active && !w.kind)} courses={courses} onBack={() => { if (waitlistLinkId) { window.location.href = window.location.pathname; return; } setPage("landing"); }} />)}
      {page === "classPage" && <React.Suspense fallback={<div style={{ minHeight: "100vh", background: "#fff" }} />}><ClassPage linkId={classLinkId} /></React.Suspense>}
      {page === "testimonialForm" && <React.Suspense fallback={<div style={{ minHeight: "100vh", background: "#fff" }} />}><TestimonialFormPage formId={testimonialLinkId} courses={courses} /></React.Suspense>}
      {page === "courses" && <CoursesIndex courses={courses} onBack={() => setPage("landing")} onOpen={(id) => { setViewCourseId(id); setPage("courseDetail"); }} />}
      {page === "courseDetail" && !viewCourse && !coursesLoaded && <div className="min-h-screen flex items-center justify-center text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div>}
      {page === "courseDetail" && viewCourse && <CourseDetail course={viewCourse} testimonials={testimonials} brand={brand} onBack={() => setPage("courses")} onApply={(id) => { setPresetCourseId(id); setApplyingAsExisting(null); setPage("signup"); }} onViewTestimonials={() => setPage("testimonials")} />}
      {page === "resources" && <ResourcesPage resources={resources} onBack={() => setPage("landing")} />}
      {page === "testimonials" && <TestimonialsPage testimonials={testimonials} brand={brand} onBack={() => setPage("landing")} />}
      {page === "signup" && applyLinkId && !coursesLoaded && !applyingAsExisting && <div className="min-h-screen flex items-center justify-center text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div>}
      {page === "signup" && (coursesLoaded || !applyLinkId || applyingAsExisting) && <ApplicationForm courses={courses} cohorts={cohorts} presetCourseId={presetCourseId} existingUser={applyingAsExisting} onSubmit={submitApplication} onCancel={() => setPage(applyingAsExisting ? (applyingAsExisting.isReapplicant ? "inReview" : applyingAsExisting.isTeamMember ? "adminDash" : "studentDash") : "landing")} />}
      {page === "login" && <SignInScreen students={students} applicants={applicants} onBack={() => setPage("landing")} onSignIn={handleSignIn} onForgotPassword={handleForgotPassword} onEnterStudent={(s) => { setActiveStudent(s); setPage("studentDash"); }} onEnterApplicant={(a) => { setActiveApplicant(a); setPage("inReview"); }} onEnterAdmin={() => setPage("adminDash")} />}
      {page === "inReview" && liveApplicant && (liveApplicant.status === "reviewed" || liveApplicant.status === "receipt") && <PaymentPage key={liveApplicant.id} applicant={liveApplicant} course={courses.find((c) => c.id === liveApplicant.courseId)} brand={brand} onPaid={applicantPaid} onExit={teamAccess ? () => setPage("adminDash") : handleSignOut} exitLabel={teamAccess ? "Back to dashboard" : "Sign out"} />}
      {page === "inReview" && liveApplicant && liveApplicant.status !== "reviewed" && liveApplicant.status !== "receipt" && <InReviewScreen applicant={liveApplicant} onApplyAgain={reapplyCourses.length > 0 && !teamAccess ? startReapply : undefined} onExit={teamAccess ? () => setPage("adminDash") : handleSignOut} exitLabel={teamAccess ? "Back to dashboard" : "Sign out"} />}
      {page === "resetPassword" && (
        <div className="min-h-screen flex items-center justify-center px-6">
          <div className="reveal in w-full max-w-[420px]">
            <div className="flex flex-col items-center text-center mb-8"><LogoMark height={80} /><div className="f-label text-[13px] mt-5 mb-1 accent-text">Reset password</div><h2 className="f-display text-[26px]" style={{ fontWeight: 600 }}>Choose a new password.</h2></div>
            <div className="card rounded-2xl p-7 flex flex-col gap-4" style={{ boxShadow: "0 20px 50px -24px rgba(38,32,25,0.16)" }}>
              {resetDone ? (
                <>
                  <div className="text-[14px] accent-text">Your password's been updated — you're signed in.</div>
                  <button onClick={() => { setResetDone(false); setNewPassword(""); supabase.auth.getSession().then(({ data }) => loadForSession(data.session)); }} className="btn-primary rounded-lg py-3 text-[15px]">Continue</button>
                </>
              ) : (
                <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submitNewPassword(); }}>
                  <Field label="New password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" />
                  {resetError && <div className="text-[13px]" style={{ color: "var(--bad)" }}>{resetError}</div>}
                  <button type="submit" disabled={resetSaving} className="btn-primary rounded-lg py-3 text-[15px]">{resetSaving ? "Saving…" : "Save new password"}</button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
      {page === "linkExpired" && <LinkExpired onSend={handleForgotPassword} onSignIn={() => { window.history.replaceState({}, "", window.location.pathname); setPage("login"); }} />}
      {page === "teamSignup" && (
        <div className="min-h-screen flex items-center justify-center px-6">
          <div className="reveal in w-full max-w-[400px]">
            <div className="flex flex-col items-center text-center mb-8"><LogoMark height={80} /><div className="f-label text-[13px] mt-5 mb-1 accent-text">Join the team</div><h2 className="f-display text-[26px]" style={{ fontWeight: 600 }}>{teamAwaitingConfirm ? "Check your email." : "Set up your account."}</h2></div>
            <div className="card rounded-2xl p-7 flex flex-col gap-4" style={{ boxShadow: "0 20px 50px -24px rgba(38,32,25,0.16)" }}>
              {teamAwaitingConfirm ? (
                <p className="text-[14px] text-center" style={{ color: "var(--mut)" }}>We've sent a confirmation link to <strong>{teamEmail}</strong>. Open it on this device and you'll be signed straight in.</p>
              ) : signedInAs ? (
                <>
                  <p className="text-[14px] leading-relaxed" style={{ color: "var(--mut)" }}>This browser is already signed in as <strong style={{ wordBreak: "break-all" }}>{signedInAs}</strong>. Only one person can be signed in at a time, so setting up a team member here would sign that account out.</p>
                  <p className="text-[14px] leading-relaxed" style={{ color: "var(--mut)" }}>Send this link to your team member to open on their own phone or laptop.</p>
                  <button onClick={() => supabase.auth.getSession().then(({ data }) => loadForSession(data.session, false))} className="btn-primary rounded-lg py-3 text-[15px]">Go to my dashboard</button>
                  <button onClick={async () => { await signOut(); setIsAdminSession(false); setTeamAccess(null); setSignedInAs(null); }} className="text-[13px]" style={{ color: "var(--mut)" }}>Sign out and set up a team member here</button>
                </>
              ) : teamStep === "email" ? (
                <>
                  <p className="text-[13px]" style={{ color: "var(--mut)" }}>Enter the email address you were invited with.</p>
                  <Field label="Email" value={teamEmail} onChange={(e) => setTeamEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitTeamEmail()} />
                  {teamError && (
                    <div className="text-[13px]" style={{ color: "var(--bad)" }}>
                      {teamError}
                      {teamError.includes("hasn't been invited") && (
                        <div className="mt-2">
                          <button onClick={() => setPage("landing")} className="text-[13px]" style={{ color: "var(--accent)", fontWeight: 600, textDecoration: "underline" }}>Not meant to be here? Go to the sign-up page instead →</button>
                        </div>
                      )}
                    </div>
                  )}
                  <button disabled={teamChecking} onClick={submitTeamEmail} className="btn-primary rounded-lg py-3 text-[15px]">{teamChecking ? "Checking…" : "Continue"}</button>
                </>
              ) : (
                <>
                  <p className="text-[13px]" style={{ color: "var(--mut)" }}>You've been invited to FJ Room as <strong>{teamRoleLabel}</strong>. Create a password to get started, {teamName.split(" ")[0]}.</p>
                  <Field label="Password" type="password" value={teamPassword} onChange={(e) => setTeamPassword(e.target.value)} placeholder="At least 6 characters" onKeyDown={(e) => e.key === "Enter" && submitTeamPassword()} />
                  {teamError && <div className="text-[13px]" style={{ color: "var(--bad)" }}>{teamError}</div>}
                  <button disabled={teamSubmitting} onClick={submitTeamPassword} className="btn-primary rounded-lg py-3 text-[15px]">{teamSubmitting ? "Creating…" : "Create account"}</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {page === "checkEmail" && (
        <div className="min-h-screen flex items-center justify-center px-6 text-center">
          <div className="reveal in max-w-[420px]">
            <LogoMark height={64} />
            <div className="f-label text-[13px] mt-6 mb-3 accent-text">Check your email</div>
            <h1 className="f-display text-[26px] mb-4" style={{ fontWeight: 600 }}>Confirm your email to continue.</h1>
            <p className="text-[15px] leading-relaxed mb-8" style={{ color: "var(--mut)" }}>We've sent a confirmation link to <strong>{pendingConfirmEmail}</strong>. Open it and tap the link — it'll bring you right back here, and your application will be submitted automatically. Don't see it? Check your spam/junk folder too.</p>
            <button onClick={() => setPage("landing")} className="f-label text-[12px]" style={{ color: "var(--mut2)" }}>Back to home</button>
          </div>
        </div>
      )}
      {page === "couldNotLoad" && (
        <div className="min-h-screen flex items-center justify-center px-6 text-center">
          <div className="reveal in max-w-[420px]">
            <LogoMark height={64} />
            <h1 className="f-display text-[26px] mt-6 mb-4" style={{ fontWeight: 600 }}>We couldn't load your dashboard.</h1>
            <p className="text-[15px] leading-relaxed mb-8" style={{ color: "var(--mut)" }}>You're still signed in. The connection dropped while we were opening your account.</p>
            <button onClick={() => supabase.auth.getSession().then(({ data }) => loadForSession(data.session, true))} className="btn-primary rounded-lg px-6 py-3 text-[15px]">Try again</button>
          </div>
        </div>
      )}
      {page === "accountNotFound" && (
        <div className="min-h-screen flex items-center justify-center px-6 text-center">
          <div className="reveal in max-w-[420px]">
            <LogoMark height={64} />
            <div className="f-label text-[13px] mt-6 mb-3 accent-text">Account not found</div>
            <h1 className="f-display text-[26px] mb-4" style={{ fontWeight: 600 }}>We can't find an application for this account.</h1>
            <p className="text-[15px] leading-relaxed mb-8" style={{ color: "var(--mut)" }}>You're signed in, but there's no application on file for this email. If you started applying before and it didn't go through, please apply again.</p>
            <div className="flex flex-col gap-3">
              <button onClick={() => setPage("signup")} className="btn-primary rounded-lg py-3 text-[15px]">Apply again</button>
              <button onClick={handleSignOut} className="f-label text-[12px]" style={{ color: "var(--mut2)" }}>Sign out</button>
            </div>
          </div>
        </div>
      )}
      {page === "studentDash" && liveStudent && pendingEnrollment && <CodeRedeemScreen student={liveStudent} enrollment={pendingEnrollment} onRedeem={() => redeemCode(pendingEnrollment.id)} onExit={handleSignOut} />}
      {page === "studentDash" && liveStudent && !pendingEnrollment && (
        <React.Suspense fallback={<LazyLoadingScreen />}>
          <MyCourses taskStore={taskStore} onLearned={noteLearning} onApplicantPaid={applicantPaid} student={liveStudent} setStudents={syncStudents} courses={courses} cohorts={cohorts} applicants={applicants} tasks={tasks} setTasks={syncTasks} resources={resources} community={community} setCommunity={syncCommunity} notices={notices.filter((n) => noticeReaches(n, liveStudent))} setNotices={syncNotices} directThreads={directThreads} setDirectThreads={syncDirectThreads} allStudents={students} brand={brand} onExit={handleSignOut} onViewSite={() => setPage("landing")} onApplyMore={(courseId) => { setApplyingAsExisting(liveStudent); setPresetCourseId(courseId || null); setPage("signup"); }} notifItems={studentNotifItems} notifSeen={notifSeen} onMarkSeen={syncNotifSeen} notifCleared={notifCleared} onClearNotif={syncNotifCleared} />
        </React.Suspense>
      )}
      {page === "adminDash" && teamAccess && teamViewMode === "student" && liveStudent && (
        <React.Suspense fallback={<LazyLoadingScreen />}>
          <MyCourses taskStore={taskStore} onLearned={noteLearning} onApplicantPaid={applicantPaid} student={liveStudent} setStudents={syncStudents} courses={courses} cohorts={cohorts} applicants={applicants} tasks={tasks} setTasks={syncTasks} resources={resources} community={community} setCommunity={syncCommunity} notices={notices.filter((n) => noticeReaches(n, liveStudent))} setNotices={syncNotices} directThreads={directThreads} setDirectThreads={syncDirectThreads} allStudents={students} brand={brand} onExit={handleSignOut} onViewSite={() => setPage("landing")} onApplyMore={(courseId) => { setApplyingAsExisting(liveStudent); setPresetCourseId(courseId || null); setPage("signup"); }} notifItems={studentNotifItems} notifSeen={notifSeen} onMarkSeen={syncNotifSeen} notifCleared={notifCleared} onClearNotif={syncNotifCleared} onSwitchToTeamAdmin={() => setTeamViewMode("admin")} />
        </React.Suspense>
      )}
      {page === "adminDash" && !(teamAccess && teamViewMode === "student") && (
        <React.Suspense fallback={<LazyLoadingScreen />}>
          <AdminDashboard taskStore={taskStore} courses={courses} setCourses={syncCourses} students={students} setStudents={syncStudents} onRemoveStudent={removeStudent} onJoinStudents={joinStudents} applicants={applicants} setApplicants={syncApplicants} onRemoveApplicant={removeApplicant} onAcceptApplicant={acceptApplicant} cohorts={cohorts} setCohorts={syncCohorts} tasks={tasks} setTasks={syncTasks} resources={resources} onAddResource={addResource} onEditResource={editResource} onRemoveResource={removeResource} community={community} setCommunity={syncCommunity} notices={notices} setNotices={syncNotices} directThreads={directThreads} setDirectThreads={syncDirectThreads} testimonials={testimonials} setTestimonials={syncTestimonials} faqs={faqs} setFaqs={syncFaqs} brand={brand} setBrand={syncBrand} adminProfile={adminProfile} setAdminProfile={syncAdminProfile} onExit={handleSignOut} onViewSite={() => setPage("landing")} notifItems={adminNotifItems} notifSeen={notifSeen} onMarkSeen={syncNotifSeen} notifCleared={notifCleared} onClearNotif={syncNotifCleared} teamAccess={teamAccess} onSwitchToStudent={teamAccess ? () => {
            if (liveStudent) { setTeamViewMode("student"); return; }
            // Not enrolled anywhere yet -- same "apply" flow any brand-new
            // visitor uses, skipping straight to picking a course since
            // they're already signed in (existingUser mode on the form).
            const myPendingApplicant = [...applicants].reverse().find((a) => a.email.toLowerCase() === teamAccess.email.toLowerCase() && a.status === "pending");
            if (myPendingApplicant) { setActiveApplicant(myPendingApplicant); setPage("inReview"); return; }
            setApplyingAsExisting({ isTeamMember: true, name: teamAccess.name, email: teamAccess.email, cohortId: null, enrollments: [] });
            setPresetCourseId(null);
            setPage("signup");
          } : null} onUpdateTeamAccess={(patch) => setTeamAccess((prev) => prev ? { ...prev, ...patch } : prev)} />
        </React.Suspense>
      )}
    </div>
  );
}

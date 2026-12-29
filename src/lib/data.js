import { inCohort } from "./cohort.js";
// Seed/mock data and small pure helpers shared across the app.

export const ADMIN_EMAIL = "fjroomm@gmail.com";

// A full date + time for list rows (applicants, submissions) where knowing
// exactly when something happened matters more than a glance -- she asked
// for this specifically after noticing neither showed one at all.
export function formatDateTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// "5m ago" style, for the notification panel -- falls back to a short date
// once something's more than a day old, so "3 weeks ago" doesn't sit there
// forever next to things that still need a decision.
// "Today, 3:40 PM" / "Yesterday, 3:40 PM" / "Tomorrow, 6:00 PM" / "Fri 14 Nov, 6:00 PM"
// (year added only when it isn't this year) -- the day always shows, so a time
// is never ambiguous about which day it was.
export function formatDayTime(ts, now = new Date()) {
  const d = new Date(ts);
  if (!ts || isNaN(d)) return "";
  const t = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const same = (a, b) => a.toDateString() === b.toDateString();
  const shift = (n) => { const x = new Date(now); x.setDate(x.getDate() + n); return x; };
  if (same(d, now)) return `Today, ${t}`;
  if (same(d, shift(-1))) return `Yesterday, ${t}`;
  if (same(d, shift(1))) return `Tomorrow, ${t}`;
  const date = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
  return `${date}, ${t}`;
}
// "Today" / "Yesterday" / "Mon 10 Nov" -- the day heading in a chat.
export function formatDayLabel(ts, now = new Date()) {
  const d = new Date(ts);
  if (!ts || isNaN(d)) return "";
  const same = (a, b) => a.toDateString() === b.toDateString();
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (same(d, now)) return "Today";
  if (same(d, y)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}
// Fresh things read as "12m ago"; anything older than an hour shows the day
// and time ("Today, 3:40 PM", "Yesterday, 9:15 AM", "Mon 10 Nov, 2:00 PM").
export function formatWhen(ts, now = new Date()) {
  if (!ts) return "";
  const mins = Math.floor((now.getTime() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return formatDayTime(ts, now);
}
export function formatRelativeTime(ts) {
  if (!ts) return "";
  const diffMs = Date.now() - new Date(ts).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// The full set of admin tabs a team member's access can be built from.
// "profile" and "team" are deliberately excluded -- profile is always
// available (it's their own account), and managing the roster itself
// stays owner-only, matching the SQL policies on team_members.
export const TEAM_PERMISSION_TABS = [
  { group: "Content", items: [
    { id: "overview", label: "Overview" },
    { id: "courses", label: "Courses" },
    { id: "cohorts", label: "Cohorts" },
    { id: "library", label: "Library" },
    { id: "meetings", label: "Virtual Meetings" },
  ] },
  { group: "People", items: [
    { id: "applicants", label: "Applicants" },
    { id: "students", label: "Students" },
    { id: "gradebook", label: "Gradebook" },
    { id: "submissions", label: "Submissions" },
    { id: "tasks", label: "Tasks" },
  ] },
  { group: "Community", items: [
    { id: "certificates", label: "Certificates" },
    { id: "testimonials", label: "Testimonials" },
    { id: "faq", label: "FAQ" },
    { id: "chat", label: "Chat" },
    { id: "community", label: "Community" },
    { id: "notice", label: "Notice Board" },
  ] },
  { group: "Settings", items: [
    { id: "branding", label: "Branding" },
  ] },
];

// Every tab on a student's enrollment dashboard, toggleable individually --
// a cohort ending doesn't have to mean cutting someone off entirely, just
// the learning side, while Library/Certificate/Chat/Community/Notice Board
// can stay open. Scoped per enrollment (enrollment.restrictedTabs, absent
// or empty = full access) rather than per student, since one student can
// have more than one enrollment with different cohorts and end dates.
export const STUDENT_ACCESS_TABS = [
  { group: "Learning", items: [
    { id: "path", label: "Your Path", sub: "Modules, lectures, quick checks" },
    { id: "meetings", label: "Virtual Meetings" },
    { id: "tasks", label: "Tasks", sub: "Assigned tasks & the capstone" },
    { id: "submissions", label: "My Submissions", sub: "Their own answers, scores and what was sent back" },
  ] },
  { group: "Community & support", items: [
    { id: "library", label: "Resource Library", sub: "Downloadable slide decks & files" },
    { id: "certificate", label: "Certificate" },
    { id: "studentId", label: "Student ID" },
    { id: "chat", label: "Chat" },
    { id: "community", label: "Community" },
    { id: "notice", label: "Notice Board" },
  ] },
];


export const FONT_STYLE = `
  .lms-root { font-family:'Lexend','Trebuchet MS',sans-serif; background:var(--page); color:var(--ink); --accent:#54408F; font-size:16px;
    --page:#FAF6EC; --card:#FFFFFF; --panel:#F8F6FC; --tint:#EFECF7; --ink:#231C40; --ink2:#443C63; --mut:#5B5575; --mut2:#6B6487; --line:#E3DEEC; --line2:#CFC8DE;
    --fill:var(--accent); --bad:#A8402F; --bad-fill:#A8402F; --good-fill:#286B44; --bad-bg:#FBEAE7; --good:#286B44; --good-bg:#E4F3E9; --warn:#6B5516; --warn-bg:#FBF3DC; }
  .lms-root .f-display { font-weight:500 !important; letter-spacing:-.015em; font-style:normal !important; text-wrap:balance; }
  .lms-root h1.f-display, .lms-root h2.f-display { line-height:1.16; }
  .fj-logo { background:#231C40; border-radius:18%; padding:.45em .55em; box-sizing:border-box; }
  .app-side .fj-logo { background:none; padding:0; }
  .f-label { font-weight:500; }
  .f-code { font-variant-numeric:tabular-nums; }
  .lms-root :focus-visible { outline:3px solid color-mix(in srgb, var(--accent) 55%, white); outline-offset:2px; }
  .lms-root * { box-sizing:border-box; }
  @keyframes riseIn { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:none} }
  .reveal { opacity:0; } .reveal.in { animation: riseIn .45s cubic-bezier(.2,.8,.3,1) both; }
  @keyframes growLine { from{transform:scaleY(0)} to{transform:scaleY(1)} }
  .grow-line { transform-origin:top; animation:growLine 1.1s cubic-bezier(.22,1,.36,1) both; }
  @keyframes softPulse { 0%,100%{box-shadow:0 0 0 0 color-mix(in srgb, var(--accent) 30%, transparent)} 50%{box-shadow:0 0 0 9px color-mix(in srgb, var(--accent) 0%, transparent)} }
  .pulse-ring { animation: softPulse 2.4s ease-in-out infinite; }
  @keyframes bellRing { 0%,100%{transform:rotate(0)} 10%{transform:rotate(14deg)} 20%{transform:rotate(-12deg)} 30%{transform:rotate(9deg)} 40%{transform:rotate(-6deg)} 50%{transform:rotate(0)} }
  .bell-ring { animation: bellRing 2.2s ease-in-out infinite; transform-origin: top center; }
  @keyframes helpPulse { 0%,100%{box-shadow:0 0 0 0 rgba(28,111,160,.35)} 50%{box-shadow:0 0 0 12px rgba(28,111,160,0)} }
  .help-pulse { animation: helpPulse 2.6s ease-in-out infinite; }
  .btn-primary { background:var(--fill); color:#FAF6EC; transition:filter .18s ease,transform .18s ease; }
  .btn-primary:hover { filter:brightness(1.12); }
  .btn-primary:active,.btn-soft:active,.btn-ghost:active { transform:translateY(1px); }
  .btn-primary:disabled { opacity:.45; cursor:not-allowed; box-shadow:none; }
  .btn-primary:disabled:hover { filter:none; transform:none; }
  .btn-ghost { border:1.5px solid currentColor; color:var(--accent); transition:all .18s ease; }
  .btn-ghost:hover { background:color-mix(in srgb, var(--accent) 8%, transparent); }
  .btn-soft { background:color-mix(in srgb, var(--accent) 14%, var(--card)); color:var(--accent); transition:all .18s ease; }
  .btn-soft:hover { background:color-mix(in srgb, var(--accent) 22%, var(--card)); }
  .tint-badge { background:color-mix(in srgb, var(--accent) 14%, var(--card)); color:var(--accent); }
  .accent-text { color:var(--accent); }
  .node-line-done { background:var(--accent); }
  .node-line-locked { background: repeating-linear-gradient(to bottom,var(--line2) 0,var(--line2) 4px,transparent 4px,transparent 9px); }
  .card { background:var(--card); border:1px solid var(--line); }
  .card-pop { transition: transform .22s cubic-bezier(.22,1,.36,1), box-shadow .22s ease; }
  .card-pop:hover { transform: translateY(-3px); border-color:var(--accent); }
  .input-field { background:var(--card); border:1.5px solid var(--line2); color:var(--ink); font-family:inherit; width:100%; font-size:16px; min-height:46px; }
  input::-ms-reveal, input::-ms-clear { display:none; }
  .input-field:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 3px color-mix(in srgb, var(--accent) 14%, transparent); }
  .fj-search::-webkit-search-cancel-button, .fj-search::-webkit-search-decoration { -webkit-appearance:none; display:none; }
  .book-tab { background:var(--tint); }
  .side-active { background:color-mix(in srgb, var(--accent) 14%, var(--card)); color:var(--accent); }
  @keyframes modalIn { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:none} }
  .modal-in { animation: modalIn .3s cubic-bezier(.22,1,.36,1) both; }
  .progress-track { background:var(--tint); border-radius:99px; overflow:hidden; }
  .progress-fill { background:var(--fill); height:100%; border-radius:99px; transition:width .5s ease; }
  .rich-content { overflow-wrap:break-word; word-break:break-word; }
  .rich-content h1, .rich-content h2, .rich-content h3 { font-weight:500; letter-spacing:-.01em; margin:18px 0 10px; }
  .rich-content h1 { font-size:22px; } .rich-content h2 { font-size:20px; } .rich-content h3 { font-size:18px; }
  .rich-content p { margin:0 0 12px; } .rich-content p:empty { min-height:12px; }
  .rich-content ul, .rich-content ol { margin:0 0 12px; padding-left:22px; }
  .rich-content ul { list-style-type:disc; } .rich-content ol { list-style-type:decimal; }
  .rich-content ul ul { list-style-type:circle; } .rich-content ol ol { list-style-type:lower-alpha; }
  .rich-content li { display:list-item; }
  .rich-content li { margin-bottom:4px; }
  .rich-content blockquote { margin:0 0 12px; padding:14px 18px; background:var(--tint); border-radius:14px; color:var(--ink2); }
  .rich-content a { color:var(--accent); text-decoration:underline; text-underline-offset:2px; }
  .rich-content a:hover { opacity:0.8; }
  .rich-content > *:first-child { margin-top:0; }
  .rich-content .rt-figure { margin:16px 0; }
  .rich-content .rt-figure img { max-width:100%; max-height:420px; border-radius:10px; display:block; }
  .rich-content .rt-figure[style*="text-align: center"], .rich-content .rt-figure[style*="text-align: center"] img { margin-left:auto; margin-right:auto; }
  .rich-content .rt-figure[style*="text-align: right"], .rich-content .rt-figure[style*="text-align: right"] img { margin-left:auto; }
  .rich-content .rt-figure figcaption { font-size:13px; color:var(--mut); margin-top:6px; }
  /* inside the app: clean white, with the dark side menu */
  .app-ui { --page:#FFFFFF; background:var(--page); color:var(--ink); transition:background .2s ease,color .2s ease; }
  /* nothing smaller than 13px inside the app */
  .app-ui [class*="text-[9"],.app-ui [class*="text-[10"],.app-ui [class*="text-[11"],.app-ui [class*="text-[12"] { font-size:13px; }
  [data-fjmode="dark"] .app-ui, [data-fjmode="dark"] .ldr { --page:#17132A; --card:#211B3B; --panel:#1D1833; --tint:#322A55; --ink:#F2EFFB; --ink2:#DAD4EE; --mut:#B9B2D6; --mut2:#A79FC9; --line:#372F5C; --line2:#554A80;
    --accent:#BBA9F2; --fill:#6D55B8; --bad:#F2A093; --good-fill:#3C8259; --bad-bg:#4A2430; --good:#8FD3A9; --good-bg:#1F3D33; --warn:#E9CE8A; --warn-bg:#423719; color-scheme:dark; }
  [data-fjmode="dark"] .app-ui .rich-content :not(a) { color:inherit !important; background-color:transparent !important; }
  [data-fjmode="dark"] .app-ui .rich-content blockquote { background-color:var(--tint) !important; }
  .app-side, [data-fjmode="dark"] .app-ui .app-side { background:#231C40; color:#D8D3EE; --ink:#FFFFFF; --ink2:#D8D3EE; --mut:#C2BBDD; --mut2:#B6AED6; --tint:#3A3160; --line:#3A3160; scrollbar-width:thin; scrollbar-color:#54408F transparent; }
  .app-side .accent-text { color:#D9D0F5; }
  .app-side .side-active { background:#FFFFFF; color:#231C40; }
  .app-side button:not(.side-active):hover { background:#ffffff12; }
  @media (prefers-reduced-motion: reduce) { .lms-root *, .lms-root *::before, .lms-root *::after { animation-duration:.01ms !important; animation-iteration-count:1 !important; transition-duration:.01ms !important; } }
`;

// ---------------- data ----------------
export const seedCourses = [
  {
    id: "va", title: "Virtual Assistant Foundations", tagline: "From zero to your first paid client.",
    audience: "Aspiring VAs ready to land their first client",
    description: "Eight modules that take a beginner from zero to booking real client work.",
    level: "Beginner", durationWeeks: 8, status: "live", image: null,
    outcomes: ["Run inbox & calendar systems like a pro", "Use AI tools responsibly to save real hours", "Land and onboard your first client", "Build a real portfolio piece"],
    applicationQuestions: ["Have you done any virtual assistant or admin support work before?", "Do you have reliable access to a laptop and internet?", "Have you used tools like Google Workspace or Notion before?", "What's your main reason for wanting to take this course?", "Who referred you to FJ Room, if anyone?"],
    testimonialIds: ["te1", "te3"],
    modules: [
      { id: 1, title: "Introduction to the VA World", brief: "What VAs actually do, and where the work lives.", notes: "Virtual assistance covers a wide range of remote support work — inbox management, scheduling, research, content support, and more.", videoUrl: "", slideUrl: "", testType: "checklist" },
      { id: 2, title: "Skills Self-Assessment & Growth Plan", brief: "Map what you already have and what to build next.", notes: "Before you can pitch yourself, you need a clear map of what you already bring and where the gaps are.", videoUrl: "", slideUrl: "", testType: "written", questionPrompt: "List 3 skills you already have, 1 honest gap, and one concrete next step to close it.", markingGuide: "Look for: a specific skill list, at least one honest gap, and a concrete next step." },
      { id: 3, title: "Essential Productivity Tools", brief: "Calendars, docs, and task boards you'll use daily.", notes: "Google Workspace, Notion, and task boards like Trello or Asana form the backbone of a VA's daily toolkit.", videoUrl: "", slideUrl: "", testType: "multiple-choice", passPct: 70, quiz: [{ q: "Which tool is best for shared, real-time document editing?", options: ["Google Docs", "A printed notebook", "Email attachments"], correct: 0 }, { q: "What's the main benefit of a task board like Trello?", options: ["It looks nice", "Visualizing work status across a team", "It replaces email entirely"], correct: 1 }] },
      { id: 4, title: "Professional Support Tasks for VAs", brief: "Inbox, calendar, and admin work done right.", notes: "Inbox triage, calendar management, and travel coordination are core VA deliverables.", videoUrl: "", slideUrl: "", testType: "multiple-choice", passPct: 70, quiz: [{ q: "What's the first step in inbox triage?", options: ["Delete everything", "Sort by urgency and sender", "Reply to every email immediately"], correct: 1 }], meetings: [{ id: "mt1", label: "Tuesday live class", date: "2026-02-10T17:00", link: "https://meet.google.com/fj-room-va-tue" }, { id: "mt2", label: "Thursday live class", date: "2026-02-12T17:00", link: "https://meet.google.com/fj-room-va-thu" }] },
      { id: 5, title: "AI for VAs", brief: "Tools that save real hours, used responsibly.", notes: "AI tools can save hours on drafting, summarizing, and research — but they need oversight.", videoUrl: "", slideUrl: "", testType: "file-upload", proofType: "document", questionPrompt: "Upload a PDF or DOCX walking through one AI-assisted workflow you used this week.", markingGuide: "Accept PDF or DOCX only. Look for a completed AI-assisted workflow writeup." },
      { id: 6, title: "Building Your Professional Presence", brief: "Resume, pitch, and cover letter that land interviews.", notes: "Your resume, pitch, and portfolio are what get you noticed.", videoUrl: "", slideUrl: "", testType: "written", markingGuide: "Look for a clear, specific pitch tailored to one niche." },
      { id: 7, title: "Finding Your First Client", brief: "Where real clients are, and how to reach them.", notes: "Most first clients come from warm outreach and niche communities, not cold job boards.", videoUrl: "", slideUrl: "", testType: "multiple-choice", passPct: 70, quiz: [{ q: "Which is usually the strongest source of a first client?", options: ["Cold job board applications only", "Your existing network and warm referrals", "Paid ads"], correct: 1 }] },
      { id: 8, title: "Mock Project, Portfolio & Next Steps", brief: "A real case study for your portfolio.", notes: "You'll complete one full mock project end-to-end and turn it into a portfolio case study.", videoUrl: "", slideUrl: "", testType: "file-upload", proofType: "document", markingGuide: "Accept PDF, DOCX, or a shared link. Look for a complete before/after case study." },
    ],
  },
  { id: "cs", title: "Content Creation & Strategy", tagline: "Plan, create, and grow with real strategy.", audience: "Freelancers building a content-led business", description: "Plan, create, and grow with real strategy, not guesswork.", level: "Intermediate", durationWeeks: 6, status: "live", image: null, outcomes: ["Build a content strategy from scratch", "Plan a month of content in an afternoon"], applicationQuestions: ["Have you managed a brand's content before?", "Which platforms are you focused on?", "What's your main content goal right now?"], testimonialIds: ["te2"], modules: [{ id: 1, title: "Understanding Content", brief: "What makes content actually work.", notes: "We start with what content is really for, before touching a single platform.", videoUrl: "", slideUrl: "", testType: "checklist" }] },
];

export const seedCohorts = [
  { id: "diamond", name: "Diamond Cohort", startDate: "2026-01-06", endDate: "2026-06-30", status: "active", courseIds: ["va", "cs"], unlockedCourseIds: ["va"] },
];

export const seedApplicants = [];

export const seedStudents = [];

export const seedResources = [
  { id: "r1", courseId: "va", folder: "Module 1 resources", title: "VA industry overview", description: "A quick map of common VA niches — what each involves and who it suits.", type: "Doc", url: "https://docs.google.com", file: null, kind: "link", visibility: "course", isPublic: false },
  { id: "r3", courseId: "va", folder: "Free downloads", title: "Weekly Planning Template", description: "Plan your working week in one page, built for VA workloads.", type: "Doc", url: "https://docs.google.com", file: null, kind: "link", visibility: "all", isPublic: true },
];

// Shared between the admin task builder and the student submission screen --
// each required link a task can ask for, with a pattern that only checks the
// URL's shape (is this actually a Trello/Notion/Canva/Google Doc address),
// never whether the page itself loads. A real "is this page still live"
// check would need a server, not the browser, and even then a private or
// deleted board on these platforms typically still returns a normal-looking
// login page rather than a clear error -- so the honest, reliable version
// of "verify it" is confirming the link's shape plus a one-click preview,
// not a false promise that the system checked the page really exists.
export const LINK_TYPES = [
  { key: "gdoc", label: "Google Doc", placeholder: "https://docs.google.com/document/…", test: (u) => /docs\.google\.com\/document/.test(u) },
  { key: "gsheet", label: "Google Sheet", placeholder: "https://docs.google.com/spreadsheets/…", test: (u) => /docs\.google\.com\/spreadsheets/.test(u) },
  { key: "gslides", label: "Google Slides", placeholder: "https://docs.google.com/presentation/…", test: (u) => /docs\.google\.com\/presentation/.test(u) },
  { key: "gform", label: "Google Form", placeholder: "https://docs.google.com/forms/…", test: (u) => /docs\.google\.com\/forms/.test(u) },
  { key: "gdrive", label: "Google Drive", placeholder: "https://drive.google.com/…", test: (u) => /drive\.google\.com/.test(u) },
  { key: "gmeet", label: "Google Meet", placeholder: "https://meet.google.com/…", test: (u) => /meet\.google\.com/.test(u) },
  { key: "canva", label: "Canva", placeholder: "https://www.canva.com/design/…", test: (u) => /canva\.com/.test(u) },
  { key: "notion", label: "Notion", placeholder: "https://www.notion.so/…", test: (u) => /notion\.(so|site)/.test(u) },
  { key: "trello", label: "Trello", placeholder: "https://trello.com/b/…", test: (u) => /trello\.com/.test(u) },
  { key: "asana", label: "Asana", placeholder: "https://app.asana.com/…", test: (u) => /asana\.com/.test(u) },
  { key: "monday", label: "Monday.com", placeholder: "https://…monday.com/…", test: (u) => /monday\.com/.test(u) },
  { key: "clickup", label: "ClickUp", placeholder: "https://app.clickup.com/…", test: (u) => /clickup\.com/.test(u) },
  { key: "teams", label: "Microsoft Teams", placeholder: "https://teams.microsoft.com/…", test: (u) => /teams\.(microsoft|live)\.com/.test(u) },
  { key: "zoom", label: "Zoom", placeholder: "https://zoom.us/…", test: (u) => /zoom\.us/.test(u) },
  { key: "figma", label: "Figma", placeholder: "https://www.figma.com/file/…", test: (u) => /figma\.com/.test(u) },
  { key: "other", label: "Other link", placeholder: "https://…", test: (u) => /^https?:\/\/.+/.test(u) },
];

// Each required link is worth an equal share of 100, reviewed on its own
// rather than as one pass/fail for the whole task -- so a submission with
// 3 links can land at 67% (2 approved, 1 sent back) instead of forcing an
// all-or-nothing call across every link.
export const linkShare = (n) => Math.round((100 / n) * 10) / 10;

// A link's grade stays null until the admin decides on it, "resubmit" once
// they send it back (locked on the admin's side until the student acts),
// or "approved" (locked for good -- an approved link is never re-opened).
// Deriving the whole submission's status from these every time, rather
// than storing it separately, means there's only one place that can ever
// disagree with itself about whether something is still waiting on someone.
export function deriveSubmissionStatus(task, sub) {
  if (!task.requiredLinks?.length || !sub.links) return sub.status;
  let allApproved = true, anyPending = false;
  task.requiredLinks.forEach((_, i) => {
    const decision = sub.linkGrades?.[i]?.decision;
    if (decision == null) { anyPending = true; allApproved = false; }
    else if (decision === "resubmit") { allApproved = false; }
  });
  if (allApproved) return "approved";
  if (anyPending) return "needs review";
  return "waiting on student";
}

export function sumLinkScores(task, sub) {
  if (!task.requiredLinks?.length) return sub.score;
  let total = 0, full = true; const share = linkShare(task.requiredLinks.length);
  task.requiredLinks.forEach((_, i) => {
    const g = sub.linkGrades?.[i];
    if (g?.decision === "approved") total += Number(g.score) || 0;
    if (g?.decision !== "approved" || Number(g.score) < share) full = false;
  });
  // Shares are rounded (nine links are 11.1 each), so full marks on every link is simply 100.
  return full ? 100 : Math.min(100, Math.round(total * 10) / 10);
}

// hasCapstone is false when a course has no capstone yet (courseEligibility below then keeps the certificate locked).
// Passing the capstone means 80-100%, not a flat 100 -- a student can lose
// one required link's share and still clear the bar, which is also why
// "eligible" below checks this score and not whether every single link
// was approved.
export function capstoneStatus(tasks, courseId, studentId) {
  const capstone = tasks.find((t) => t.courseId === courseId && t.isCapstone);
  if (!capstone) return { pct: 100, label: "—", hasCapstone: false, passed: true };
  const current = (() => {
    const sub = capstone.submissions[studentId];
    if (!sub) return { pct: 0, label: "Not started", hasCapstone: true, passed: false };
    if (sub.status === "approved") { const score = sub.score ?? 100; return { pct: score, label: `${score}%`, hasCapstone: true, passed: score >= 80 }; }
    return { pct: sub.score ?? 50, label: sub.score != null ? `${sub.score}% so far` : "In review", hasCapstone: true, passed: false };
  })();
  if (current.passed) return current;
  // Replacing a course's capstone must not wipe out students who already
  // passed the old one -- a pass on any earlier capstone for this course
  // still counts. (Their old scores were never deleted, only no longer
  // looked at.)
  const earlier = tasks.filter((t) => t.courseId === courseId && t.formerCapstone && !t.isCapstone)
    .map((t) => t.submissions[studentId]).filter((sub) => sub?.status === "approved" && (sub.score ?? 100) >= 80)
    .sort((a, b) => (b.score ?? 100) - (a.score ?? 100))[0];
  if (earlier) { const score = earlier.score ?? 100; return { pct: score, label: `${score}% (earlier capstone)`, hasCapstone: true, passed: true }; }
  return current;
}

// Shared by the gradebook, the certificates screen and the student's own
// Certificate tab, so all three always agree on who's actually eligible --
// full course progress, plus a passed capstone. A course with no capstone yet keeps its certificate
// locked, except for someone whose certificate was already issued before.
export function courseEligibility(tasks, course, enrollment, studentId) {
  const coursePct = course ? Math.round((enrollment.completedModuleIds.length / course.modules.length) * 100) : 0;
  const capstone = capstoneStatus(tasks, course?.id, studentId);
  const held = !!enrollment.certificateHeld;
  const passed = capstone.hasCapstone ? capstone.passed : !!enrollment.certificateIssuedAt;
  return { eligible: coursePct >= 100 && passed && !held, coursePct, capstone, held };
}

export const seedTasks = [
  { id: "t1", courseId: "va", title: "Reach out to 3 potential clients", description: "Send a short, genuine intro message to 3 people in your network.", tools: "LinkedIn or WhatsApp, your intro template from Module 6", proofType: "link", dueInDays: 7, assigned: [], submissions: {} },
  { id: "t2", courseId: "va", title: "Set up your calendar tool", description: "Have a working Calendly (or similar) link ready.", tools: "Calendly, Google Calendar", proofType: "link", dueInDays: 3, assigned: [], submissions: {} },
];

export const seedTestimonials = [
  { id: "te1", name: "Larry O.", quote: "Fidelia doesn't just teach — she checks that you actually got it before you move on." },
  { id: "te2", name: "Victoria A.", quote: "I came in nervous about tech tools. Left with a client and a system I actually understand." },
  { id: "te3", name: "Faith I.", quote: "Got my first client three weeks after finishing module seven." },
];
export const seedFaqs = [
  { id: "f1", q: "Do I need previous experience before applying?", a: "No — most courses are built for beginners." },
  { id: "f2", q: "How do I apply for a course?", a: "Applying and signing up happen in one step." },
  { id: "f4", q: "How do I receive my access code?", a: "Once approved, keep an eye on your email — check spam too, just in case." },
  { id: "f5", q: "Will I get a certificate?", a: "Yes, once you complete every module." },
];

export const AUTO_APPROVE_THRESHOLD = 60;
const GRADING_STOPWORDS = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "that", "this", "is", "are", "was", "were", "be", "at", "as", "it", "your", "you", "from", "by", "their", "them", "will", "should", "look", "accept", "only", "not", "least"]);
// Crude keyword-overlap heuristic scoring a free-text submission against the admin's marking guide.
// Not real understanding-based grading — used to auto-approve clear matches and route the rest to manual review.
export function scoreSubmission(text, markingGuide) {
  const guideWords = [...new Set(((markingGuide || "").toLowerCase().match(/[a-z][a-z'-]{3,}/g)) || [])].filter((w) => !GRADING_STOPWORDS.has(w));
  if (guideWords.length === 0) return { pct: 0, matched: [], missed: [], total: 0 };
  const lowerText = (text || "").toLowerCase();
  const matched = guideWords.filter((w) => lowerText.includes(w));
  const missed = guideWords.filter((w) => !lowerText.includes(w));
  return { pct: Math.round((matched.length / guideWords.length) * 100), matched, missed, total: guideWords.length };
}
// A module's written/file-upload/milestone quick check used to carry one
// questionPrompt + markingGuide; it's now a list of { id, prompt,
// markingGuide } so a check can ask more than one question, each with its
// own answer space -- same pattern multiple-choice already had with its
// own question list. Reading every module through this instead of
// module.questions directly means a module saved before this change
// keeps working exactly as it did: its lone prompt/guide just becomes a
// one-question list the first time anything reads it.
// What kind of answer one question takes. A "written" check lets each question
// choose (type an answer / submit a link / upload a picture); the older link
// and upload checks decide it once for the whole check.
export function questionKind(module, q) {
  if (module.testType === "written") return q?.kind === "link" || q?.kind === "picture" ? q.kind : "written";
  return (module.testType === "file-upload" || module.testType === "milestone") && module.proofType === "link" ? "link" : "written";
}
export function questionLinkTypeKey(module, q) { return module.testType === "written" ? (q?.linkType || "other") : (module.linkType || "other"); }
export function normalizeQuestions(module) {
  if (module.questions?.length) return module.questions;
  if (module.questionPrompt || module.markingGuide) return [{ id: "legacy", prompt: module.questionPrompt || "", markingGuide: module.markingGuide || "" }];
  return [{ id: "q1", prompt: "", markingGuide: "" }];
}
// One question's score is scoreSubmission against its own marking guide;
// the whole check's score is the plain average across every question, so
// one weak answer among several strong ones doesn't zero out the rest.
export function scoreQuestions(proofs, questions) {
  if (questions.length === 0) return 0;
  const pcts = questions.map((q, i) => scoreSubmission(proofs[i] || "", q.markingGuide).pct);
  return Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
}
export function genCode() { const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let out = "FJ-"; for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)]; return out; }
// Based on the highest student code actually in use, not students.length --
// counting rows breaks the instant anyone's ever been deleted (a gap in the
// list means the "next" count collides with a code that's still taken),
// which is exactly what caused "duplicate key value violates unique
// constraint students_student_code_key" on Accept.
// The year comes from today's real calendar year, not a fixed number --
// that also means numbering naturally restarts at 001 every January, since
// no existing student's id matches a year that hasn't started yet, with
// nothing for her to update by hand when the year turns over.
export function nextStudentId(students) {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^FJ/${year}/(\\d+)$`);
  const maxNum = students.reduce((max, s) => {
    const m = pattern.exec(s.studentId || "");
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  return `FJ/${year}/${String(maxNum + 1).padStart(3, "0")}`;
}
export function moduleStatus(course, enrollment, moduleId) {
  const ids = course.modules.map((m) => m.id);
  const idx = ids.indexOf(moduleId);
  const doneCount = enrollment.completedModuleIds.length;
  if (enrollment.completedModuleIds.includes(moduleId)) return "complete";
  if (idx === doneCount) return "current";
  return "locked";
}
export function pairKey(a, b) { return [a, b].sort().join("__"); }
// A notice (or meeting) can be aimed at one cohort and/or one course; "all" or
// missing means everyone on that axis. A student is reached when they match
// both -- a cohort they're in and a course they're enrolled in.
// Every meeting in every course, flat, with where it lives.
export function allMeetings(courses) {
  const list = [];
  for (const c of courses) {
    for (const m of c.modules || []) for (const mt of (m.meetings || [])) list.push({ mt, course: c, moduleId: m.id });
    for (const mt of (c.generalMeetings || [])) list.push({ mt, course: c, moduleId: "other" });
  }
  return list;
}
// Who a meeting is for: someone enrolled in its course, in its cohort if it
// has one, and -- for an "Other" meeting where specific people were tagged --
// only those people.
// The one rule for whose class it is, used by every list, count, alert and reminder email, so they always agree:
//   a class inside a module is for the cohort it was given to (no cohort set = everyone on the course);
//   an "Other" meeting is only for the people tagged in it.
const forCohort = (mt, cohortId) => !mt.cohortId || mt.cohortId === cohortId;
const taggedIn = (mt, studentId) => (mt.assignedStudentIds || []).includes(studentId);
export const moduleMeetings = (module, cohortId) => (module?.meetings || []).filter((mt) => forCohort(mt, cohortId));
export const taggedMeetings = (course, studentId) => (course?.generalMeetings || []).filter((mt) => taggedIn(mt, studentId));
export function meetingReaches(mt, courseId, student, other = false) {
  if (!student.enrollments.some((e) => e.courseId === courseId)) return false;
  return other ? taggedIn(mt, student.id) : !mt.cohortId || inCohort(student, mt.cohortId, courseId);
}
// The bell alerts for one student's meetings: "a class was scheduled" for
// anything still ahead of them, and "starting soon" in the last hour. Past
// meetings are old news and never alert.
export function meetingBellItems(courses, student, now = Date.now()) {
  const items = [];
  allMeetings(courses).forEach(({ mt, course, moduleId }) => {
    if (!mt.label || !meetingReaches(mt, course.id, student, moduleId === "other")) return;
    const start = mt.date ? new Date(mt.date).getTime() : NaN;
    const hasStart = !isNaN(start);
    const upcoming = hasStart ? start > now : (mt.createdAt && now - mt.createdAt < 14 * 86400000);
    if (!upcoming) return;
    items.push({ id: `meeting-${mt.id}-${mt.date || "tbc"}`, t: `New class scheduled: "${mt.label}"${hasStart ? ` — ${formatDayTime(start, new Date(now))}` : ""}`, at: mt.createdAt });
    const mins = hasStart ? (start - now) / 60000 : null;
    if (mins != null && mins > 0 && mins <= 60) items.push({ id: `soon-${mt.id}-${mt.date}`, t: `Starting soon: "${mt.label}" in ${Math.ceil(mins)} min`, at: start - 3600000 });
  });
  return items;
}
// Notices are now written with the formatting editor (HTML). Older ones are
// plain text, so those get their line breaks kept; and the email / bell show a
// clean plain-text version of any notice.
export function noticeHtml(text) {
  const t = String(text || "");
  if (/<[a-z][\s\S]*>/i.test(t)) return t;
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
}
export function noticePlain(text) {
  const t = String(text || "");
  if (!/<[a-z][\s\S]*>/i.test(t)) return t.trim();
  const s = t.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n").replace(/<li[^>]*>/gi, "• ").replace(/<[^>]+>/g, "");
  return new DOMParser().parseFromString(s, "text/html").documentElement.textContent.replace(/\n{3,}/g, "\n\n").trim();
}
export function noticeReaches(n, student) {
  const cohortOk = !n.cohortId || n.cohortId === "all" || inCohort(student, n.cohortId, n.courseId);
  const courseOk = !n.courseId || n.courseId === "all" || student.enrollments.some((e) => e.courseId === n.courseId);
  return cohortOk && courseOk;
}

// ---------------- shared ----------------

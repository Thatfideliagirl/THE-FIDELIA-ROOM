import { SearchBox, finds } from "./search.jsx";
import { CodeTag, codeNotUsed } from "./codeTag.jsx";
import { enrolCohort, inCohort } from "./lib/cohort.js";
import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, CalendarDays, Columns3, Table2 } from "lucide-react";
import { dayKey } from "./lib/streak.js";
import "./dashboard.css";

const VIEWS = [["overview", "Overview", LayoutGrid], ["calendar", "Calendar", CalendarDays], ["board", "Board", Columns3], ["table", "Table", Table2]];
const KEY = "fj-dash-view";
const saved = () => { try { const v = localStorage.getItem(KEY); return VIEWS.some((x) => x[0] === v) ? v : "overview"; } catch { return "overview"; } };
const trim = (n) => String(n || "").trim();
const short = (t) => t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "";
const clock = (t) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const STAGES = [["pending", "New"], ["reviewed", "Reviewed, waiting for them"], ["receipt", "Receipt uploaded"], ["accepted", "Accepted"]];

function Pick({ label, value, onChange, options }) {
  return <label className="dsh-pick"><span>{label}</span><select className="input-field rounded-lg px-3" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
}

// Everything with a date: classes, task deadlines, cohort start and end, and how many people applied each day.
export function calendarEvents({ courses, tasks, cohorts, applicants, courseId, cohortId }) {
  const out = []; const add = (at, kind, title, text, tab) => { const d = new Date(at); if (!Number.isNaN(d.getTime())) out.push({ key: dayKey(d), at: d.getTime(), kind, title, text, tab }); };
  const okCourse = (id) => courseId === "all" || id === courseId; const okCohort = (id) => cohortId === "all" || !id || id === cohortId;
  for (const c of courses) if (okCourse(c.id)) {
    for (const m of [...(c.modules || []).flatMap((x) => x.meetings || []), ...(c.generalMeetings || [])]) if (m.date && okCohort(m.cohortId)) add(m.date, "class", m.label || "Live class", `${clock(m.date)}, ${c.title}`, "meetings");
  }
  for (const t of tasks) if (t.deadlineAt && okCourse(t.courseId)) add(t.deadlineAt, "task", `Due: ${t.title}`, courses.find((c) => c.id === t.courseId)?.title || "", "tasks");
  for (const co of cohorts) if (okCohort(co.id)) { if (co.startDate) add(`${co.startDate}T09:00`, "cohort", `${co.name} starts`, "", "cohorts"); if (co.endDate) add(`${co.endDate}T09:00`, "cohort", `${co.name} ends`, "", "cohorts"); }
  const days = {}; for (const a of applicants) if (a.createdAt) (days[dayKey(new Date(a.createdAt))] ||= []).push(a);
  for (const [k, l] of Object.entries(days)) out.push({ key: k, at: new Date(`${k}T00:00`).getTime(), kind: "people", title: `${l.length} applied`, text: l.map((a) => trim(a.name)).join(", "), tab: "applicants" });
  return out.sort((a, b) => (a.kind === "people") - (b.kind === "people") || a.at - b.at); // classes and deadlines first
}

function Calendar({ events, go }) {
  const now = new Date(); const [m, setM] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1)); const [day, setDay] = useState(dayKey(now));
  const first = (m.getDay() + 6) % 7, count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + count) / 7) * 7 }, (_, i) => { const n = i - first + 1; return n < 1 || n > count ? null : n; });
  const by = useMemo(() => { const o = {}; for (const e of events) (o[e.key] ||= []).push(e); return o; }, [events]);
  const move = (n) => { const x = new Date(m.getFullYear(), m.getMonth() + n, 1); setM(x); setDay(x.getMonth() === now.getMonth() && x.getFullYear() === now.getFullYear() ? dayKey(now) : dayKey(x)); };
  const list = by[day] || []; const [y, mo, d] = day.split("-").map(Number);
  return (
    <section aria-label="Calendar" className="hm-up">
      <div className="flex items-center justify-between gap-3 mb-3"><h2 className="text-[20px]" style={{ fontWeight: 500 }}>{m.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <div className="flex gap-2"><button className="dsh-ic" aria-label="Month before" onClick={() => move(-1)}><ChevronLeft size={20} /></button><button className="btn-soft rounded-full px-4 text-[14px]" style={{ minHeight: 44 }} onClick={() => { setM(new Date(now.getFullYear(), now.getMonth(), 1)); setDay(dayKey(now)); }}>Today</button><button className="dsh-ic" aria-label="Month after" onClick={() => move(1)}><ChevronRight size={20} /></button></div></div>
      <div className="dsh-cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => <div key={x} className="hd">{x}</div>)}
        {cells.map((n, i) => { if (!n) return <div key={i} className="no" />; const k = dayKey(new Date(m.getFullYear(), m.getMonth(), n)), ev = by[k] || []; return (
          <button key={i} onClick={() => setDay(k)} aria-pressed={k === day} aria-label={`${n} ${m.toLocaleDateString(undefined, { month: "long" })}${ev.length ? `, ${ev.length} ${ev.length === 1 ? "thing" : "things"}` : ""}`}>
            <span className={`n ${k === dayKey(now) ? "now" : ""}`}>{n}</span>
            <span className="evs">{ev.slice(0, 2).map((e, x) => <span key={x} className={`ev ${e.kind}`}>{e.title}</span>)}{ev.length > 2 && <span className="more">{ev.length - 2} more</span>}</span>
            <span className="dots">{[...new Set(ev.map((e) => e.kind))].map((x) => <i key={x} className={x} />)}</span>
          </button>); })}
      </div>
      <div className="dsh-key">{[["class", "Live class"], ["task", "Task due"], ["people", "Applications"], ["cohort", "Cohort"]].map(([k, t]) => <span key={k}><i className={k} />{t}</span>)}</div>
      <div className="card rounded-2xl p-5 mt-4" aria-live="polite"><h3 className="text-[17px] mb-1" style={{ fontWeight: 500 }}>{new Date(y, mo - 1, d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h3>
        {list.length === 0 ? <p style={{ color: "var(--mut)" }}>Nothing on this day.</p> : list.map((e, i) => <button key={i} className="dsh-row" onClick={() => go(e.tab)}><i className={e.kind} /><span className="min-w-0"><span className="block" style={{ fontWeight: 500 }}>{e.title}</span>{e.text && <span className="block text-[14px]" style={{ color: "var(--mut)" }}>{e.text}</span>}</span><ChevronRight size={18} color="var(--mut2)" /></button>)}</div>
    </section>
  );
}

function Board({ applicants, titleOf, openApplicant, go, unused }) {
  const [all, setAll] = useState({});
  return (
    <section aria-label="Board" className="dsh-board hm-up" tabIndex={0}>{STAGES.map(([k, t]) => { const l = applicants.filter((a) => a.status === k).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))); const show = all[k] ? l : l.slice(0, 8); return (
      <div key={k}><h2>{t} <span>{l.length}</span></h2>
        {show.map((a) => <button key={a.id} onClick={() => k === "accepted" ? go("students") : openApplicant(a.id)}><b>{trim(a.name)}</b><span>{titleOf(a.courseId)}</span><span>Applied {short(a.createdAt)}</span>{k === "accepted" && unused.has(`${String(a.email || "").toLowerCase()}|${a.courseId}`) && <span className="mt-1.5"><CodeTag /></span>}</button>)}
        {l.length === 0 && <p>Nobody here right now.</p>}
        {l.length > 8 && <button className="see" onClick={() => setAll((x) => ({ ...x, [k]: !x[k] }))}>{all[k] ? "Show fewer" : `Show all ${l.length}`}</button>}
      </div>); })}</section>
  );
}

function People({ rows, open, q }) {
  const [sort, setSort] = useState(["at", -1]); const [n, setN] = useState(25);
  const list = rows.filter((r) => finds(q, [r.name, r.email, r.course, r.stage])).sort((a, b) => { const x = a[sort[0]], y = b[sort[0]]; return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * sort[1]; });
  const Th = ({ k, children }) => <th aria-sort={sort[0] === k ? (sort[1] > 0 ? "ascending" : "descending") : "none"}><button onClick={() => setSort(([s, d]) => [k, s === k ? -d : 1])}>{children}{sort[0] === k ? (sort[1] > 0 ? " ↑" : " ↓") : ""}</button></th>;
  return (
    <section aria-label="Table" className="hm-up">
      <div className="card rounded-2xl overflow-hidden"><table className="dsh-table"><thead><tr><Th k="name">Name</Th><Th k="course">Course</Th><Th k="stage">Stage</Th><Th k="pct">Progress</Th><Th k="at">Date</Th></tr></thead>
        <tbody>{list.slice(0, n).map((r) => <tr key={r.id}><td><button onClick={() => open(r)}>{r.name}</button></td><td>{r.course}</td><td><span className={`tg ${r.kind}`}>{r.stage}</span></td><td>{r.pct < 0 ? "" : `${r.pct}%`}</td><td>{short(r.at)}</td></tr>)}</tbody></table>
        {list.length === 0 && <p className="p-6" style={{ color: "var(--mut)" }}>{q.trim() ? `Nobody found for "${q.trim()}". Check the spelling, or choose All cohorts and All courses.` : "Nobody here yet."}</p>}</div>
      {list.length > n && <button className="btn-soft rounded-full px-6 mt-4 text-[15px]" style={{ minHeight: 46 }} onClick={() => setN(n + 50)}>Show more ({list.length - n} left)</button>}
    </section>
  );
}

// How far each student has got: one line each, with the whole name and course written out.
function Progress({ rows }) {
  const [all, setAll] = useState(false); const list = [...rows].sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
  return (
    <section className="card rounded-2xl p-5 sm:p-6"><h2 className="text-[18px] mb-4" style={{ fontWeight: 500 }}>How far each student has got</h2>
      {list.length === 0 && <p style={{ color: "var(--mut)" }}>No students here yet.</p>}
      <ul className="dsh-prog">{(all ? list : list.slice(0, 10)).map((r) => <li key={r.id}><span className="who"><b>{r.name}</b><span>{r.course}</span></span><span className="amt">{r.done} of {r.total}</span><span className="bar" role="img" aria-label={`${r.pct}%`}><i style={{ width: `${r.pct}%` }} /></span></li>)}</ul>
      {list.length > 10 && <button className="hm-lk mt-2" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${list.length}`}</button>}
    </section>
  );
}

export function OverviewTab({ courses, students, applicants, tasks, cohorts, setTab, openApplicant, openStudent }) {
  const openRow = (r) => r.sid ? openStudent(r.sid) : r.kind === "declined" ? setTab("applicants") : openApplicant(r.aid);
  const [q, setQ] = useState(""); const [view, setView] = useState(saved); const [cohortId, setCohortId] = useState("all"); const [courseId, setCourseId] = useState("all");
  const pickView = (v) => { setView(v); try { localStorage.setItem(KEY, v); } catch { /* private window */ } };
  const cohort = cohorts.find((c) => c.id === cohortId); const offered = cohort ? courses.filter((c) => (cohort.courseIds || []).includes(c.id)) : courses;
  const titleOf = (id) => courses.find((c) => c.id === id)?.title || "";
  const inCourse = (id) => courseId === "all" || id === courseId;
  const studs = students.filter((s) => cohortId === "all" || inCohort(s, cohortId)); const ids = new Set(studs.map((s) => s.id));
  // An applicant has no cohort until they are accepted, so people still applying always show; accepted ones follow their cohort.
  const mail = new Set(cohortId === "all" ? [] : studs.flatMap((s) => s.enrollments.filter((e) => enrolCohort(s, e) === cohortId).map((e) => `${String(s.email || "").toLowerCase()}|${e.courseId}`)));
  const apps = applicants.filter((a) => inCourse(a.courseId) && (cohortId === "all" || (a.status === "accepted" ? mail.has(`${String(a.email || "").toLowerCase()}|${a.courseId}`) : true)));
  const enrol = studs.flatMap((s) => s.enrollments.filter((e) => inCourse(e.courseId) && (cohortId === "all" || enrolCohort(s, e) === cohortId)).map((e) => { const total = courses.find((c) => c.id === e.courseId)?.modules.length || 0, done = Math.min(total, (e.completedModuleIds || []).length); return { id: s.id + e.id, sid: s.id, name: trim(s.name), email: s.email || "", course: titleOf(e.courseId), total, done, pct: total ? Math.round((done / total) * 100) : 0, e }; }));
  const subs = tasks.filter((t) => inCourse(t.courseId)).flatMap((t) => Object.entries(t.submissions || {}).filter(([sid]) => ids.has(sid)).map(([sid, v]) => ({ t, sid, v })));
  const n = (k) => apps.filter((a) => a.status === k).length; const review = subs.filter((x) => x.v.status === "in review" || x.v.status === "needs review");
  const nums = [["New applicants", n("pending"), "applicants"], ["Receipts to check", n("receipt"), "applicants"], ["Students learning", new Set(enrol.filter((x) => x.e.status === "active").map((x) => x.email)).size, "students"], ["Tasks to review", review.length, "submissions"]];
  const recent = [...apps.filter((a) => a.status === "pending" || a.status === "receipt").sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 6).map((a) => ({ id: a.id, a: trim(a.name), b: `${a.status === "receipt" ? "Uploaded a receipt for" : "Applied for"} ${titleOf(a.courseId)}`, c: short(a.createdAt), go: () => openApplicant(a.id) })), ...review.slice(0, 4).map((x) => ({ id: x.t.id + x.sid, a: trim(students.find((s) => s.id === x.sid)?.name), b: `Handed in "${x.t.title}"`, c: short(x.v.lastActivityAt), go: () => setTab("submissions") }))].slice(0, 8);
  const rows = [...apps.filter((a) => a.status !== "accepted").map((a) => ({ id: a.id, aid: a.id, name: trim(a.name), email: a.email || "", course: titleOf(a.courseId), kind: a.status, stage: { pending: "New", reviewed: "Reviewed", receipt: "Receipt uploaded", declined: "Declined" }[a.status] || a.status, pct: -1, at: new Date(a.createdAt || 0).getTime() })),
    ...enrol.map((x) => ({ id: x.id, sid: x.sid, name: x.name, email: x.email, course: x.course, kind: codeNotUsed(x.e) ? "unused" : "student", stage: codeNotUsed(x.e) ? "Code not used" : x.pct >= 100 ? "Finished" : "Learning", pct: x.e.status === "awaiting-code" ? -1 : x.pct, at: Number(String(x.e.id).replace(/\D/g, "")) > 1e12 ? Number(String(x.e.id).replace(/\D/g, "")) : 0 }))];
  return (
    <>
      <div className="flex items-end justify-between gap-4 flex-wrap mb-5"><h1 className="f-display text-[32px]">Your dashboard</h1>
        <div className="dsh-views" role="tablist" aria-label="Choose a view">{VIEWS.map(([k, t, I]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => pickView(k)}><I size={17} aria-hidden="true" />{t}</button>)}</div></div>
      <SearchBox className="mb-4" value={q} onChange={setQ} placeholder="Search a name or email" />
      <div className="dsh-filters"><Pick label="Cohort" value={cohortId} onChange={(v) => { setCohortId(v); const co = cohorts.find((c) => c.id === v); if (co && courseId !== "all" && !(co.courseIds || []).includes(courseId)) setCourseId("all"); }} options={[["all", "All cohorts"], ...cohorts.map((c) => [c.id, c.name])]} /><Pick label="Course" value={courseId} onChange={setCourseId} options={[["all", "All courses"], ...offered.map((c) => [c.id, c.title])]} /></div>
      {!q.trim() && <div className="dsh-nums">{nums.map(([t, v, go]) => <button key={t} onClick={() => setTab(go)}><b>{v}</b><span>{t}</span></button>)}</div>}
      {q.trim() ? <People q={q} rows={rows} open={openRow} /> : <div key={view}>
        {view === "calendar" && <Calendar events={calendarEvents({ courses, tasks, cohorts, applicants: apps, courseId, cohortId })} go={setTab} />}
        {view === "board" && <Board unused={new Set(enrol.filter((x) => codeNotUsed(x.e)).map((x) => `${x.email.toLowerCase()}|${x.e.courseId}`))} applicants={apps} titleOf={titleOf} openApplicant={openApplicant} go={setTab} />}
        {view === "table" && <People q="" rows={rows} open={openRow} />}
        {view === "overview" && <div className="dsh-two hm-up"><Progress rows={enrol.filter((x) => x.e.status !== "awaiting-code")} />
          <section className="card rounded-2xl p-5 sm:p-6"><h2 className="text-[18px] mb-2" style={{ fontWeight: 500 }}>Waiting for you</h2>{recent.length === 0 ? <p style={{ color: "var(--mut)" }}>You're all caught up.</p> : recent.map((r) => <button key={r.id} className="dsh-row" onClick={r.go}><span className="min-w-0"><span className="block" style={{ fontWeight: 500 }}>{r.a}</span><span className="block text-[14px]" style={{ color: "var(--mut)" }}>{r.b}</span></span><span className="text-[13px] shrink-0" style={{ color: "var(--mut)" }}>{r.c}</span></button>)}
            <button className="btn-primary rounded-full px-5 mt-4 text-[15px]" style={{ minHeight: 46 }} onClick={() => setTab("applicants")}>See all applicants</button></section></div>}
      </div>}
    </>
  );
}

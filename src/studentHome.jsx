import { cohortNames, enrolCohort } from "./lib/cohort.js";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Lock, ArrowRight } from "lucide-react";
import { LOGO_SRC } from "./assets/brandImages.js";
import { streakOf } from "./lib/streak.js";
import { canHandIn, dueOf } from "./lib/capstone.js";
import { moduleMeetings, taggedMeetings } from "./lib/data.js";
import { lastSteps } from "./capstoneStudent.jsx";
import "./home.css";

const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ringR = 60, ringC = 2 * Math.PI * ringR;

// A loading ring. With `to`, it counts up to the student's own percentage, then calls onDone.
export function LoadRing({ title, line, line2, to = null, onDone }) {
  const [v, setV] = useState(0); const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (to == null) return;
    const ms = calm() ? 200 : 1150, t0 = performance.now(); let raf, timer;
    const f = (t) => { const p = Math.min(1, (t - t0) / ms); setV((1 - Math.pow(1 - p, 3)) * to); if (p < 1) raf = requestAnimationFrame(f); else timer = setTimeout(() => done.current?.(), calm() ? 50 : 420); };
    raf = requestAnimationFrame(f); return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [to]);
  const shown = to == null ? 28 : v;
  return (
    <div className="ldr" role="status">
      <div className={`rg ${to == null ? "go" : ""}`}><svg viewBox="0 0 132 132"><circle className="t" cx="66" cy="66" r={ringR} /><circle className="p" cx="66" cy="66" r={ringR} strokeDasharray={`${(shown / 100) * ringC} ${ringC}`} opacity={shown > 0 ? 1 : 0} /></svg>{to == null ? <img src={LOGO_SRC} alt="" /> : <span>{Math.round(v)}%</span>}</div>
      <div><div style={{ fontSize: 21, fontWeight: 500 }}>{title}</div><p style={{ margin: "4px 0 0", color: "var(--mut)", minHeight: "1.6em" }}>{line2 && to != null && v >= to * .75 ? line2 : line}</p></div>
    </div>
  );
}

export function Flame({ out, className = "" }) {
  return <svg className={`flm ${out ? "out" : ""} ${className}`} viewBox="0 0 24 26" aria-hidden="true"><path className="a" d="M12.5 1C13 6 19.500 8.500 19.500 16a7.500 8 0 0 1-15 0c0-3.800 2.200-5.200 3-8.500 1.300.7 2 1.800 2.200 3C11.600 8.500 13 5 12.500 1z" /><path className="b" d="M12.200 12c.4 2.600 3.300 3.500 3.300 7a3.500 3.700 0 0 1-7 0c0-2.600 2.900-3.800 3.700-7z" /></svg>;
}
function Streak({ enrollments }) {
  const s = useMemo(() => streakOf(enrollments), [enrollments]);
  const say = !s.ever ? "Open a lesson today to light your first flame."
    : s.now === 0 ? `You missed a day. One lesson today lights it again.${s.best > 1 ? ` Your best is ${s.best} days.` : ""}`
    : !s.doneToday ? "Open a lesson today to keep it going."
    : s.now >= s.best && s.now > 1 ? "This is your best run yet. Keep going." : s.best > s.now ? `You're doing well. Your best is ${s.best} days.` : "Good start. Come back tomorrow.";
  return (
    <section className="stk hm-up" style={{ animationDelay: ".3s" }} aria-label="Your streak">
      <div className="top"><Flame out={s.now === 0} /><div><div className="n">{s.now} {s.now === 1 ? "day" : "days"}</div><div style={{ color: "var(--mut)" }}>Your streak</div></div></div>
      <div className="wk">{s.week.map((d, i) => <div key={d.key} className={d.today ? "now" : ""}><Flame out={!d.on} className={d.today && d.on ? "pop" : ""} /><span aria-label={`${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]}${d.on ? ", learned" : ""}`}>{"MTWTFSS"[i]}</span></div>)}</div>
      <p style={{ margin: 0, fontSize: 15 }}>{say}</p>
    </section>
  );
}

const DAY = 86400000;
const time = (d) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
// Everything this student has coming up in the next seven days: classes meant for them, and tasks not handed in yet.
export function thisWeek({ student, courses, tasks, open, now = Date.now() }) {
  const out = [];
  for (const { e, c } of open) {
    const off = new Set(e.restrictedTabs || []);
    const mine = [...taggedMeetings(c, student.id), ...(c.modules || []).flatMap((m) => moduleMeetings(m, enrolCohort(student, e)))];
    if (!off.has("meetings")) for (const m of mine) { const at = m.date ? new Date(m.date).getTime() : NaN; if (at > now - 3600000 && at < now + 7 * DAY) out.push({ id: "m" + m.id, at, title: `Live class, ${time(new Date(at))}`, text: m.label || c.title, tab: "meetings", eid: e.id }); }
    if (!off.has("tasks")) for (const t of tasks || []) { if (t.courseId !== c.id || !canHandIn(t, student) || t.submissions?.[student.id]) continue; const due = dueOf(t, student), at = due ? new Date(due).getTime() : NaN; if (at > now - 14 * DAY && at < now + 7 * DAY) out.push({ id: "t" + t.id, at, late: at < now, title: t.isCapstone ? (at < now ? "Capstone overdue" : "Capstone due") : at < now ? "Task overdue" : "Task due", text: t.title, tab: t.isCapstone ? "path" : "tasks", capstone: !!t.isCapstone, eid: e.id }); }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 6);
}

export function StudentHome({ student, courses, cohorts, tasks, banner, onOpen, onRedeem }) {
  const [loading, setLoading] = useState(null);
  const all = student.enrollments.map((e) => ({ e, c: courses.find((x) => x.id === e.courseId) })).filter((x) => x.c);
  // Each course opens when the cohort that person is taking it in is opened for it.
  const cohortOf = (e) => (cohorts || []).find((c) => c.id === enrolCohort(student, e));
  const isLocked = (e) => { const co = cohortOf(e); return e.status === "active" && co && !(co.unlockedCourseIds || []).includes(e.courseId); };
  const open = all.filter(({ e }) => e.status !== "awaiting-code" && !isLocked(e));
  const rest = all.filter((x) => !open.includes(x));
  const week = thisWeek({ student, courses, tasks, open });
  const first = String(student.name || "").trim().split(/\s+/)[0];
  if (loading) return <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "var(--card)" }}><LoadRing title={loading.title} line={loading.line} line2={loading.line2} to={loading.to} onDone={() => onOpen(loading.eid, loading.go)} /></div>;
  return (
    <>
      <h1 className="f-display text-[32px] hm-up">Welcome back, {first}</h1>
      <p className="hm-up mt-1.5" style={{ color: "var(--mut)" }}>{week.length ? `You have ${week.length === 1 ? "one thing" : `${week.length} things`} coming up` : cohortNames(cohorts, student)}</p>
      {banner}
      {week.length > 0 && <div className={`hm-week ${week.length === 4 || week.length === 2 ? "two" : ""}`}>{week.map((w, i) => { const d = new Date(w.at); return <button key={w.id} className="hm-up" style={{ animationDelay: `${.08 + i * .1}s` }} onClick={() => onOpen(w.eid, { tab: w.tab, capstone: w.capstone })}><span className={`hm-date ${w.late ? "late" : ""}`}>{d.toLocaleDateString(undefined, { weekday: "short" })}<b>{d.getDate()}</b></span><span style={{ minWidth: 0 }}><span style={{ fontWeight: 500, display: "block" }}>{w.title}</span><span style={{ color: "var(--mut)", fontSize: 15, overflowWrap: "anywhere" }}>{w.text}</span></span></button>; })}</div>}
      <div className="hm-main">
        <div className="hm-list">
          {open.map(({ e, c }, i) => {
            const n = c.modules.length, done = Math.min(n, (e.completedModuleIds || []).length), pct = n ? Math.round((done / n) * 100) : 0;
            const last = c.modules.find((m) => m.id === e.lastModuleId && !(e.completedModuleIds || []).includes(m.id));
            const next = last || c.modules[done]; const finished = n > 0 && done >= n; const started = done > 0 || !!e.lastModuleId; const end = finished ? lastSteps({ tasks: tasks || [], course: c, enrollment: e, student }) : null; const say = end?.task && { open: ["One step left: your capstone.", "Open my capstone"], back: ["Your capstone was sent back with notes.", "See what to fix"], in: ["Your capstone is with Fidelia for scoring.", "See my capstone"], shut: ["Handing in the capstone is closed for now.", "See my capstone"], low: ["Your capstone needs more work.", "See my capstone"], passed: [end.cert === "ready" ? "You passed. Your certificate is ready." : "You passed your capstone. Well done.", end.cert === "ready" ? "Open my certificate" : "Open course"] }[end.step]; const go = !say ? {} : end.step === "passed" ? (end.cert === "ready" ? { tab: "certificate" } : {}) : { capstone: true };
            return (
              <article key={e.id} className="hm-course hm-up" style={{ animationDelay: `${.15 + i * .1}s` }}>
                <div className="im">{c.image && <img src={c.image} alt="" />}</div>
                <div className="tx"><h2>{c.title}</h2>{cohortOf(e) && <p style={{ margin: "-6px 0 0", fontSize: 15, color: "var(--mut)" }}>{cohortOf(e).name}</p>}
                  <p style={{ margin: 0, color: "var(--ink2)" }}>{say ? say[0] : finished ? "You finished every module. Well done." : next ? `${started ? "Next" : "First"}: ${next.title}` : "Lessons are being added."}</p>
                  <div style={{ display: "flex", gap: 14, alignItems: "center" }}><div className="hm-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Course progress"><i style={{ width: `${pct}%` }} /></div><span style={{ fontWeight: 500 }}>{pct}%</span></div>
                  <div style={{ display: "flex", gap: "4px 20px", alignItems: "center", flexWrap: "wrap" }}>
                    <button className="btn-primary rounded-full px-6" style={{ minHeight: 48, fontWeight: 500 }} onClick={() => (finished || !next ? onOpen(e.id, go) : setLoading({ eid: e.id, title: c.title, line: started ? "Finding where you stopped" : "Getting your first lesson", line2: next.title, to: Math.max(pct, 4), go: { moduleId: next.id } }))}>{say ? say[1] : finished ? "Open course" : started ? "Continue where you stopped" : "Start learning"}</button>
                    <button className="hm-lk" onClick={() => onOpen(e.id, {})}>See all lessons</button>
                    {started && !finished && done > 0 && <button className="hm-lk" onClick={() => onOpen(e.id, { moduleId: c.modules[0].id })}>Go back to the start</button>}
                  </div></div>
              </article>
            );
          })}
          {rest.map(({ e, c }) => e.status === "awaiting-code"
            ? <button key={e.id} className="hm-small" onClick={() => onRedeem(e.id)}><span><span style={{ fontWeight: 500, fontSize: 18 }}>{c.title}</span><br /><span style={{ color: "var(--mut)" }}>You're accepted. Enter your access code to open it.</span></span><span className="accent-text" style={{ fontWeight: 500, display: "flex", gap: 8, alignItems: "center" }}>Enter code <ArrowRight size={18} /></span></button>
            : <div key={e.id} className="hm-small"><span><span style={{ fontWeight: 500, fontSize: 18 }}>{c.title}</span><br /><span style={{ color: "var(--mut)" }}>{cohortOf(e) ? `${cohortOf(e).name} hasn't started yet. Your lessons open here when it does.` : "Your class hasn't started yet. It opens here when your cohort begins."}</span></span><Lock size={20} color="var(--mut)" /></div>)}
          {all.length === 0 && <div className="hm-small">You have no courses yet. Open Explore More Courses to apply for one.</div>}
        </div>
        {open.length > 0 && <Streak enrollments={student.enrollments} />}
      </div>
    </>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Award, Check, Clock, Lock } from "lucide-react";
import { RichText, TaskFileList } from "./components.jsx";
import { LINK_TYPES, capstoneStatus, courseEligibility, deriveSubmissionStatus } from "./lib/data.js";
import { PASS, canHandIn, courseCapstone, dayName, dueOf, onTask, partsOf } from "./lib/capstone.js";
import { notifyAdminTaskSubmitted } from "./lib/email.js";
import "./capstone.css";

// Where this student is with the last two steps of a course.
export function lastSteps({ tasks, course, enrollment, student }) {
  const task = courseCapstone(tasks, course.id), cap = capstoneStatus(tasks, course.id, student.id), elig = courseEligibility(tasks, course, enrollment, student.id);
  const done = course.modules.length > 0 && elig.coursePct >= 100, sub = task?.submissions?.[student.id], on = !!task && onTask(task, student), can = !!task && canHandIn(task, student), due = task ? dueOf(task, student) : null;
  const left = course.modules.length - course.modules.filter((m) => enrollment.completedModuleIds.includes(m.id)).length;
  const step = cap.hasCapstone && cap.passed ? "passed" : !task && enrollment.certificateIssuedAt ? "none" : sub ? (sub.status === "waiting on student" ? "back" : sub.status === "approved" ? "low" : "in") : !on ? (done ? "soon" : "lock") : !done ? "lock" : can ? "open" : "shut";
  const cert = elig.eligible || (enrollment.certificateReady && !elig.held) ? "ready" : step === "passed" && done ? "wait" : "lock";
  return { task, cap, elig, sub, on, can, due, done, left, step, cert };
}
const when = (due) => !due ? "" : Date.now() > new Date(due).getTime() ? `It was due on ${dayName(due)}. You can still hand it in.` : `Hand it in by ${dayName(due)}.`;

export function CapstoneSteps({ info, onCapstone, onCertificate }) {
  const { step, cap, due, cert, left, on } = info;
  const text = { passed: `Passed with ${cap.pct}%`, back: "Sent back to you. Open it to see why.", low: `Scored ${cap.pct}%. You need ${PASS}% to pass.`, in: "Handed in. Waiting for your score.", open: `Open now. ${when(due)}`, soon: "Coming soon for your class", shut: "Handing in is closed for now. You can still read it.", lock: on && due ? `Opens when you finish the last module. ${when(due)}` : "Opens when you finish the last module" }[step];
  const cls = step === "passed" ? "done" : ["lock", "soon", "shut"].includes(step) ? "lock" : "now";
  const canOpen = step !== "soon" && !(step === "lock" && !on); const C = canOpen ? "button" : "div", K = onCertificate ? "button" : "div";
  return (
    <div className="cap-steps">
      {step !== "none" && <C className={`cap-step ${cls}`} onClick={canOpen ? onCapstone : undefined}><span className="d">{cls === "done" ? <Check size={22} strokeWidth={2.6} /> : cls === "lock" ? <Lock size={18} /> : step === "in" ? <Clock size={20} /> : <span style={{ width: 14, height: 14, borderRadius: 99, background: "currentColor" }} />}</span><span className="min-w-0"><b>Capstone</b><span className="s">{text}</span></span></C>}
      <K className={`cap-step ${cert === "ready" ? "done" : "lock"}`} onClick={onCertificate || undefined}><span className="d">{cert === "ready" ? <Award size={21} /> : <Lock size={18} />}</span><span className="min-w-0"><b>Certificate</b><span className="s">{cert === "ready" ? "Your certificate is ready. Open it." : cert === "wait" ? "Being prepared. Check back soon." : step === "passed" ? `Opens when you finish ${left === 1 ? "your last module" : `your last ${left} modules`}` : "Opens when you pass the capstone"}</span></span></K>
    </div>
  );
}

const fix = (v) => { const s = String(v || "").trim(); return s && !/^https?:\/\//i.test(s) && /^[\w-]+(\.[\w-]+)+/.test(s) ? `https://${s}` : s; };
const okay = (r, v) => !!v && !/\s/.test(v) && !!(LINK_TYPES.find((t) => t.key === r.type) || LINK_TYPES.at(-1)).test(v);
export default function CapstonePage({ info, student, course, taskStore, onBack, onCertificate }) {
  const { task, sub, step, due, cap, left, cert, can } = info; const links = task.requiredLinks || []; const key = `fj-cap-${task.id}-${student.id}`;
  const back = step === "back"; const askFor = links.map((r, i) => !sub || (back && sub.linkGrades?.[i]?.decision === "resubmit") || (step !== "passed" && !sub.links?.[i] && sub.linkGrades?.[i]?.decision !== "approved")); const asking = can && (step === "open" || (links.length ? step !== "lock" && step !== "passed" && askFor.some(Boolean) : back));
  const [val, setVal] = useState(() => { let d = null; try { d = JSON.parse(localStorage.getItem(key) || "null"); } catch { /* private window */ } return d || { l: sub?.links || {}, note: back ? sub.note || "" : "" }; });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [tried, setTried] = useState(false); const [just] = useState(() => step === "in" && Date.now() - (sub.submittedAt || 0) < 60000); const head = useRef(null);
  useEffect(() => { if (just) { window.scrollTo(0, 0); head.current?.focus({ preventScroll: true }); } }, []);
  useEffect(() => { if (asking) try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* private window */ } }, [val]);
  const url = (i) => fix(val.l[i]); const missing = links.filter((r, i) => askFor[i] && !okay(r, url(i))).length;
  async function handIn(e) {
    e.preventDefault(); if (busy) return; setTried(true); setErr("");
    if (links.length ? missing : !val.note.trim()) { setErr(links.length ? `${missing} ${missing === 1 ? "link still needs" : "links still need"} your attention. They are marked above.` : "Write your answer first."); return; }
    setBusy(true); const now = Date.now(), again = !!sub;
    try {
      let shut = false; const saved = await taskStore.change(task.id, (t) => {
        if (!canHandIn(t, student)) { shut = true; return t; } // she switched it off while this page was open
        const was = t.submissions?.[student.id]; const { draft, ...old } = was || {};
        const next = links.length ? { ...old, note: old.note || "", links: { ...(old.links || {}) }, linkGrades: { ...(old.linkGrades || {}) } } : { ...old, note: val.note.trim(), status: "in review" };
        if (links.length) links.forEach((r, i) => { if (askFor[i]) { next.links[i] = url(i); next.linkGrades[i] = { decision: null, score: null, feedback: "" }; } });
        else if (was) next.history = [...(was.history || []), { note: was.note, submittedAt: was.submittedAt, feedback: was.comment }];
        next.score = null; next.round = was ? (was.round || 0) + 1 : 0; next.submittedAt = now; next.lastActivityAt = now; if (due && !was && now > new Date(due).getTime()) next.late = true;
        if (links.length) next.status = deriveSubmissionStatus(t, { ...next, status: "needs review" });
        return { ...t, submissions: { ...(t.submissions || {}), [student.id]: next } };
      });
      if (shut) { setBusy(false); setErr("Handing in was closed a moment ago, so this didn't go in. Message Fidelia. What you typed is still here."); return; }
      if (!saved?.submissions?.[student.id]) throw new Error("not saved");
    } catch (x) { console.error("capstone hand in", x); setBusy(false); setErr("It didn't go through. Check your internet and press the button again. What you typed is still here."); return; }
    try { localStorage.removeItem(key); } catch { /* private window */ }
    notifyAdminTaskSubmitted({ studentName: student.name, taskTitle: `Capstone: ${task.title}${again ? " (sent again)" : ""}`, courseName: course.title });
    setBusy(false); setTried(false);
  }
  const title = { passed: `You passed with ${cap.pct}%`, back: "Your capstone was sent back", low: `You scored ${cap.pct}%`, in: just ? "You've handed it in. Well done." : "Your capstone is with Fidelia", open: "One step left: your capstone", lock: "Your capstone", shut: "Your capstone" }[step];
  const top = { passed: cert === "ready" ? "Your certificate is ready." : cert === "wait" ? "Your certificate is being prepared. Check back soon." : `Finish your last ${left === 1 ? "module" : `${left} modules`} and your certificate opens.`, back: "Fidelia has left you notes below. Fix those parts and hand them in again. Everything already approved stays approved.", low: `You need ${PASS}% to pass. Fidelia will tell you what to improve.`, in: "Fidelia has been told. You'll get an email and a notification when it has been scored.", open: `Pass this with ${PASS}% or more and your certificate opens. ${when(due)}`, shut: "You can read it here, but handing in is closed for now. Message Fidelia if you still need to hand it in.", lock: `This opens when you finish ${left === 1 ? "your last module" : `your last ${left} modules`}. ${when(due)}` }[step];
  return (
    <div className="cap cap-page">
      <button onClick={onBack} className="cap-l inline-flex items-center gap-1.5" style={{ textDecoration: "none" }}><ArrowLeft size={16} /> Back to your path</button>
      <h1 ref={head} tabIndex={-1} className="f-display text-[32px] mt-2" style={{ fontWeight: 500, lineHeight: 1.15, outline: "none" }}>{title}</h1>
      <p className="mt-2 text-[17px]" style={{ color: "var(--ink2)", textWrap: "pretty" }}>{top}</p>
      {step === "passed" && onCertificate && <button className="cap-b mt-5" onClick={onCertificate}><Award size={18} /> Go to my certificate</button>}
      {sub?.comment && !["in"].includes(step) && <div className="cap-note mt-5"><strong style={{ fontWeight: 500 }}>Fidelia said:</strong> {sub.comment}</div>}
      {step !== "lock" && <form onSubmit={handIn} noValidate>
        {partsOf(task).map((p, n) => <section className="sec" key={p.id || "first"}>
          <div className="cap-read"><h2>{p.title}</h2>
          {p.description && <RichText html={p.description} className="rich-content text-[17px]" style={{ color: "var(--ink)", lineHeight: 1.7, overflowWrap: "anywhere" }} />}
          {p.files?.length > 0 && <div className="grid gap-2"><div className="lab">Files you need</div><TaskFileList files={p.files} /></div>}
          {n === 0 && task.tools && <p className="hint">Tools: {task.tools}</p>}</div>
          {p.links.length > 0 && <div className="grid gap-4"><div><div className="lab">{sub ? "What you handed in" : asking ? "Hand in these links" : "Links to hand in"}</div>{!sub && asking && n === partsOf(task).findIndex((x) => x.links.length) && <p className="hint">Before you paste each one, make sure anyone with the link can view it.</p>}</div>
            {p.links.map((r) => { const i = r.i, g = sub?.linkGrades?.[i], v = val.l[i] || "", good = okay(r, url(i)), kind = LINK_TYPES.find((t) => t.key === r.type) || LINK_TYPES.at(-1);
              if (g?.late || (step === "passed" && !sub?.links?.[i])) return null;
              if (!askFor[i] || !asking) return <div className="cap-f" key={i}><span><b style={{ fontWeight: 500 }}>{r.label || kind.label}</b>{g?.decision === "approved" && <span className="ok">, approved{g.score != null ? ` (${g.score}%)` : ""}</span>}</span>{sub?.links?.[i] && <a href={fix(sub.links[i])} target="_blank" rel="noreferrer" className="accent-text text-[15px]" style={{ overflowWrap: "anywhere", textDecoration: "underline", textUnderlineOffset: 4 }}>{sub.links[i]}</a>}{g?.feedback && <div className="cap-note">{g.feedback}</div>}</div>;
              return <div className="cap-f" key={i}>{g?.decision === "resubmit" && g.feedback && <div className="cap-note bad"><strong style={{ fontWeight: 500 }}>Fidelia said:</strong> {g.feedback}</div>}<label htmlFor={`cap-${i}`} style={{ fontWeight: 500 }}>{r.label || kind.label}</label><input id={`cap-${i}`} type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="input-field rounded-xl px-3.5" placeholder={kind.placeholder} value={v} aria-invalid={tried && !good} aria-describedby={`cap-h-${i}`} onChange={(e) => { setVal((x) => ({ ...x, l: { ...x.l, [i]: e.target.value } })); setErr(""); }} />
                <small id={`cap-h-${i}`} className={v.trim() ? (good ? "ok" : "no") : tried ? "no" : ""} style={v.trim() || tried ? undefined : { color: "var(--mut)" }}>{v.trim() ? (good ? <>Looks right. <a href={url(i)} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>Open it to check</a> that Fidelia can see it.</> : `This doesn't look like a ${kind.key === "other" ? "link" : `${kind.label} link`}. Copy the full link and paste it here.`) : tried ? "Add this link." : g?.decision === "resubmit" ? "You can use the same link if you fixed the same file." : ""}</small></div>; })}</div>}
        </section>)}
        {!links.length && <section className="sec">{(sub?.history || []).map((h, i) => <div key={i} className="cap-note"><div className="hint">Your earlier answer</div><div className="whitespace-pre-wrap">{h.note}</div></div>)}{asking ? <label className="cap-f"><span className="lab">{task.proofType && task.proofType !== "text" ? "Your answer, or the link to your work" : "Your answer"}</span><textarea className="input-field rounded-xl px-3.5 py-3" rows={9} value={val.note} onChange={(e) => { setVal((x) => ({ ...x, note: e.target.value })); setErr(""); }} /></label> : sub && <div><div className="lab mb-2">Your answer</div><div className="whitespace-pre-wrap" style={{ overflowWrap: "anywhere" }}>{sub.note}</div></div>}</section>}
        {asking && <section className="sec">{err && <p role="alert" style={{ color: "var(--bad)", fontWeight: 500 }}>{err}</p>}<button className="cap-b justify-self-start" disabled={busy} style={{ minHeight: 54 }}>{busy ? "Handing it in…" : sub ? "Hand it in again" : "Hand in my capstone"}</button><p className="hint">What you type is kept on this phone until you hand it in.</p></section>}
      </form>}
    </div>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, X } from "lucide-react";
import { Field, FileField, RichTextEditor } from "./components.jsx";
import { SearchBox, finds } from "./search.jsx";
import { inCohort, learningIn } from "./lib/cohort.js";
import { LINK_TYPES } from "./lib/data.js";
import { dayName, moveAnswers, onTask, partsOf } from "./lib/capstone.js";
import { sendTaskAssignedEmail } from "./lib/email.js";
import { composeManyLink, MAX_BCC_LINK } from "./lib/emailLink.js";
import { copyText } from "./lib/copy.js";
import "./capstone.css";

const rid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const pad = (n) => String(n).padStart(2, "0");
const toDay = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const endOf = (day) => day ? new Date(`${day}T23:59:00`).toISOString() : null;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toDay(d.toISOString()); };

// Where a student is with this capstone, in a few words.
function standing(task, course, s) {
  const sub = task?.submissions?.[s.id]; const e = s.enrollments.find((x) => x.courseId === course.id); const left = course.modules.length - new Set(e?.completedModuleIds || []).size;
  if (sub) return sub.status === "approved" ? `scored ${sub.score ?? 100}%` : sub.status === "waiting on student" ? "sent back" : "handed in";
  return left > 0 ? `${left} ${left === 1 ? "module" : "modules"} left` : "finished the modules";
}

export default function CapstoneEditor({ course, task, taskStore, students, cohorts, onBack }) {
  const [parts, setParts] = useState(() => task ? partsOf(task).map((p) => ({ id: p.id, title: p.title || "", description: p.description || "", files: p.files || [], links: p.links.map((l) => ({ key: rid("l"), type: l.type, label: l.label || "", from: l.i })) })) : [{ id: "", title: "", description: "", files: [], links: [] }]);
  // A capstone made under Tasks for a whole cohort opens here with that cohort already switched on.
  const old = task && !task.rollout && task.cohortId && task.cohortId !== "all" && cohorts.some((c) => c.id === task.cohortId) ? task.cohortId : null; const madeAt = Number(String(task?.id || "").replace(/\D/g, ""));
  const [roll, setRoll] = useState(() => old ? { [old]: { on: true, dueAt: task.deadlineAt || null, toldAt: madeAt > 1.6e12 ? new Date(madeAt).toISOString() : new Date().toISOString() } } : Object.fromEntries(Object.entries(task?.rollout || {}).map(([k, v]) => [k, { ...v }]))); const [tell, setTell] = useState({});
  const [people, setPeople] = useState(() => (task?.assigned || []).filter((id) => { const s = students.find((x) => x.id === id); return s && !(old && learningIn(s, old, course.id)); })); const [theirDay, setTheirDay] = useState(toDay(task?.deadlineAt)); const [q, setQ] = useState(""); const [open, setOpen] = useState(null); const [who, setWho] = useState("");
  const [dirty, setDirty] = useState(false); const [leaving, setLeaving] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(""); const [done, setDone] = useState(null); const [failed, setFailed] = useState([]); const [gone, setGone] = useState(false);
  const live = useRef(true); useEffect(() => () => { live.current = false; }, []); const idRef = useRef(task?.id || rid("t")); const isNew = useRef(!task);
  useEffect(() => { if (!dirty && !busy) return; const f = (e) => { e.preventDefault(); e.returnValue = ""; }; window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f); }, [dirty, busy]);
  const touch = () => { setDirty(true); setDone(null); setErr(""); };
  const setPart = (id, x) => { setParts((l) => l.map((p) => p.id === id ? { ...p, ...x } : p)); touch(); };
  const setLinks = (id, fn) => { setParts((l) => l.map((p) => p.id === id ? { ...p, links: fn(p.links) } : p)); touch(); };
  const setCo = (id, x) => { setRoll((r) => ({ ...r, [id]: { ...(r[id] || {}), ...x } })); touch(); };
  const mine = cohorts.filter((c) => (c.courseIds || []).includes(course.id) || students.some((s) => inCohort(s, c.id, course.id)));
  const inAll = (cid) => students.filter((s) => learningIn(s, cid, course.id)); const picked = (cid) => { const o = roll[cid]?.only; return o ? inAll(cid).filter((s) => o.includes(s.id)) : inAll(cid); }; // Ticked (or joined) after the others were emailed, so they still have to be told.
  const newOnes = (cid) => { const r = roll[cid] || {}; return r.toldAt && r.toldIds ? picked(cid).filter((s) => !r.toldIds.includes(s.id) && !task?.submissions?.[s.id]) : []; }; const asks = (cid) => tell[cid] ?? (!roll[cid]?.toldAt || newOnes(cid).length > 0);
  const takers = students.filter((s) => learningIn(s, "all", course.id));
  const total = parts.reduce((n, p) => n + p.links.length, 0);

  async function save() {
    if (!parts[0].title.trim()) { setErr("Give the capstone a title first."); return; }
    const noDay = mine.find((c) => roll[c.id]?.on && !roll[c.id].dueAt); if (noDay) { setErr(`Choose the day ${noDay.name} should hand it in.`); return; }
    const none = mine.find((c) => roll[c.id]?.on && picked(c.id).length === 0 && roll[c.id].only); if (none) { setErr(`Tick at least one person in ${none.name}, or switch it off.`); return; }
    const bare = parts.find((p) => p.id && !p.title.trim()); if (bare) { setErr("Give the second task a title, or remove it."); return; }
    setBusy("Saving…"); setErr("");
    const rows = parts.flatMap((p) => p.links.map((l) => ({ from: l.from, type: l.type, label: l.label.trim() || LINK_TYPES.find((t) => t.key === l.type)?.label || "Link", part: p.id })));
    // Once it has been on for a cohort, switching it off closes handing in, but they still see it.
    const rollout = Object.fromEntries(Object.entries(roll).map(([k, v]) => [k, { ...v, opened: !!(v.opened || v.on || task?.rollout?.[k]?.on) }]));
    const file = (l) => l.filter((f) => f.file); const [first, ...more] = parts;
    const content = { title: first.title.trim(), description: first.description, files: file(first.files), more: more.map((p) => ({ id: p.id, title: p.title.trim(), description: p.description, files: file(p.files) })), requiredLinks: rows.map(({ from, ...r }) => r), courseId: course.id, isCapstone: true, rollout, assigned: people, deadlineAt: people.length ? endOf(theirDay) : null, proofType: rows.length ? "link" : "text" };
    let saved;
    try {
      saved = isNew.current ? await taskStore.add({ id: idRef.current, submissions: {}, ...content }) : await taskStore.change(idRef.current, (now) => ({ ...now, ...content, cohortId: now.cohortId && now.cohortId !== "all" ? "all" : now.cohortId, submissions: moveAnswers(now.submissions || {}, rows), rollout: Object.fromEntries(Object.entries(rollout).map(([k, v]) => [k, { ...(now.rollout?.[k] || {}), ...v }])), remindedIds: same(now, content) ? now.remindedIds : [] }));
      if (!saved) throw new Error("gone");
    } catch (e) { console.error("capstone save", e); setBusy(""); setErr("That didn't save. Check your internet and press Save again. Your writing is still here."); return; }
    isNew.current = false; let at = 0; setParts((l) => l.map((p) => ({ ...p, links: p.links.map((k) => ({ ...k, from: at++ })) }))); setDirty(false);
    const to = mine.filter((c) => roll[c.id]?.on && asks(c.id));
    if (to.length) await tellThem(saved, to); else { setBusy(""); setDone("Saved."); }
  }
  const same = (now, c) => JSON.stringify(now.rollout || {}) === JSON.stringify(c.rollout) && now.deadlineAt === c.deadlineAt;
  // One email each, to people who haven't handed in. Stops after three failures in a row (the daily limit may be used up).
  async function tellThem(saved, to) {
    let sent = 0, row = 0; const bad = []; const told = {};
    const list = to.flatMap((c) => inAll(c.id).filter((s) => { const o = saved.rollout[c.id]?.only; return !o || o.includes(s.id); }).filter((s) => { const n = newOnes(c.id); return !n.length || n.some((x) => x.id === s.id); }).filter((s) => !saved.submissions?.[s.id] && s.email).map((s) => ({ s, c })));
    for (let i = 0; i < list.length; i++) {
      const { s, c } = list[i]; if (row >= 3) { bad.push(s); continue; }
      if (live.current) setBusy(`Telling ${i + 1} of ${list.length}…`);
      const r = await sendTaskAssignedEmail({ email: s.email, name: s.name, taskTitle: `Capstone: ${saved.title}`, courseName: course.title, loginUrl: window.location.origin, deadlineText: dayName(saved.rollout[c.id].dueAt) });
      if (r?.ok) { sent++; row = 0; (told[c.id] ||= []).push(s.id); } else { row++; bad.push(s); }
      if (i < list.length - 1) await new Promise((x) => setTimeout(x, 450));
    }
    const at = new Date().toISOString(); const mark = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, to.some((c) => c.id === k) ? { ...v, toldAt: at, told: told[k]?.length || 0, toldIds: [...new Set([...(v.toldIds || []), ...(told[k] || [])])] } : v]));
    try { await taskStore.change(saved.id, (now) => ({ ...now, rollout: mark(now.rollout || {}) })); } catch (e) { console.error("capstone told", e); }
    if (!live.current) return; setRoll(mark); setTell({}); setFailed(bad); setBusy("");
    setDone(list.length === 0 ? "Saved. There was nobody new to email." : `Saved. ${sent} ${sent === 1 ? "person has" : "people have"} been emailed.`);
  }
  async function remove() {
    setBusy("Removing…");
    try { await taskStore.change(idRef.current, (now) => ({ ...now, isCapstone: false, formerCapstone: true, rollout: {} })); onBack(); } catch (e) { console.error(e); setBusy(""); setErr("It wasn't removed. Check your internet and try again."); }
  }
  const mails = failed.map((s) => s.email);
  return (
    <div className="cap" style={{ maxWidth: 820 }}>
      <button onClick={() => dirty ? setLeaving(true) : onBack()} disabled={!!busy} className="cap-l inline-flex items-center gap-1.5" style={{ textDecoration: "none" }}><ArrowLeft size={16} /> Back to {course.title}</button>
      {leaving && <div role="alertdialog" aria-label="Not saved yet" className="cap-note bad flex items-center justify-between gap-3 flex-wrap my-3"><span>You have changes that aren't saved.</span><span className="flex gap-2"><button className="cap-b" onClick={() => { setLeaving(false); save(); }}>Save</button><button className="cap-b q" onClick={onBack}>Leave without saving</button></span></div>}
      <h1 className="f-display text-[30px] mt-2" style={{ fontWeight: 500 }}>{task || !isNew.current ? "Capstone" : "Add the capstone"}</h1>
      <p className="hint mt-2">The last step of {course.title}. It opens when a student finishes the last module, and their certificate opens only when they pass it with 80% or more.</p>

      {parts.map((p, n) => <section className="sec" key={p.id || "first"}>
        <div className="flex items-center justify-between gap-3"><h2>{n === 0 ? "The capstone" : `Task ${n + 1}`}</h2>{p.id && <button className="cap-l" onClick={() => { setParts((l) => l.filter((x) => x.id !== p.id)); touch(); }}>Remove this task</button>}</div>
        <Field label="Title" value={p.title} onChange={(e) => setPart(p.id, { title: e.target.value })} placeholder={n ? "Post task" : "Capstone project"} />
        <div><div className="lab mb-1.5">What they need to do</div><RichTextEditor value={p.description} onChange={(v) => { if (v !== p.description) setPart(p.id, { description: v }); }} minRows={8} /></div>
        <div className="grid gap-2"><div className="lab">Files they need</div><p className="hint">The brief, a slide deck, a template. Add as many as you like.</p>
          {p.files.map((f, i) => <div key={f.id || i} className="flex items-center gap-2"><div className="flex-1 min-w-0"><FileField value={f.file} onChange={(v) => setPart(p.id, { files: p.files.map((x, k) => k === i ? { ...x, file: v } : x) })} /></div><button className="x" aria-label="Remove this file" onClick={() => setPart(p.id, { files: p.files.filter((_, k) => k !== i) })}><X size={18} /></button></div>)}
          <button className="cap-l inline-flex items-center gap-1.5 justify-self-start" onClick={() => setPart(p.id, { files: [...p.files, { id: rid("f"), file: null }] })}><Plus size={16} /> Add a file</button></div>
        <div className="grid gap-3"><div className="lab">Links they hand in</div>
          {p.links.map((l) => <div className="ln" key={l.key}><select aria-label="Kind of link" className="input-field rounded-xl px-3" value={l.type} onChange={(e) => { const was = LINK_TYPES.find((t) => t.key === l.type)?.label, now = LINK_TYPES.find((t) => t.key === e.target.value).label; setLinks(p.id, (x) => x.map((k) => k.key === l.key ? { ...k, type: e.target.value, label: !k.label || k.label === was ? now : k.label } : k)); }}>{LINK_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
            <input aria-label="What this link is for" className="input-field rounded-xl px-3.5" placeholder="What is this link? For example, Weekly report" value={l.label} onChange={(e) => setLinks(p.id, (x) => x.map((k) => k.key === l.key ? { ...k, label: e.target.value } : k))} />
            <button className="x" aria-label={`Remove ${l.label || "this link"}`} onClick={() => setLinks(p.id, (x) => x.filter((k) => k.key !== l.key))}><X size={18} /></button></div>)}
          <button className="cap-l inline-flex items-center gap-1.5 justify-self-start" onClick={() => setLinks(p.id, (x) => [...x, { key: rid("l"), type: "gdoc", label: "Google Doc" }])}><Plus size={16} /> Add a link</button>
          {total === 0 && n === 0 && <p className="hint">With no links here, students type their answer instead.</p>}</div>
      </section>)}
      <section className="sec"><button className="cap-b q justify-self-start" onClick={() => { setParts((l) => [...l, { id: rid("p"), title: "", description: "", files: [], links: [] }]); touch(); }}><Plus size={17} /> Add another task</button><p className="hint">For example a post task. Students see it under the first one and hand everything in together.{total > 0 ? ` They will hand in ${total} ${total === 1 ? "link" : "links"} altogether.` : ""}</p></section>

      <section className="sec"><h2>Who can do it now</h2><p className="hint">On means they can hand it in. When you switch a cohort off, they still see their capstone and their score, but they can't hand it in. Everyone has to finish the last module first.</p>
        {mine.length === 0 && <p>No cohort has this course yet. Add it to one under Cohorts.</p>}
        <div>{mine.map((c) => { const r = roll[c.id] || {}, l = inAll(c.id), p = picked(c.id), all = !r.only; const asked = asks(c.id), fresh = newOnes(c.id); return <div className="cap-row" key={c.id}>
          <div><b>{c.name}</b><div className="hint">{r.on && !all ? `Only ${p.length} of ${l.length} ${l.length === 1 ? "student" : "students"}` : r.on ? `All ${l.length} ${l.length === 1 ? "student" : "students"}` : `${l.length} ${l.length === 1 ? "student" : "students"}${r.opened || task?.rollout?.[c.id]?.on ? ". Handing in is closed" : ""}`}{l.length > 0 && <>. <button className="cap-l" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id}>{open === c.id ? "Hide names" : r.on ? "Choose people" : "See names"}</button></>}</div></div>
          <button className="cap-sw" role="switch" aria-checked={!!r.on} aria-label={`Capstone for ${c.name}`} onClick={() => { if (!r.on) setOpen(c.id); setWho(""); setCo(c.id, { on: !r.on, ...(!r.on && !r.dueAt ? { dueAt: endOf(inDays(14)) } : {}) }); }} />
          {r.on && <div className="more"><label className="cap-f"><span className="lab">Hand in by</span><input type="date" className="input-field rounded-xl px-3.5" value={toDay(r.dueAt)} onChange={(e) => setCo(c.id, { dueAt: endOf(e.target.value) })} /></label>
            <span className="flex gap-2">{[7, 14, 21].map((n) => <button key={n} className="cap-l px-1" onClick={() => setCo(c.id, { dueAt: endOf(inDays(n)) })}>{n} days</button>)}</span>
            <label className="cap-ck"><input type="checkbox" checked={asked} onChange={(e) => { setTell((t) => ({ ...t, [c.id]: e.target.checked })); touch(); }} /> {fresh.length ? `Notify the ${fresh.length} new ${fresh.length === 1 ? "person" : "people"}` : r.toldAt ? "Notify them again" : "Notify them"}</label>
            {r.toldAt && !asked && <span className="hint" style={{ minHeight: 44, display: "flex", alignItems: "center" }}>Emailed {r.told ?? ""} on {dayName(r.toldAt)}</span>}</div>}
          {open === c.id && (r.on ? <div className="cap-pick"><p className="hint">{all ? "Everyone is ticked, and anyone who joins later gets it too. Untick people, or clear all and tick only the ones you want." : "Only the people you tick can do it. People who join later are not included unless you tick them."}</p>
            <div className="flex gap-x-5 flex-wrap items-center"><button className="cap-l" onClick={() => setCo(c.id, { only: null })}>Tick everyone</button><button className="cap-l" onClick={() => setCo(c.id, { only: [] })}>Clear all</button></div>
            {l.length > 8 && <SearchBox value={who} onChange={setWho} placeholder="Search a name or email" style={{ maxWidth: 380 }} />}
            <ul className="cap-ppl">{l.filter((s) => finds(who, [s.name, s.email, s.studentId])).map((s) => <li key={s.id}><label className="cap-ck"><input type="checkbox" checked={all || r.only.includes(s.id)} onChange={(e) => { const now = all ? l.map((x) => x.id) : r.only, next = e.target.checked ? [...now, s.id] : now.filter((x) => x !== s.id); setCo(c.id, { only: next }); }} /><span className="nm">{String(s.name).trim()} <span>{standing(task, course, s)}</span></span></label></li>)}</ul></div>
            : <ul className="cap-ppl">{l.map((s) => <li key={s.id}>{String(s.name).trim()} <span>{standing(task, course, s)}</span></li>)}</ul>)}
        </div>; })}</div>
        <div className="grid gap-2 mt-2"><div className="lab">Someone who isn't in those cohorts</div><p className="hint">Search their name to let them do it too, for example someone from an earlier cohort. They also have to finish the last module first.</p>
          {people.length > 0 && <><div className="flex flex-wrap gap-2" style={{ maxHeight: 230, overflowY: "auto" }}>{people.map((id) => { const s = students.find((x) => x.id === id); return s && <button key={id} className="rounded-full px-4 inline-flex items-center gap-2 text-[15px]" style={{ minHeight: 44, background: "var(--tint)" }} aria-label={`Remove ${s.name}`} onClick={() => { setPeople((l) => l.filter((x) => x !== id)); touch(); }}>{String(s.name).trim()} <X size={15} /></button>; })}</div>
            <label className="cap-f" style={{ maxWidth: 260 }}><span className="lab">They hand in by (you can leave this empty)</span><input type="date" className="input-field rounded-xl px-3.5" value={theirDay} onChange={(e) => { setTheirDay(e.target.value); touch(); }} /></label></>}
          <SearchBox value={q} onChange={setQ} placeholder="Search a name or email" style={{ maxWidth: 420 }} />
          {q.trim() && <div className="flex flex-wrap gap-2">{takers.filter((s) => !people.includes(s.id) && finds(q, [s.name, s.email, s.studentId])).slice(0, 8).map((s) => <button key={s.id} className="cap-b q" onClick={() => { setPeople((l) => [...l, s.id]); setQ(""); touch(); }}><Plus size={16} /> {String(s.name).trim()}</button>)}{!takers.some((s) => finds(q, [s.name, s.email, s.studentId])) && <span className="hint">Nobody taking this course matches that.</span>}</div>}</div>
      </section>

      {!isNew.current && !busy && <section className="sec">
        {!gone && <button className="cap-l" onClick={() => setGone(true)}>Remove it from this course</button>}
        {gone && <span className="flex items-center gap-3 flex-wrap"><span className="text-[15px]">Remove it? What people handed in stays under Tasks.</span><button className="cap-l" style={{ color: "var(--bad)" }} onClick={remove}>Yes, remove</button><button className="cap-l" onClick={() => setGone(false)}>Keep it</button></span>}</section>}
      {failed.length > 0 && <div className="cap-note bad mb-4" role="alert"><p><strong style={{ fontWeight: 500 }}>{failed.length} {failed.length === 1 ? "email" : "emails"} didn't go out.</strong> Your daily email limit may be used up. They still see the capstone in their account. You can email them from your Gmail:</p><div className="flex gap-2 flex-wrap mt-3">{mails.length <= MAX_BCC_LINK && <a className="cap-b" href={composeManyLink(mails)} target="_blank" rel="noreferrer">Email them in Gmail</a>}<button className="cap-b q" onClick={() => copyText(mails.join(", ")).then((ok) => ok && setDone("Addresses copied."))}>Copy their addresses</button></div></div>}
      <div className="cap-bar"><button className="cap-b" disabled={!!busy} onClick={save}>{busy || "Save the capstone"}</button>
        <span role="status" style={{ color: err ? "var(--bad)" : done ? "var(--good)" : "var(--mut)", fontWeight: err || done ? 500 : 400 }}>{busy.startsWith("Telling") ? "Keep this page open until it finishes." : err || done || (dirty ? "Not saved yet" : "")}</span></div>
    </div>
  );
}

// The line under the modules on the course page.
export function CapstoneLine({ course, task, cohorts, students, onOpen }) {
  const on = cohorts.filter((c) => task.rollout?.[c.id]?.on); const subs = Object.entries(task.submissions || {}); const wait = subs.filter(([, v]) => v.status === "needs review" || v.status === "in review").length; const by = students.filter((s) => (task.assigned || []).includes(s.id) && onTask(task, s)).length;
  return (
    <button onClick={onOpen} className="w-full text-left flex items-center justify-between gap-4 flex-wrap py-5 mb-6" style={{ borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
      <span className="min-w-0" style={{ flex: "1 1 260px" }}><span className="block text-[14px]" style={{ color: "var(--accent)" }}>Last step: capstone</span><span className="block text-[18px]" style={{ fontWeight: 600 }}>{task.title}</span>
        <span className="block text-[15px] mt-0.5" style={{ color: "var(--mut)" }}>{on.length ? `On for ${on.map((c) => `${c.name} (${[task.rollout[c.id].only ? `${task.rollout[c.id].only.length} ${task.rollout[c.id].only.length === 1 ? "person" : "people"}` : "everyone", task.rollout[c.id].dueAt && `due ${dayName(task.rollout[c.id].dueAt)}`].filter(Boolean).join(", ")})`).join(" and ")}.` : by ? `Given to ${by} ${by === 1 ? "person" : "people"} by name. Not on for any cohort.` : "Not on for any cohort yet."}{subs.length ? ` ${subs.length} handed in${wait ? `, ${wait} waiting for your score` : ""}.` : ""}</span></span>
      <span className="accent-text text-[15px]" style={{ fontWeight: 600 }}>Edit capstone</span>
    </button>);
}

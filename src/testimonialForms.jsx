import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, ExternalLink, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { Field, SelectF } from "./components.jsx";
import { DownloadButton } from "./download.jsx";
import { Found, SearchBox, finds } from "./search.jsx";
import { FIELD_TYPES, deleteWaitlist, deleteWaitlistEntry, fetchWaitlistEntries, hasOptions, saveWaitlist } from "./lib/waitlist.js";
import { FORM_KINDS, copyForm, fetchTestimonialForms, makeForm, readReply, safeUrl, testimonialLink } from "./lib/testimonialForms.js";
import { cohortNames } from "./lib/cohort.js";
import { formatDateTime } from "./lib/data.js";

const Btn = ({ kind = "soft", className = "", style, ...p }) => <button type="button" className={`${kind === "main" ? "btn-primary" : kind === "soft" ? "btn-soft" : ""} rounded-lg px-4 text-[14px] inline-flex items-center gap-2 ${className}`} style={{ minHeight: 44, fontWeight: 600, ...style }} {...p} />;
const Switch = ({ on, onChange, label }) => <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="shrink-0" style={{ width: 52, height: 44, display: "grid", placeItems: "center" }}><span style={{ width: 44, height: 26, borderRadius: 99, background: on ? "var(--good-fill)" : "var(--line2)", position: "relative", transition: "background .15s" }}><span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: 99, background: "#fff", transition: "left .15s" }} /></span></button>;
const shareText = (f) => `Hi, it was good working with you. Could you leave me a few words about how it went? It takes about three minutes: ${testimonialLink(f.id)}`;

// ---- "New form": who it is for, a name, and the link is ready.
function NewForm({ from, forms, onMake, onClose }) {
  const ref = useRef(null); const [who, setWho] = useState(from?.who || "website"); const [name, setName] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  useEffect(() => { ref.current?.showModal?.(); }, []); const k = FORM_KINDS[who];
  async function go(e) { e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); setError(""); try { await onMake(from ? copyForm(from, name) : makeForm(who, name, forms.find((x) => x.who === who))); onClose(); } catch (x) { console.error("make testimonial form", x); setBusy(false); setError("It didn't save. Check your connection and try again."); } }
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="modal-in" aria-label="New testimonial form" style={{ border: 0, padding: 0, margin: "auto", borderRadius: 22, width: "min(94vw, 480px)", color: "var(--ink)", background: "var(--card)" }}>
      <form onSubmit={go} className="p-6 grid gap-4">
        <div className="flex items-start justify-between gap-3"><div className="f-display text-[21px]">{from ? `Copy the form for ${from.name}` : "New testimonial form"}</div><button type="button" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, display: "grid", placeItems: "center", margin: "-8px -10px 0 0" }}><X size={20} /></button></div>
        {!from && <div className="grid gap-2" role="radiogroup" aria-label="Who is it for">{Object.entries(FORM_KINDS).map(([key, x]) => <button type="button" key={key} role="radio" aria-checked={who === key} onClick={() => setWho(key)} className="rounded-xl px-4 text-left text-[15px]" style={{ minHeight: 48, fontWeight: 600, border: `1.5px solid ${who === key ? "var(--accent)" : "var(--line)"}`, background: who === key ? "var(--tint)" : "transparent" }}>{x.label}</button>)}</div>}
        <Field label={k.nameLabel} value={name} onChange={(e) => setName(e.target.value)} placeholder={`For example, ${k.placeholder}`} />
        {error && <div className="text-[14px]" style={{ color: "var(--bad)" }}>{error}</div>}
        <button className="btn-primary rounded-xl px-6 text-[15px]" style={{ minHeight: 48 }} disabled={!name.trim() || busy}>{busy ? "Making it…" : "Make the link"}</button>
      </form>
    </dialog>
  );
}

function EditForm({ form, onSave, onBack }) {
  const [f, setF] = useState(form); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (x) => setF((p) => ({ ...p, ...x })); const setQ = (i, x) => set({ fields: f.fields.map((q, n) => n === i ? { ...q, ...x } : q) });
  const move = (i, d) => { const a = [...f.fields], j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ fields: a }); };
  const area = (label, key, rows = 3) => <label className="block"><span className="block text-[14px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</span><textarea className="input-field rounded-lg px-3.5 py-2.5" rows={rows} value={f[key] || ""} onChange={(e) => set({ [key]: e.target.value })} /></label>;
  async function save() {
    setError(""); if (!f.title.trim()) return setError("The form needs a heading.");
    if (!f.fields.length || f.fields.some((q) => !q.label.trim())) return setError("Every question needs some words.");
    const bad = f.fields.find((q) => hasOptions(q.type) && q.options.filter((o) => o.trim()).length < 2); if (bad) return setError(`"${bad.label}" needs at least two choices, one on each line.`);
    if (f.buttonUrl.trim() && !safeUrl(f.buttonUrl)) return setError("The button's link doesn't look right. It should look like www.mysite.com.");
    setBusy(true); const main = f.fields.find((q) => q.main) || f.fields.find((q) => q.type === "paragraph") || f.fields[0];
    try { await onSave({ ...f, title: f.title.trim(), buttonUrl: safeUrl(f.buttonUrl), fields: f.fields.map((q) => ({ ...q, label: q.label.trim(), main: q.id === main.id, options: hasOptions(q.type) ? q.options.map((o) => o.trim()).filter(Boolean) : [] })) }); onBack(); }
    catch (e) { console.error("save testimonial form", e); setBusy(false); setError("It didn't save. Check your connection and try again."); }
  }
  return (
    <div className="max-w-[680px] grid gap-5">
      <button onClick={onBack} className="flex items-center gap-1.5 text-[14px] justify-self-start" style={{ color: "var(--mut)", minHeight: 44 }}><ArrowLeft size={16} /> Back to forms</button>
      <section className="card rounded-2xl p-6 grid gap-4"><h2 className="text-[18px]" style={{ fontWeight: 500 }}>What they see first</h2><Field label="Heading" value={f.title} onChange={(e) => set({ title: e.target.value })} />{area("A short line under it", "intro", 2)}<Field label="Name for you only (which client or class)" value={f.name} onChange={(e) => set({ name: e.target.value })} /></section>
      <section className="card rounded-2xl p-6 grid gap-4"><h2 className="text-[18px]" style={{ fontWeight: 500 }}>Questions</h2><p className="text-[14px]" style={{ color: "var(--mut)" }}>Name and email are always asked.</p>
        {f.fields.map((q, i) => <div key={q.id} className="rounded-xl p-4 grid gap-3" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          <Field label={`Question ${i + 1}`} value={q.label} onChange={(e) => setQ(i, { label: e.target.value })} />
          <SelectF label="How they answer" value={q.type} onChange={(e) => setQ(i, { type: e.target.value })} options={FIELD_TYPES} />
          {hasOptions(q.type) && <label className="block"><span className="block text-[14px] mb-1.5" style={{ color: "var(--mut)" }}>Choices, one on each line</span><textarea className="input-field rounded-lg px-3.5 py-2.5" rows={3} value={(q.options || []).join("\n")} onChange={(e) => setQ(i, { options: e.target.value.split("\n") })} /></label>}
          <div className="flex items-center gap-x-5 flex-wrap"><label className="flex items-center gap-2 text-[14px]" style={{ minHeight: 44 }}><input type="checkbox" checked={!!q.required} onChange={(e) => setQ(i, { required: e.target.checked })} style={{ width: 20, height: 20 }} /> They must answer</label>
            <label className="flex items-center gap-2 text-[14px]" style={{ minHeight: 44 }}><input type="radio" name="tf-main" checked={!!q.main} onChange={() => set({ fields: f.fields.map((x) => ({ ...x, main: x.id === q.id })) })} style={{ width: 20, height: 20 }} /> This is the testimonial</label>
            <span className="ml-auto flex"><button aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="disabled:opacity-30" style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><ArrowUp size={17} /></button><button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === f.fields.length - 1} className="disabled:opacity-30" style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><ArrowDown size={17} /></button><button aria-label="Remove question" onClick={() => set({ fields: f.fields.filter((_, n) => n !== i) })} disabled={f.fields.length === 1} className="disabled:opacity-30" style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><Trash2 size={17} color="var(--bad)" /></button></span></div>
        </div>)}
        <Btn className="justify-self-start" onClick={() => set({ fields: [...f.fields, { id: "f" + Date.now().toString(36), label: "", type: "paragraph", required: false, options: [] }] })}><Plus size={16} /> Add a question</Btn>
        {[["askRating", "Ask for a star rating"], ["askPhoto", "Ask for their photo"]].map(([k, t]) => <label key={k} className="flex items-center justify-between gap-3 text-[15px]"><span>{t}</span><Switch on={!!f[k]} label={t} onChange={(v) => set({ [k]: v })} /></label>)}</section>
      <section className="card rounded-2xl p-6 grid gap-4"><h2 className="text-[18px]" style={{ fontWeight: 500 }}>What they see after sending</h2>{area("Your thank you message", "thanks")}<Field label="Your name line" value={f.credit} onChange={(e) => set({ credit: e.target.value })} placeholder="Designed by FJ" />
        <Field label="Words on the send button" value={f.submitLabel ?? "Send my testimonial"} onChange={(e) => set({ submitLabel: e.target.value })} />
        <Field label="Words on the button after that" value={f.buttonLabel} onChange={(e) => set({ buttonLabel: e.target.value })} /><Field label="Where the button goes (leave empty for no button)" value={f.buttonUrl} onChange={(e) => set({ buttonUrl: e.target.value })} placeholder="www.mywork.com" />
        <label className="flex items-center justify-between gap-3 text-[15px]"><span>Open that link by itself after the thank you</span><Switch on={!!f.autoGo} label="Open that link by itself after the thank you" onChange={(v) => set({ autoGo: v })} /></label>
        <label className="flex items-center justify-between gap-3 text-[15px]"><span>Also show my FJ Room courses</span><Switch on={!!f.showCourses} label="Also show my FJ Room courses" onChange={(v) => set({ showCourses: v })} /></label></section>
      {error && <div role="alert" className="text-[14px] rounded-lg px-4 py-3" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>{error}</div>}
      <div className="flex gap-3"><button onClick={save} disabled={busy} className="btn-primary rounded-xl px-7 text-[15px]" style={{ minHeight: 48 }}>{busy ? "Saving…" : "Save form"}</button><button onClick={onBack} className="px-4 text-[15px]" style={{ minHeight: 48, color: "var(--mut)" }}>Cancel</button></div>
    </div>
  );
}

export function TestimonialForms({ view, onView, students, cohorts, courses, testimonials, onAdd, onCount }) {
  const [forms, setForms] = useState(null); const [entries, setEntries] = useState([]); const [error, setError] = useState("");
  const [making, setMaking] = useState(null); const [editing, setEditing] = useState(null); const [copied, setCopied] = useState(""); const [ask, setAsk] = useState(null); const [only, setOnly] = useState("all"); const [q, setQ] = useState("");
  async function load() { try { const [f, e] = await Promise.all([fetchTestimonialForms(), fetchWaitlistEntries()]); setForms(f); setEntries(e); setError(""); } catch (x) { console.error("testimonial forms", x); setForms((p) => p || []); setError("Your forms didn't load. Check your connection, then refresh the page."); } }
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);
  const ids = new Set((forms || []).map((f) => f.id)); const replies = useMemo(() => entries.filter((e) => ids.has(e.waitlist_id)).map(readReply), [entries, forms]);
  useEffect(() => { if (forms) onCount?.(replies.length); }, [replies.length, forms]);
  const countOf = (id) => replies.filter((r) => r.formId === id).length; const formOf = (id) => (forms || []).find((f) => f.id === id);
  const save = async (f) => { await saveWaitlist(f); setForms((p) => p.some((x) => x.id === f.id) ? p.map((x) => x.id === f.id ? f : x) : [f, ...p]); };
  async function copy(f) { const l = testimonialLink(f.id); try { await navigator.clipboard.writeText(l); setCopied(f.id); setTimeout(() => setCopied(""), 2200); } catch { window.prompt("Copy this link:", l); } }
  async function remove() { const a = ask; setAsk(null); try { if (a.form) { await deleteWaitlist(a.form.id); setForms((p) => p.filter((x) => x.id !== a.form.id)); } else { await deleteWaitlistEntry(a.reply.id); setEntries((p) => p.filter((x) => x.id !== a.reply.id)); } } catch (x) { console.error(x); setError("It didn't delete. Try again."); } }
  function use(r) {
    const f = formOf(r.formId), s = students.find((x) => String(x.email || "").toLowerCase() === r.email);
    onAdd({ id: "te" + Date.now(), published: false, fromReply: r.id, linkedStudentId: s?.id || null, name: r.name, studentId: s?.studentId || "", cohort: s ? cohortNames(cohorts, s) : "", programme: s ? courses.find((c) => s.enrollments.some((e) => e.courseId === c.id))?.title || "" : f?.who === "website" ? `Website for ${f.name}` : f?.name || "", quote: r.quote, photo: r.photo ? { name: "photo", dataUrl: r.photo } : null, photoZoom: 1, photoPanXPct: 50, photoPanYPct: 50 });
  }
  if (editing) return <EditForm form={editing} onSave={save} onBack={() => setEditing(null)} />;
  if (forms === null) return <div className="text-[15px]" style={{ color: "var(--mut)" }}>Loading your forms…</div>;
  const shown = replies.filter((r) => (only === "all" || r.formId === only) && finds(q, [r.name, r.email]));
  const confirm = (key, words) => ask?.key === key && <div className="rounded-xl px-4 py-3 mt-3 flex items-center justify-between gap-3 flex-wrap text-[14px]" style={{ background: "var(--bad-bg)", color: "var(--bad)" }}><strong>{words}</strong><span className="flex gap-2"><Btn kind="" onClick={remove} style={{ background: "var(--bad-fill)", color: "#fff" }}>Yes, delete</Btn><Btn kind="" onClick={() => setAsk(null)}>Keep it</Btn></span></div>;
  return (
    <>
      {error && <div role="alert" className="rounded-xl px-4 py-3 mb-4 text-[14px]" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>{error}</div>}
      {making && <NewForm from={making.from} forms={forms} onClose={() => setMaking(null)} onMake={async (f) => { await save(f); onView("forms"); }} />}
      {view === "forms" && <>
        <div className="flex items-center justify-between gap-3 flex-wrap mb-5"><p className="text-[15px]" style={{ color: "var(--mut)", maxWidth: "52ch" }}>Make a form, then send its link. What people write comes to Replies, and only you can see it.</p><button onClick={() => setMaking({})} className="btn-primary rounded-full px-6 text-[15px] flex items-center gap-2" style={{ minHeight: 48 }}><Plus size={17} /> New form</button></div>
        {forms.length === 0 && <div className="card rounded-2xl p-8 text-[15px]" style={{ color: "var(--mut)" }}>No forms yet. Press New form, type the client's name, and the link is ready to send.</div>}
        <div className="grid gap-3">{forms.map((f) => <article key={f.id} className="card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-[17px]" style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{f.name || f.title}</h2><div className="text-[14px]" style={{ color: "var(--mut)" }}>{FORM_KINDS[f.who]?.label || "Form"}</div></div>
            <div className="flex items-center gap-1 text-[14px]" style={{ color: f.active ? "var(--good)" : "var(--mut)" }}>{f.active ? "Open" : "Closed"}<Switch on={!!f.active} label={`${f.name}: accepting replies`} onChange={(v) => save({ ...f, active: v }).catch(() => setError("That didn't save. Try again."))} /></div></div>
          <div className="rounded-lg px-3 py-2.5 mt-2 text-[14px]" style={{ background: "var(--panel)", overflowWrap: "anywhere" }}>{testimonialLink(f.id)}</div>
          <div className="flex gap-2 flex-wrap mt-3"><Btn kind="main" onClick={() => copy(f)}><Copy size={16} /> {copied === f.id ? "Link copied" : "Copy link"}</Btn><a href={`https://wa.me/?text=${encodeURIComponent(shareText(f))}`} target="_blank" rel="noreferrer" className="rounded-lg px-4 text-[14px] inline-flex items-center" style={{ minHeight: 44, fontWeight: 600, background: "var(--good-bg)", color: "var(--good)", textDecoration: "none" }}>Send on WhatsApp</a>
            <a href={testimonialLink(f.id)} target="_blank" rel="noreferrer" className="btn-soft rounded-lg px-4 text-[14px] inline-flex items-center gap-2" style={{ minHeight: 44, fontWeight: 600, textDecoration: "none" }}><ExternalLink size={16} /> See it</a><Btn onClick={() => { setEditing(f); window.scrollTo(0, 0); }}><Pencil size={15} /> Edit</Btn><Btn onClick={() => setMaking({ from: f })}>Copy for someone else</Btn>
            <button aria-label={`Delete the form for ${f.name}`} onClick={() => setAsk({ key: f.id, form: f })} style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><Trash2 size={17} color="var(--bad)" /></button></div>
          {confirm(f.id, countOf(f.id) ? `Delete this form and its ${countOf(f.id)} ${countOf(f.id) === 1 ? "reply" : "replies"}? Closing it keeps them.` : "Delete this form? Its link will stop working.")}
          <button onClick={() => { setOnly(f.id); onView("replies"); }} className="accent-text text-[15px] mt-2" style={{ minHeight: 44, textDecoration: "underline", textUnderlineOffset: 4 }}>{countOf(f.id) === 0 ? "No replies yet" : `Read ${countOf(f.id)} ${countOf(f.id) === 1 ? "reply" : "replies"}`}</button>
        </article>)}</div>
      </>}
      {view === "replies" && <>
        {replies.length > 0 && <div className="flex items-end gap-3 flex-wrap mb-4"><SearchBox value={q} onChange={setQ} style={{ maxWidth: 360 }} />{forms.length > 1 && <div style={{ width: 260, maxWidth: "100%" }}><SelectF label="From which form" value={only} onChange={(e) => setOnly(e.target.value)} options={[{ value: "all", label: "All forms" }, ...forms.map((f) => ({ value: f.id, label: f.name || f.title }))]} /></div>}
          <DownloadButton title="Download testimonials" file="testimonials" scopes={[{ label: "Shown now", rows: shown }]} columns={[{ key: "name", label: "Name", get: (r) => r.name }, { key: "email", label: "Email", get: (r) => r.email }, { key: "form", label: "Form", get: (r) => formOf(r.formId)?.name || "" }, { key: "rating", label: "Stars", get: (r) => r.rating || "" }, { key: "quote", label: "Testimonial", get: (r) => r.quote }, { key: "others", label: "Other answers", get: (r) => r.others.map((o) => `${o.q}: ${o.a}`).join("\n") }, { key: "allow", label: "May share", get: (r) => r.allow ? "Yes" : "No" }, { key: "date", label: "Date", get: (r) => String(r.at).slice(0, 10) }]} presets={[{ label: "Name and testimonial", keys: ["name", "quote"] }, { label: "Everything", keys: ["name", "email", "form", "rating", "quote", "others", "allow", "date"] }]} /></div>}
        {q.trim() && <Found q={q} n={shown.length} what={["reply", "replies"]} />}
        {replies.length === 0 && <div className="card rounded-2xl p-8 text-[15px]" style={{ color: "var(--mut)" }}>Nothing yet. When someone fills in one of your forms, it shows here and you get an email.</div>}
        {replies.length > 0 && shown.length === 0 && !q.trim() && <div className="card rounded-2xl p-8 text-[15px]" style={{ color: "var(--mut)" }}>No replies from this form yet.</div>}
        <div className="grid gap-3">{shown.map((r) => { const mine = testimonials.find((t) => t.fromReply === r.id); return <article key={r.id} className="card rounded-2xl p-5">
          <div className="flex items-start gap-4">{r.photo ? <a href={r.photo} target="_blank" rel="noreferrer" aria-label={`Open ${r.name}'s photo`} className="shrink-0"><img src={r.photo} alt="" loading="lazy" style={{ width: 64, height: 64, borderRadius: 16, objectFit: "cover" }} /></a> : <span aria-hidden="true" className="shrink-0 text-[22px]" style={{ width: 64, height: 64, borderRadius: 16, background: "var(--tint)", display: "grid", placeItems: "center", fontWeight: 500 }}>{r.name[0]}</span>}
            <div className="min-w-0"><div className="text-[16px]" style={{ fontWeight: 600 }}>{r.name}</div><div className="text-[14px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{r.email}</div><div className="text-[14px]" style={{ color: "var(--mut)" }}>{formOf(r.formId)?.name}, {formatDateTime(r.at)}</div>{r.rating > 0 && <div className="flex mt-1" role="img" aria-label={`${r.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={17} fill={n <= r.rating ? "var(--accent)" : "var(--line)"} strokeWidth={0} />)}</div>}</div></div>
          <p className="text-[16px] mt-4" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.6 }}>{r.quote}</p>
          {r.others.length > 0 && <dl className="mt-4 grid gap-3">{r.others.map((o, i) => <div key={i}><dt className="text-[14px]" style={{ color: "var(--mut)" }}>{o.q}</dt><dd className="text-[15px]" style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{o.a}</dd></div>)}</dl>}
          {!r.allow && <div className="rounded-lg px-4 py-3 mt-4 text-[14px]" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>They asked you <strong>not</strong> to share this publicly.</div>}
          <div className="flex items-center gap-2 flex-wrap mt-4">{mine ? <span className="text-[14px] rounded-full px-4 py-2" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>{mine.published !== false ? "Showing on your website" : "Saved, not showing yet"}</span> : r.allow && <Btn kind="main" onClick={() => use(r)}>Add to my testimonials</Btn>}<a href={`mailto:${r.email}`} className="btn-soft rounded-lg px-4 text-[14px] inline-flex items-center" style={{ minHeight: 44, fontWeight: 600, textDecoration: "none" }}>Email them</a><button aria-label={`Delete ${r.name}'s reply`} onClick={() => setAsk({ key: r.id, reply: r })} style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><Trash2 size={17} color="var(--bad)" /></button></div>
          {mine && mine.published === false && <p className="text-[14px] mt-2" style={{ color: "var(--mut)" }}>Open "My website" above and switch it to Live when you want people to see it.</p>}
          {confirm(r.id, `Delete what ${r.name} wrote?${mine ? " The one in your testimonials stays." : ""}`)}
        </article>; })}</div>
      </>}
    </>
  );
}

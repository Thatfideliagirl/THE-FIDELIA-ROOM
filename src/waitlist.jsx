import { sent } from "./lib/words.js";
import React, { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, ArrowLeft, ArrowUp, ArrowDown, Copy, Eye, Download, CheckCircle2, X } from "lucide-react";
import { SectionHeader, Field, LogoMark, RichTextEditor, RichText } from "./components.jsx";
import { formatDateTime } from "./lib/data.js";
import { GOLD, GOLD_ON_DARK, HERO, BACKDROP, CARD_SHADOW } from "./lib/theme.js";
import { fetchWaitlists, saveWaitlist, deleteWaitlist, fetchWaitlistEntries, deleteWaitlistEntry, submitWaitlist, waitlistLink, FIELD_TYPES, hasOptions } from "./lib/waitlist.js";

const isEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((e || "").trim());
const newField = () => ({ id: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), label: "", type: "short", required: false, options: [] });
const blankWaitlist = () => ({ id: "wl" + Date.now().toString(36), title: "", description: "", courseIds: [], fields: [], active: true, showOnLanding: false, thanks: "You're on the list! We'll be in touch as soon as there's news.", isNew: true });
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// -------------------------------------------------------------------------
// The form a visitor fills in (also used for the admin's preview).
// -------------------------------------------------------------------------
export function WaitlistPage({ waitlist, courses, onBack, preview = false }) {
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [courseId, setCourseId] = useState(waitlist?.courseIds?.length === 1 ? waitlist.courseIds[0] : "");
  const [vals, setVals] = useState({});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // { already }
  const courseList = (waitlist?.courseIds || []).map((id) => courses.find((c) => c.id === id)).filter(Boolean);
  const set = (id, v) => setVals((p) => ({ ...p, [id]: v }));

  const frame = (children) => (
    <div className="min-h-screen px-4 py-8 md:py-12" style={{ background: BACKDROP }}>
      <div className="mx-auto" style={{ maxWidth: 600 }}>
        <div className="flex justify-center mb-6"><LogoMark height={52} /></div>
        {children}
        {onBack && <div className="text-center mt-6"><button onClick={onBack} className="f-label text-[12px]" style={{ color: "var(--mut2)" }}>{preview ? "Back to editing" : "Go to FJ Room"}</button></div>}
      </div>
    </div>
  );

  if (!waitlist) return frame(<div className="card rounded-3xl p-8 text-center" style={CARD_SHADOW}><h1 className="f-display text-[24px] mb-2" style={{ fontWeight: 600 }}>This waitlist isn't open right now.</h1><p className="text-[14.5px]" style={{ color: "var(--mut)" }}>It may have closed, or the link may be old. Have a look around FJ Room in the meantime.</p></div>);

  if (done) return frame(
    <div className="card rounded-3xl overflow-hidden text-center" style={CARD_SHADOW}>
      <div style={{ background: HERO, padding: "30px 24px" }}><div className="mx-auto flex items-center justify-center rounded-full" style={{ width: 62, height: 62, background: "rgba(255,255,255,.18)", border: "1.5px solid rgba(255,255,255,.45)" }}><CheckCircle2 size={30} color="#fff" /></div></div>
      <div className="p-7">
        <h1 className="f-display text-[26px] mb-3" style={{ fontWeight: 600 }}>{done.already ? "You're already on the list." : `Thank you, ${name.trim().split(" ")[0]}!`}</h1>
        <p className="text-[15px] leading-relaxed" style={{ color: "var(--mut)", whiteSpace: "pre-wrap" }}>{done.already ? "We already have your details, so there's nothing more to do. We'll be in touch." : (waitlist.thanks || "You're on the list! We'll be in touch.")}</p>
      </div>
    </div>
  );

  async function submit() {
    setError("");
    if (!name.trim()) { setError("Please enter your name."); return; }
    if (!isEmail(email)) { setError("Please enter a valid email address."); return; }
    if (courseList.length > 1 && !courseId) { setError("Please choose a course."); return; }
    for (const f of waitlist.fields || []) {
      const v = vals[f.id];
      const empty = Array.isArray(v) ? v.length === 0 : !String(v || "").trim();
      if (f.required && empty) { setError(`Please answer: ${f.label || "a required question"}.`); return; }
    }
    if (preview) { setError("This is only a preview — nothing was sent."); return; }
    setBusy(true);
    const items = (waitlist.fields || []).map((f) => ({ q: f.label, a: Array.isArray(vals[f.id]) ? vals[f.id].join(", ") : String(vals[f.id] || "").trim() })).filter((x) => x.a);
    const out = await submitWaitlist({ waitlistId: waitlist.id, name: name.trim(), email: email.trim(), answers: { course: courseId || null, courseTitle: courses.find((c) => c.id === courseId)?.title || null, items } });
    setBusy(false);
    if (!out.ok) { setError(out.message); return; }
    setDone({ already: out.already });
  }

  return frame(
    <>
      <div className="card rounded-3xl overflow-hidden mb-4" style={CARD_SHADOW}>
        <div style={{ background: HERO, padding: "28px 26px 26px", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", right: -40, top: -50, width: 170, height: 170, borderRadius: "50%", background: "rgba(255,255,255,.08)" }} />
          <div style={{ position: "absolute", left: -30, bottom: -60, width: 130, height: 130, borderRadius: "50%", background: "rgba(255,255,255,.06)" }} />
          <div className="f-label text-[11.5px] mb-2" style={{ color: GOLD_ON_DARK, position: "relative" }}>Waitlist{courseList.length === 1 ? ` · ${sent(courseList[0].title)}` : ""}</div>
          <h1 className="f-display text-[29px]" style={{ fontWeight: 600, color: "#fff", lineHeight: 1.15, position: "relative" }}>{waitlist.title || "Join the waitlist"}</h1>
        </div>
        <div className="p-6">
          {waitlist.description && <RichText html={waitlist.description} className="rich-content text-[15px]" style={{ color: "var(--ink2)" }} />}
          <div className="text-[12.5px] mt-3" style={{ color: "var(--mut2)" }}><span style={{ color: "var(--bad)" }}>*</span> Required</div>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="card rounded-2xl p-5" style={{ ...CARD_SHADOW, borderLeft: `4px solid ${GOLD}` }}><Field label={<>Full name <span style={{ color: "var(--bad)" }}>*</span></>} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" style={{ width: "100%", fontSize: 16 }} /></div>
        <div className="card rounded-2xl p-5" style={{ ...CARD_SHADOW, borderLeft: `4px solid ${GOLD}` }}><Field label={<>Email address <span style={{ color: "var(--bad)" }}>*</span></>} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" style={{ width: "100%", fontSize: 16 }} /></div>
        {courseList.length > 1 && (
          <div className="card rounded-2xl p-5" style={CARD_SHADOW}>
            <div className="f-label text-[12px] mb-2" style={{ color: "var(--mut)" }}>Which course are you interested in? <span style={{ color: "var(--bad)" }}>*</span></div>
            <div className="flex flex-col gap-2">{courseList.map((c) => <label key={c.id} className="flex items-center gap-2.5 text-[15px] cursor-pointer"><input type="radio" name="wl-course" checked={courseId === c.id} onChange={() => setCourseId(c.id)} /> {c.title}</label>)}</div>
          </div>
        )}
        {(waitlist.fields || []).map((f) => (
          <div key={f.id} className="card rounded-2xl p-5" style={CARD_SHADOW}>
            <div className="f-label text-[12px] mb-2" style={{ color: "var(--mut)" }}>{f.label || "Question"} {f.required && <span style={{ color: "var(--bad)" }}>*</span>}</div>
            {f.type === "paragraph" ? <textarea className="input-field rounded-lg px-3.5 py-2.5 w-full" style={{ fontSize: 16 }} rows={4} value={vals[f.id] || ""} onChange={(e) => set(f.id, e.target.value)} />
              : f.type === "dropdown" ? <select className="input-field rounded-lg px-3.5 py-2.5 w-full" style={{ fontSize: 16 }} value={vals[f.id] || ""} onChange={(e) => set(f.id, e.target.value)}><option value="">Choose…</option>{(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}</select>
              : f.type === "choice" ? <div className="flex flex-col gap-2">{(f.options || []).map((o) => <label key={o} className="flex items-center gap-2.5 text-[15px] cursor-pointer"><input type="radio" name={f.id} checked={vals[f.id] === o} onChange={() => set(f.id, o)} /> {o}</label>)}</div>
              : f.type === "checkboxes" ? <div className="flex flex-col gap-2">{(f.options || []).map((o) => { const cur = vals[f.id] || []; return <label key={o} className="flex items-center gap-2.5 text-[15px] cursor-pointer"><input type="checkbox" checked={cur.includes(o)} onChange={() => set(f.id, cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o])} /> {o}</label>; })}</div>
              : <input className="input-field rounded-lg px-3.5 py-2.5 w-full" style={{ fontSize: 16 }} type={f.type === "phone" ? "tel" : "text"} value={vals[f.id] || ""} onChange={(e) => set(f.id, e.target.value)} />}
          </div>
        ))}
      </div>
      {error && <div className="rounded-lg px-4 py-3 mt-3 text-[13.5px]" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>{error}</div>}
      <button onClick={submit} disabled={busy} className="btn-primary rounded-full px-8 py-4 text-[16px] w-full mt-4" style={{ fontWeight: 600, boxShadow: "0 12px 24px -10px color-mix(in srgb, var(--accent) 70%, transparent)" }}>{busy ? "Sending…" : "Join the waitlist"}</button>
    </>
  );
}

// -------------------------------------------------------------------------
// Home page strip: any waitlist she has switched on AND chosen to show.
// -------------------------------------------------------------------------
export function WaitlistBanner({ waitlists, courses, onJoin }) {
  const list = (waitlists || []).filter((w) => w.active && w.showOnLanding);
  if (list.length === 0) return null;
  return (
    <section className="max-w-[1500px] mx-auto px-8 md:px-16 pt-14">
      <div className="flex flex-col gap-3">
        {list.map((w) => {
          const names = (w.courseIds || []).map((id) => courses.find((c) => c.id === id)?.title).filter(Boolean);
          return (
            <div key={w.id} className="rounded-3xl px-7 py-6 flex items-center justify-between gap-4 flex-wrap" style={{ background: HERO, boxShadow: "0 24px 48px -28px color-mix(in srgb, var(--accent) 70%, #000)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", right: -30, top: -50, width: 160, height: 160, borderRadius: "50%", background: "rgba(255,255,255,.07)" }} />
              <div className="min-w-0" style={{ flex: "1 1 280px", position: "relative" }}>
                <div className="f-label text-[11px] mb-1.5" style={{ color: GOLD_ON_DARK }}>Waitlist open{names.length ? ` · ${names.join(" · ")}` : ""}</div>
                <div className="f-display text-[23px]" style={{ fontWeight: 600, color: "#fff", lineHeight: 1.2 }}>{w.title}</div>
              </div>
              <button onClick={() => onJoin(w.id)} className="rounded-full px-7 py-3 text-[15px] shrink-0" style={{ fontWeight: 600, background: "var(--card)", color: "var(--accent)", position: "relative", boxShadow: "0 10px 20px -10px rgba(0,0,0,.4)" }}>Join the waitlist</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// -------------------------------------------------------------------------
// Admin: build waitlists, copy their links, read who signed up.
// -------------------------------------------------------------------------
export function WaitlistTab({ courses }) {
  const [lists, setLists] = useState(null); const [entries, setEntries] = useState([]);
  const [error, setError] = useState("");
  const [view, setView] = useState("list"); // list | edit | preview | entries
  const [form, setForm] = useState(null); const [formError, setFormError] = useState(""); const [saving, setSaving] = useState(false);
  const [entriesFor, setEntriesFor] = useState(null); const [q, setQ] = useState("");
  const [copied, setCopied] = useState(null); const [confirmDelete, setConfirmDelete] = useState(null);

  async function load() {
    try {
      const [l, e] = await Promise.all([fetchWaitlists(), fetchWaitlistEntries()]);
      setLists(l); setEntries(e); setError("");
    } catch (err) { console.error("waitlist load failed", err); setError("Waitlists aren't set up yet. Run the setup file I sent you in Supabase, then reload this page."); }
  }
  useEffect(() => { load(); }, []);
  const courseTitle = (id) => courses.find((c) => c.id === id)?.title || id;
  const countFor = (id) => entries.filter((e) => e.waitlist_id === id).length;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setField = (i, patch) => set({ fields: form.fields.map((f, idx) => idx === i ? { ...f, ...patch } : f) });
  const moveField = (i, d) => { const a = [...form.fields]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ fields: a }); };

  async function save() {
    setFormError("");
    if (!form.title.trim()) { setFormError("Give the waitlist a title."); return; }
    for (const f of form.fields) {
      if (!f.label.trim()) { setFormError("Every question needs some text."); return; }
      if (hasOptions(f.type) && f.options.filter((o) => o.trim()).length < 2) { setFormError(`"${f.label}" needs at least two choices (one per line).`); return; }
    }
    setSaving(true);
    try {
      const { isNew, ...rest } = form;
      await saveWaitlist({ ...rest, title: form.title.trim(), fields: form.fields.map((f) => ({ ...f, options: hasOptions(f.type) ? f.options.map((o) => o.trim()).filter(Boolean) : [] })) });
      await load(); setView("list"); setForm(null);
    } catch (e) { console.error("saveWaitlist failed", e); setFormError("Couldn't save that. Check your connection and try again."); }
    finally { setSaving(false); }
  }
  async function toggle(w, key) {
    const next = { ...w, [key]: !w[key] };
    setLists((p) => p.map((x) => x.id === w.id ? next : x));
    try { await saveWaitlist(next); } catch (e) { console.error(e); load(); }
  }
  async function remove(id) {
    try { await deleteWaitlist(id); setLists((p) => p.filter((w) => w.id !== id)); } catch (e) { console.error(e); setError("Couldn't delete that waitlist."); }
    setConfirmDelete(null);
  }
  function copy(w) {
    navigator.clipboard?.writeText(waitlistLink(w.id)).catch(() => {});
    setCopied(w.id); setTimeout(() => setCopied((c) => c === w.id ? null : c), 2000);
  }
  async function removeEntry(id) {
    try { await deleteWaitlistEntry(id); setEntries((p) => p.filter((e) => e.id !== id)); } catch (e) { console.error(e); }
  }
  function exportCsv(w) {
    const rows = entries.filter((e) => e.waitlist_id === w.id);
    const qs = [...new Set(rows.flatMap((e) => (e.answers?.items || []).map((i) => i.q)))];
    const csv = [["Name", "Email", "Course", "Joined", ...qs], ...rows.map((e) => [e.name, e.email, e.answers?.courseTitle || "", e.created_at, ...qs.map((qq) => (e.answers?.items || []).find((i) => i.q === qq)?.a || "")])].map((r) => r.map(csvCell).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `waitlist-${w.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }

  // ---- preview of the public form
  if (view === "preview" && form) return <WaitlistPage waitlist={form} courses={courses} preview onBack={() => setView("edit")} />;

  // ---- who signed up
  if (view === "entries" && entriesFor) {
    const w = lists.find((x) => x.id === entriesFor);
    const needle = q.trim().toLowerCase();
    const rows = entries.filter((e) => e.waitlist_id === entriesFor).filter((e) => !needle || e.name?.toLowerCase().includes(needle) || e.email.includes(needle));
    return (
      <>
        <button onClick={() => { setView("list"); setQ(""); }} className="flex items-center gap-1.5 text-[13px] mb-4" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to waitlists</button>
        <SectionHeader eyebrow="Waitlist sign-ups" title={w?.title || "Waitlist"} action={rows.length > 0 && <button onClick={() => exportCsv(w)} className="btn-soft rounded-full px-5 py-2.5 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Download size={14} /> Download as spreadsheet</button>} />
        <div className="flex items-center gap-3 flex-wrap mb-5"><div className="card rounded-xl px-5 py-3"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>People</div><div className="f-display text-[24px]" style={{ fontWeight: 600 }}>{countFor(entriesFor)}</div></div><input className="input-field rounded-full px-4 py-2 text-[13px] ml-auto" style={{ width: 240, maxWidth: "100%" }} placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {rows.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>{needle ? "No matches." : "Nobody has joined yet. Share the link and they'll appear here."}</div>}
        <div className="flex flex-col gap-3">{rows.map((e) => (
          <div key={e.id} className="card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0"><div className="text-[16px]" style={{ fontWeight: 600 }}>{e.name}</div><div className="text-[13px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{e.email}</div></div>
              <div className="flex items-center gap-3"><span className="text-[12px]" style={{ color: "var(--mut2)" }}>{formatDateTime(e.created_at)}</span><button onClick={() => removeEntry(e.id)} aria-label="Remove"><Trash2 size={14} color="var(--bad)" /></button></div>
            </div>
            {e.answers?.courseTitle && <div className="mt-2"><span className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">{sent(e.answers.courseTitle)}</span></div>}
            {(e.answers?.items || []).length > 0 && <div className="mt-3 flex flex-col gap-1.5">{e.answers.items.map((i, k) => <div key={k} className="text-[13.5px]"><span style={{ color: "var(--mut)" }}>{i.q}:</span> <strong style={{ overflowWrap: "anywhere" }}>{i.a}</strong></div>)}</div>}
          </div>
        ))}</div>
      </>
    );
  }

  // ---- build / edit
  if (view === "edit" && form) {
    return (
      <>
        <button onClick={() => { setView("list"); setForm(null); }} className="flex items-center gap-1.5 text-[13px] mb-4" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to waitlists</button>
        <SectionHeader eyebrow="Waitlists" title={form.isNew ? "New waitlist" : "Edit waitlist"} />
        <div className="max-w-[680px] flex flex-col gap-4">
          <div className="card rounded-2xl overflow-hidden"><div style={{ height: 8, background: "var(--fill)" }} /><div className="p-6 flex flex-col gap-4">
            <Field label="Title" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Virtual Assistant — January cohort waitlist" style={{ fontSize: 18, fontWeight: 600, width: "100%" }} />
            <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Description (what people should know)</div><RichTextEditor value={form.description} onChange={(v) => set({ description: v })} minRows={4} fonts /></div>
            <div>
              <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Which course is this waitlist for?</div>
              <div className="flex flex-wrap gap-2">{courses.map((c) => { const on = form.courseIds.includes(c.id); return <button key={c.id} onClick={() => set({ courseIds: on ? form.courseIds.filter((x) => x !== c.id) : [...form.courseIds, c.id] })} className="f-label text-[11px] px-3.5 py-1.5 rounded-full" style={{ background: on ? "var(--fill)" : "var(--tint)", color: on ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{on ? "✓ " : ""}{c.title}</button>; })}</div>
              <div className="text-[12px] mt-1.5" style={{ color: "var(--mut2)" }}>{form.courseIds.length === 0 ? "None highlighted = a general waitlist." : form.courseIds.length === 1 ? "People will see this course named at the top." : "People will pick which of these courses they want."}</div>
            </div>
          </div></div>
          <div className="card rounded-2xl p-5"><div className="f-label text-[11px] mb-1" style={{ color: "var(--mut)" }}>Always asked</div><div className="text-[13.5px]" style={{ color: "var(--ink2)" }}>Full name · Email address{form.courseIds.length > 1 ? " · Which course" : ""}</div></div>
          {form.fields.map((f, i) => (
            <div key={f.id} className="card rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between"><div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Question {i + 1}</div><div className="flex items-center gap-3"><button onClick={() => moveField(i, -1)} aria-label="Move up" disabled={i === 0}><ArrowUp size={15} color={i === 0 ? "var(--line2)" : "var(--mut)"} /></button><button onClick={() => moveField(i, 1)} aria-label="Move down" disabled={i === form.fields.length - 1}><ArrowDown size={15} color={i === form.fields.length - 1 ? "var(--line2)" : "var(--mut)"} /></button><button onClick={() => set({ fields: form.fields.filter((_, k) => k !== i) })} aria-label="Delete question"><Trash2 size={15} color="var(--bad)" /></button></div></div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-3">
                <Field label="" value={f.label} onChange={(e) => setField(i, { label: e.target.value })} placeholder="Question" style={{ width: "100%" }} />
                <select className="input-field rounded-lg px-3.5 py-2.5" value={f.type} onChange={(e) => setField(i, { type: e.target.value })}>{FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
              </div>
              {hasOptions(f.type) && <div><div className="f-label text-[11px] mb-1" style={{ color: "var(--mut)" }}>Choices — one per line</div><textarea className="input-field rounded-lg px-3.5 py-2.5 w-full" rows={4} value={f.options.join("\n")} onChange={(e) => setField(i, { options: e.target.value.split("\n") })} placeholder={"Option 1\nOption 2"} /></div>}
              <label className="flex items-center gap-2 text-[13.5px] cursor-pointer" style={{ fontWeight: 600 }}><input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} /> Required</label>
            </div>
          ))}
          <button onClick={() => set({ fields: [...form.fields, newField()] })} className="card rounded-2xl p-4 text-[14px] flex items-center justify-center gap-1.5" style={{ color: "var(--accent)", fontWeight: 600 }}><Plus size={16} /> Add a question</button>
          <div className="card rounded-2xl p-6 flex flex-col gap-4">
            <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Message shown after they join</div><textarea className="input-field rounded-lg px-3.5 py-2.5 w-full" rows={3} value={form.thanks} onChange={(e) => set({ thanks: e.target.value })} /></div>
            <label className="flex items-start gap-2.5 text-[14px] cursor-pointer" style={{ fontWeight: 600 }}><input type="checkbox" className="mt-1" checked={form.active} onChange={(e) => set({ active: e.target.checked })} /><span>Open — people can fill it in<span className="block text-[12px]" style={{ color: "var(--mut2)", fontWeight: 400 }}>Switch this off to close the waitlist. Its link will say it isn't open.</span></span></label>
            <label className="flex items-start gap-2.5 text-[14px] cursor-pointer" style={{ fontWeight: 600 }}><input type="checkbox" className="mt-1" checked={form.showOnLanding} onChange={(e) => set({ showOnLanding: e.target.checked })} /><span>Show it on the home page<span className="block text-[12px]" style={{ color: "var(--mut2)", fontWeight: 400 }}>A banner near the top of fjroom.com. It only appears while the waitlist is open.</span></span></label>
          </div>
          {formError && <div className="text-[13.5px]" style={{ color: "var(--bad)", fontWeight: 600 }}>{formError}</div>}
          <div className="flex items-center gap-3 flex-wrap">
            <button onClick={save} disabled={saving} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">{saving ? "Saving…" : "Save waitlist"}</button>
            <button onClick={() => setView("preview")} className="btn-soft rounded-lg px-5 py-2.5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Eye size={15} /> Preview</button>
            <button onClick={() => { setView("list"); setForm(null); }} className="text-[13px]" style={{ color: "var(--mut)" }}>Cancel</button>
          </div>
        </div>
      </>
    );
  }

  // ---- list
  return (
    <>
      <SectionHeader eyebrow="People who want in" title="Waitlists" action={!error && <button onClick={() => { setFormError(""); setForm(blankWaitlist()); setView("edit"); }} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> New waitlist</button>} />
      {error && <div className="card rounded-2xl p-6 text-[14px]" style={{ color: "var(--bad)" }}>{error}</div>}
      {!error && lists == null && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div>}
      {lists && lists.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>No waitlists yet. Press <strong>New waitlist</strong> to make your first form. You'll get a link you can share anywhere.</div>}
      <div className="flex flex-col gap-3">{(lists || []).map((w) => (
        <div key={w.id} className="card rounded-2xl p-5" style={{ opacity: w.active ? 1 : 0.75 }}>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0" style={{ flex: "1 1 260px" }}>
              <div className="flex items-center gap-2 flex-wrap"><span className="f-display text-[19px]" style={{ fontWeight: 600 }}>{w.title}</span><span className="f-code text-[10px] px-2 py-0.5 rounded-full" style={{ background: w.active ? "var(--good-bg)" : "var(--tint)", color: w.active ? "var(--good)" : "var(--mut)", fontWeight: 600 }}>{w.active ? "Open" : "Closed"}</span>{w.active && w.showOnLanding && <span className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">On home page</span>}</div>
              <div className="flex flex-wrap gap-1.5 mt-2">{(w.courseIds || []).length === 0 ? <span className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">General</span> : w.courseIds.map((id) => <span key={id} className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">{courseTitle(id)}</span>)}</div>
              <button onClick={() => { setEntriesFor(w.id); setView("entries"); }} className="text-[13.5px] mt-2" style={{ color: "var(--accent)", fontWeight: 600 }}>{countFor(w.id)} {countFor(w.id) === 1 ? "person has" : "people have"} joined →</button>
              <div className="text-[12px] mt-2" style={{ color: "var(--mut2)", overflowWrap: "anywhere" }}>{waitlistLink(w.id)}</div>
            </div>
            <div className="flex items-center gap-3 flex-wrap shrink-0">
              <button onClick={() => copy(w)} className="btn-soft rounded-full px-4 py-2 text-[12.5px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Copy size={13} /> {copied === w.id ? "Link copied ✓" : "Copy link"}</button>
              <button onClick={() => toggle(w, "active")} aria-label={w.active ? "Close waitlist" : "Open waitlist"} className="rounded-full" style={{ width: 40, height: 23, background: w.active ? "var(--good-fill)" : "var(--line)", position: "relative", transition: "background .15s" }}><span style={{ position: "absolute", top: 2, left: w.active ? 19 : 2, width: 19, height: 19, borderRadius: "50%", background: "var(--card)", transition: "left .15s" }} /></button>
              <button onClick={() => { setFormError(""); setForm({ ...w, fields: (w.fields || []).map((f) => ({ ...f, options: f.options || [] })), isNew: false }); setView("edit"); }} aria-label="Edit"><Pencil size={15} color="var(--mut)" /></button>
              {confirmDelete === w.id ? <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete + sign-ups?</span><button onClick={() => remove(w.id)} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes</button><button onClick={() => setConfirmDelete(null)} style={{ color: "var(--mut2)" }}>NO</button></div> : <button onClick={() => setConfirmDelete(w.id)} aria-label="Delete"><Trash2 size={15} color="var(--bad)" /></button>}
            </div>
          </div>
        </div>
      ))}</div>
    </>
  );
}

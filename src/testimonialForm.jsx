import React, { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { LOGO_SRC } from "./assets/brandImages.js";
import { fetchTestimonialForm, safeUrl } from "./lib/testimonialForms.js";
import { submitWaitlist } from "./lib/waitlist.js";
import { compressImage } from "./lib/imageCompress.js";
import { uploadFile } from "./lib/storage.js";
import { sendTestimonialReceivedEmail } from "./lib/email.js";
import "./testimonialForm.css";

const isEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v);
const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.200l2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.400l-6.100 3.400 1.400-6.800L2.200 9.300l6.900-.8z" /></svg>;
const draftKey = (id) => `fj-tform-${id}`;
const readDraft = (id) => { try { return JSON.parse(localStorage.getItem(draftKey(id)) || "{}"); } catch { return {}; } };

export default function TestimonialFormPage({ formId, courses = [], preview = null }) {
  const [form, setForm] = useState(preview); const [state, setState] = useState(preview ? "ready" : "loading"); // loading | ready | closed | offline | sent
  const load = () => { setState("loading"); setTimeout(() => setState((x) => x === "loading" ? "offline" : x), 7000); fetchTestimonialForm(formId).then((f) => { setForm(f); setState(f ? "ready" : "closed"); if (f) document.title = f.title; }).catch((e) => { console.error("testimonial form", e); setState((x) => x === "ready" ? x : "offline"); }); };
  useEffect(() => { if (!preview) load(); }, [formId]);
  const [v, setV] = useState(() => ({ name: "", email: "", rating: 0, allow: true, a: {}, ...readDraft(formId) }));
  const [photo, setPhoto] = useState(null); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(""); const [problem, setProblem] = useState(""); const [already, setAlready] = useState(false); const [noPhoto, setNoPhoto] = useState(false);
  const top = useRef(null);
  // What they type stays on their phone until it is sent, in case the page closes.
  useEffect(() => { if (state !== "ready" || preview) return; try { localStorage.setItem(draftKey(formId), JSON.stringify(v)); } catch { /* private window */ } }, [v, state]);
  const set = (k, x) => { setV((p) => ({ ...p, [k]: x })); setErrs((e) => ({ ...e, [k]: "" })); };
  const setA = (id, x) => { setV((p) => ({ ...p, a: { ...p.a, [id]: x } })); setErrs((e) => ({ ...e, [id]: "" })); };
  function pickPhoto(e) { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (!f.type.startsWith("image/")) { setErrs((x) => ({ ...x, photo: "Please choose a picture." })); return; } setErrs((x) => ({ ...x, photo: "" })); setPhoto((old) => { if (old) URL.revokeObjectURL(old.url); return { file: f, url: URL.createObjectURL(f) }; }); }
  async function submit(e) {
    e.preventDefault(); if (busy) return; setProblem("");
    const bad = {}; if (!v.name.trim()) bad.name = "Please type your name."; if (!isEmail(v.email.trim())) bad.email = "Please type your email address, like ada@gmail.com.";
    for (const q of form.fields) { const x = v.a[q.id]; if (q.required && !(Array.isArray(x) ? x.length : String(x || "").trim())) bad[q.id] = "Please answer this one."; }
    setErrs(bad); const first = Object.keys(bad)[0];
    if (first) { document.getElementById(`tf-${first}`)?.focus(); return; }
    if (preview) { setState("sent"); return; }
    let url = "";
    if (photo) { setBusy("Adding your photo…"); try { url = await uploadFile(await compressImage(photo.file, { maxDim: 1000, quality: 0.86 })); } catch (x) { console.error("testimonial photo", x); setNoPhoto(true); } }
    setBusy("Sending…");
    const items = form.fields.map((q) => ({ q: q.label, a: Array.isArray(v.a[q.id]) ? v.a[q.id].join(", ") : String(v.a[q.id] || "").trim().slice(0, 5000), ...(q.main ? { main: true } : {}) })).filter((x) => x.a);
    const out = await submitWaitlist({ waitlistId: form.id, name: v.name.trim(), email: v.email.trim(), answers: { kind: "testimonial", rating: form.askRating ? v.rating : 0, allow: v.allow, photo: url, quote: items.find((i) => i.main)?.a || items[0]?.a || "", items } });
    setBusy("");
    if (!out.ok) { setProblem(/waitlist/i.test(out.message) ? "This form has just been closed." : out.message); return; }
    if (!out.already) sendTestimonialReceivedEmail({ studentName: v.name.trim(), courseName: form.name || form.title });
    try { localStorage.removeItem(draftKey(formId)); } catch { /* private window */ }
    setAlready(out.already); setState("sent"); window.scrollTo(0, 0); setTimeout(() => top.current?.focus(), 50);
  }
  const link = safeUrl(form?.buttonUrl);
  // After sending, the thank you shows for a few seconds and then her other work opens by itself.
  // It waits for them if the photo failed (there is something to read) or if they press "Stay here".
  const [left, setLeft] = useState(null);
  useEffect(() => { if (state === "sent" && form?.autoGo && link && !preview && !noPhoto) setLeft(3); }, [state]);
  useEffect(() => { if (left === null) return; if (left <= 0) { window.location.assign(link); return; } const t = setTimeout(() => setLeft((n) => (n === null ? null : n - 1)), 1000); return () => clearTimeout(t); }, [left]);
  // Coming back from her page with the Back button must not send them away again.
  useEffect(() => { const back = (e) => { if (e.persisted) setLeft(null); }; window.addEventListener("pageshow", back); return () => window.removeEventListener("pageshow", back); }, []); const live = form?.showCourses ? courses.filter((c) => c.status === "live") : [];
  const side = (h, p) => <aside><img src={LOGO_SRC} alt="FJ Room" /><h1>{h}</h1>{p && <p>{p}</p>}{form?.credit && <div className="cr">{link ? <a href={link} target="_blank" rel="noreferrer">{form.credit}</a> : form.credit}</div>}</aside>;
  if (state === "loading") return <div className="tf">{side("One moment", "Opening the form.")}<main /></div>;
  if (state === "offline") return <div className="tf">{side("The form didn't open")}<main><div className="end"><p>Your internet may have dropped.</p><button className="go" onClick={load}>Try again</button></div></main></div>;
  if (state === "closed") return <div className="tf">{side("This form is closed")}<main><div className="end"><p>It may have been switched off, or the link may be missing a letter. Please ask for a new link.</p><a className="go" href="/">Visit FJ Room</a></div></main></div>;
  if (state === "sent") return (
    <div className="tf">{side(form.title)}<main><div className="end up">
      <div><h2 ref={top} tabIndex={-1} style={{ outline: "none" }}>{already ? "You already sent one" : `Thank you, ${v.name.trim().split(/\s+/)[0] || "friend"}`}</h2><p style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{already ? "We have your words from this email address, so there is nothing more to do." : form.thanks}</p>{noPhoto && !already && <p className="note" style={{ marginTop: 16 }}>Your words are safe with us, but the photo didn't upload. You can send it by message instead.</p>}</div>
      {live.length > 0 && <div><h3>What people are learning now</h3><p style={{ color: "#5B5575", marginBottom: 12 }}>For you, or a friend who would enjoy it.</p><div className="cs">{live.map((c) => <a key={c.id} href={`/?course=${c.id}`}>{c.image ? <img src={c.image} alt="" /> : <i />}<span><b>{c.title}</b>{c.tagline}</span></a>)}</div></div>}
      {(link || form.credit) && <div>{form.credit && <h3 style={{ marginBottom: 14 }}>{form.credit}</h3>}{link && <a className="go" href={link} onClick={() => setLeft(null)} {...(form.autoGo ? {} : { target: "_blank", rel: "noreferrer" })}>{form.buttonLabel || "See more"}</a>}{left !== null && <p style={{ marginTop: 14, color: "#5B5575" }}><span aria-hidden="true">Opening in {Math.max(left, 1)} {left > 1 ? "seconds" : "second"}. </span><button className="ln" onClick={() => setLeft(null)}>Stay here</button></p>}</div>}
    </div></main></div>);
  const row = (id, label, child, need) => <div className={`q ${errs[id] ? "bad" : ""}`}><label htmlFor={`tf-${id}`}>{label}{!need && <span className="opt"> (optional)</span>}</label>{child}{errs[id] && <div className="er" id={`tf-${id}-e`}>{errs[id]}</div>}</div>;
  const aria = (id) => ({ id: `tf-${id}`, "aria-invalid": !!errs[id], "aria-describedby": errs[id] ? `tf-${id}-e` : undefined });
  return (
    <div className="tf">{side(form.title, form.intro)}
      <main><form onSubmit={submit} noValidate>
        {!preview && form.active === false && <div className="note">This form is switched off, so only you can see it. Turn it on before you send the link.</div>}
        {row("name", "Your name", <input type="text" autoComplete="name" value={v.name} onChange={(e) => set("name", e.target.value)} {...aria("name")} />, true)}
        {row("email", "Your email address", <input type="email" inputMode="email" autoCapitalize="none" autoComplete="email" value={v.email} onChange={(e) => set("email", e.target.value)} {...aria("email")} />, true)}
        {form.askRating && <fieldset><legend>How would you rate it?<span className="opt"> (optional)</span></legend><div className="stars">{[1, 2, 3, 4, 5].map((n) => <label key={n} className={v.rating >= n ? "on" : ""}><input type="radio" name="rating" checked={v.rating === n} onChange={() => set("rating", n)} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} /><Star /></label>)}</div></fieldset>}
        {form.fields.map((q) => {
          if (q.type === "choice" || q.type === "checkboxes") { const many = q.type === "checkboxes", cur = v.a[q.id]; return <fieldset key={q.id} className={errs[q.id] ? "bad" : ""}><legend>{q.label}{!q.required && <span className="opt"> (optional)</span>}</legend>{(q.options || []).map((o, i) => <label key={o} className="ch"><input type={many ? "checkbox" : "radio"} name={q.id} id={i === 0 ? `tf-${q.id}` : undefined} checked={many ? (cur || []).includes(o) : cur === o} onChange={() => setA(q.id, many ? ((cur || []).includes(o) ? cur.filter((x) => x !== o) : [...(cur || []), o]) : o)} />{o}</label>)}{errs[q.id] && <div className="er">{errs[q.id]}</div>}</fieldset>; }
          const p = { value: v.a[q.id] || "", onChange: (e) => setA(q.id, e.target.value), ...aria(q.id) };
          return <React.Fragment key={q.id}>{row(q.id, q.label, q.type === "paragraph" ? <textarea className={q.main ? "big" : ""} maxLength={5000} {...p} /> : q.type === "dropdown" ? <select {...p}><option value="">Choose one</option>{(q.options || []).map((o) => <option key={o}>{o}</option>)}</select> : <input type={q.type === "phone" ? "tel" : "text"} {...p} />, q.required)}</React.Fragment>; })}
        {form.askPhoto && <div className="q"><label htmlFor="tf-photo">A photo of you<span className="opt"> (optional)</span></label><div className="ph">{photo ? <img src={photo.url} alt="Your photo" /> : <span className="no"><Camera size={28} /></span>}<span className="pick">{photo ? "Change photo" : "Choose a photo"}<input id="tf-photo" type="file" accept="image/*" onChange={pickPhoto} /></span>{photo && <button type="button" className="ln" onClick={() => setPhoto(null)}>Remove</button>}</div>{errs.photo && <div className="er">{errs.photo}</div>}</div>}
        <label className="ch"><input type="checkbox" checked={v.allow} onChange={(e) => set("allow", e.target.checked)} /><span>You can share my words, name and photo on the website and social media.</span></label>
        {problem && <div className="er" role="alert" style={{ margin: 0 }}>{problem}</div>}
        <button className="go" type="submit" disabled={!!busy}>{busy || form.submitLabel || "Send my testimonial"}</button>
      </form></main>
    </div>
  );
}

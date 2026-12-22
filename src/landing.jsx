import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowLeft, CalendarDays, Play, MessageCircle, Menu, X, FileText, Users, BookOpen, Mail, Ticket, DoorOpen, Phone } from "lucide-react";
import { HERO_SRC, LOGO_SRC } from "./assets/brandImages.js";
import HERO_TALL from "./assets/hero-tall.webp";
import FIDELIA from "./assets/me.webp";
import { ResourceDetail, PriceBadge } from "./components.jsx";
import { ReviewCard } from "./reviews.jsx";
import "./landing.css";

const calmNow = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// Smooth travel to a part of the page.
function glide(y, ms = 1200) {
  if (calmNow()) { window.scrollTo(0, y); return; }
  const from = window.scrollY, t0 = performance.now();
  const f = (t) => { const p = clamp((t - t0) / ms), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; window.scrollTo({ top: from + (y - from) * e, behavior: "instant" }); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

// Words that type themselves once they are on screen. Screen readers get the whole sentence at once.
function Typed({ text }) {
  const box = useRef(null); const out = useRef(null);
  useEffect(() => {
    const t = String(text || ""); const o = out.current; if (!o) return;
    if (calmNow() || typeof IntersectionObserver === "undefined") { o.textContent = t; return; }
    let timer; o.textContent = "";
    const io = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; io.disconnect(); let i = 0; const f = () => { i += 2; o.textContent = t.slice(0, i); if (i < t.length) timer = setTimeout(f, 22); }; f(); }, { threshold: .5 });
    io.observe(box.current);
    return () => { io.disconnect(); clearTimeout(timer); };
  }, [text]);
  return <div className="fj-ty" ref={box}><span className="gh">{text}</span><span aria-hidden="true" ref={out} /></div>;
}

function Swipe({ label, title, children }) {
  const ref = useRef(null);
  const move = (d) => { const s = ref.current; s?.scrollBy({ left: d * ((s.firstElementChild?.offsetWidth || 300) + 18), behavior: calmNow() ? "auto" : "smooth" }); };
  return (
    <>
      <div className="row"><h2 className="rv">{title}</h2><div className="ar"><button onClick={() => move(-1)} aria-label={`Previous, ${label}`}><ArrowLeft size={20} /></button><button onClick={() => move(1)} aria-label={`Next, ${label}`}><ArrowRight size={20} /></button></div></div>
      <div className="fj-sh" ref={ref} tabIndex={0} aria-label={`${label}, swipe for more`}>{children}</div>
    </>
  );
}

const STEPS = [
  { t: "Create your account", d: "Your name, email, phone number and a password. That is all.", b: "Continue", I: Users, at: [56, 52], tx: [88, 34, "start"] },
  { t: "Choose your course", d: "Pick one, then answer a few short questions about why you want it.", b: "Continue", I: BookOpen, at: [276, 120], tx: [244, 102, "end"] },
  { t: "We read your application", d: "You get an email when it has been reviewed.", b: "See what happens next", I: Mail, at: [78, 208], tx: [110, 196, "start"] },
  { t: "Confirm your place", d: "Pay your fee, or use your coupon if you have one.", b: "Confirm my place", I: Ticket, at: [262, 294], tx: [232, 288, "end"] },
  { t: "Walk in", d: "Your access code comes by email. Check spam too. Enter it and start.", b: "Start again", I: DoorOpen, at: [158, 392], tx: [190, 408, "start"] },
];
const ROAD = "M56 52C150 46 296 48 276 120S36 138 78 208 298 218 262 294 104 316 158 392";
const TREES = [[312, 262, 1], [24, 300, .9], [318, 392, 1.1], [196, 276, .8], [318, 214, .8], [28, 176, 1], [196, 94, .9], [52, 96, 1.1], [92, 58, .8], [304, 66, 1]];
const Fld = ({ l, children }) => <div className="fld"><small>{l}</small>{children}</div>;
function PhoneScreen({ n, names }) {
  const [a, b] = names;
  if (n === 0) return <><h3>Let's start with you</h3><Fld l="Full name">Amaka Johnson</Fld><Fld l="Email address">amaka@example.com</Fld><Fld l="Phone or WhatsApp">0801 555 0142</Fld></>;
  if (n === 1) return <><h3>Which course?</h3><div className="pick on">{a}</div>{b && <div className="pick">{b}</div>}</>;
  if (n === 2) return <><h3>We have it, Amaka</h3><p>Your application is with Fidelia. We'll email you when it has been reviewed.</p><Fld l="Status">In review</Fld></>;
  if (n === 3) return <><h3>Your place is waiting</h3><p>There is one step left.</p><Fld l="Course">{a}</Fld></>;
  return <><h3>Welcome to the Room</h3><Fld l="Access code">FJ-00000</Fld><p>Lesson 1 is ready for you.</p></>;
}

export function Landing({ waitlistBanner, courses, resources, testimonials, faqs, brand, onSignIn, onSignUp, onViewCourses, onViewResources, onViewCourseDetail, onViewTestimonials }) {
  const live = courses.filter((c) => c.status === "live");
  const shown = live.slice(0, 2);
  const names = live.map((c) => c.title).concat("Your course").slice(0, 2);
  const guides = resources.filter((r) => r.isPublic).slice(0, 10);
  const reviews = testimonials.filter((t) => t.published !== false);
  const [step, setStep] = useState(0);
  const [guide, setGuide] = useState(null);
  const root = useRef(null), menu = useRef(null), stepRef = useRef(0);
  const $ = (s) => root.current?.querySelector(s);
  const topOf = (id) => { const e = $("#" + id); return e ? e.getBoundingClientRect().top + window.scrollY : 0; };
  const go = (id) => { menu.current?.open && menu.current.close(); glide(topOf(id), id === "courses" ? 1300 : 1100); };
  const howSpan = () => { const h = $("#how"), s = $(".hs"); return h && s ? h.offsetHeight - s.offsetHeight : 0; };
  const stopsAt = useRef([0, .25, .5, .75, 1]);

  // One scroll reader moves the top picture, the map and the changing background colours.
  useEffect(() => {
    const el = root.current; if (!el) return;
    const q = (s) => el.querySelector(s), calm = calmNow();
    const way = q("#fj-way"), L = way.getTotalLength();
    stopsAt.current = STEPS.map((s) => { let best = 0, far = 1e9; for (let i = 0; i <= 200; i++) { const p = way.getPointAtLength(L * i / 200), d = Math.hypot(p.x - s.at[0], p.y - s.at[1]); if (d < far) { far = d; best = i / 200; } } return best; });
    const walk = (p) => { const pt = way.getPointAtLength(L * p); q("#fj-you").setAttribute("transform", `translate(${pt.x} ${pt.y})`); q("#fj-done").style.strokeDashoffset = 1 - p; el.querySelectorAll(".stop").forEach((g, i) => g.classList.toggle("on", p >= stopsAt.current[i] - .02)); };
    const nv = q(".nv"), rm = q(".rm"), hint = q(".hint"), tags = [...el.querySelectorAll(".tags span")], cta = q("#fj-step"), how = q("#how"), cou = q("#courses");
    let tick = 0;
    const read = () => {
      tick = 0; const H = window.innerHeight;
      if (!calm) {
        const p = clamp(window.scrollY / (H * .5));
        nv.style.opacity = 1 - clamp((p - .2) / .6); nv.style.pointerEvents = p > .8 ? "none" : ""; nv.style.visibility = p >= 1 ? "hidden" : "";
        hint.style.opacity = 1 - clamp(p / .3); rm.classList.toggle("on", p > .85);
        tags.forEach((e, i) => e.classList.toggle("on", p > .12 + i * .2)); cta.classList.toggle("on", p > .7);
        const k = clamp(-how.getBoundingClientRect().top / Math.max(1, how.offsetHeight - q(".hs").offsetHeight));
        const n = Math.min(4, Math.floor(k * 5)); if (n !== stepRef.current) { stepRef.current = n; setStep(n); }
        const f = k * 5 - .5, i = Math.floor(f), at = stopsAt.current; walk(f <= 0 ? 0 : f >= 4 ? 1 : at[i] + (at[i + 1] - at[i]) * (f - i));
      } else rm.classList.add("on");
      const secs = [...el.querySelectorAll("[data-bg]")]; let s = secs[0]; for (const e of secs) if (e.getBoundingClientRect().top < H * .55) s = e;
      el.style.backgroundColor = cou.style.backgroundColor = s.dataset.bg;
    };
    const on = () => { if (!tick) tick = requestAnimationFrame(read); };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); if (calm) walk(0); read();
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(tick); };
  }, []);
  // Things arrive as they come into view (runs again when courses, reviews etc. finish loading).
  useEffect(() => {
    const els = [...(root.current?.querySelectorAll(".rv:not(.seen)") || [])];
    if (typeof IntersectionObserver === "undefined") { els.forEach((e) => e.classList.add("seen")); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
    els.forEach((e) => io.observe(e)); return () => io.disconnect();
  }, [shown.length, guides.length, reviews.length, faqs.length]);
  const toStep = (n) => { if (calmNow()) { stepRef.current = n; setStep(n); return; } glide(topOf("how") + howSpan() * (n + .5) / 5, 700); };

  const wa = brand.whatsapp ? `https://wa.me/${brand.whatsapp}` : null;
  const S = STEPS[step];
  return (
    <div className="fjl" ref={root}>
      <section className="hero"><div className="stage">
        <nav className="nv g" aria-label="Main"><img src={LOGO_SRC} alt="FJ Room" /><button className="t" onClick={() => go("courses")}>Courses</button><button className="t" onClick={() => go("about")}>About</button><button className="t" onClick={() => go("how")}>How to join</button><button className="t" onClick={onViewResources}>Free guides</button><span className="sp" /><button className="pl" onClick={onSignIn}>Sign in</button><button className="fj-btn" onClick={() => onSignUp()}>Apply</button></nav>
        <picture><source media="(max-width:860px)" srcSet={HERO_TALL} /><img className="pic" src={HERO_SRC} alt="A blue room with an open white door leading into a study" fetchPriority="high" /></picture>
        <div className="say"><h1>You're not in this room by mistake.</h1><p>You came to learn something you can really use. Come in, and let's work on it together.</p>
          <div className="tags"><span><CalendarDays size={18} />Live classes</span><span><Play size={18} />Recordings</span><span><MessageCircle size={18} />Community</span></div>
          <button className="fj-btn" id="fj-step" onClick={() => go("courses")}>Step inside <ArrowRight size={19} /></button></div>
        <div className="hint" aria-hidden="true"><span>Scroll down</span></div>
      </div></section>

      <section className="cou sec g" id="courses" data-bg="#FAF6EC"><div className="w">
        <h2 className="rv">Pick the door you want to open</h2><p className="rv mut" style={{ marginTop: 14, fontSize: 18, maxWidth: "34em" }}>You're safe here. You can start as a beginner, and you won't do it alone.</p>
        <div className={`cs ${shown.length === 1 ? "one" : ""}`}>
          {shown.map((c, i) => (
            <article key={c.id} className={`c rv ${i % 2 ? "r" : "l"}`}>
              <div className="im">{c.image && <img src={c.image} alt="" />}</div>
              <div className="tx"><h3>{c.title}</h3><p className="mut">{[c.durationWeeks ? `${c.durationWeeks} weeks` : "", c.level ? `${String(c.level).toLowerCase()} level` : ""].filter(Boolean).join(", ")}</p>{c.showPrice && c.price && <PriceBadge price={c.price} />}<p>{c.tagline}</p>
                <div className="ac"><button className="fj-btn" onClick={() => onSignUp(c.id)} aria-label={`Apply for ${c.title}`}>Apply</button><button className="fj-lk" onClick={() => onViewCourseDetail(c.id)} aria-label={`What you'll learn in ${c.title}`}>What you'll learn</button></div></div>
            </article>
          ))}
        </div>
        <div style={{ textAlign: "center" }}><button className="fj-btn q" onClick={onViewCourses}>View more courses</button></div>
      </div></section>
      {waitlistBanner && <div style={{ position: "relative", zIndex: 2 }}>{waitlistBanner}</div>}

      <section className="me" id="about" data-bg="#BCD1EC"><div className="w"><div className="tx"><h2 className="rv">What if it wasn't just a course? What if it was a room?</h2><p className="rv">I've been coaching for over two years, and I kept seeing the same thing. People finished a course and still didn't know what to do with it.</p><p className="rv">So I made a place that feels like home. You can learn freely, ask your questions, and get clear guidance until you're using what you learned.</p><p className="vis rv">My vision is a world where learning is practical, open to everyone, and personal.</p><p className="rv">Fidelia Joseph</p></div><img className="rv r" src={FIDELIA} alt="Fidelia Joseph" loading="lazy" width="700" height="794" /></div></section>

      <section className="how g" id="how" data-bg="#E9E2F6"><div className="hs"><div className="w">
        <div className="lst"><h2>How you get into the Room</h2><ul className="sl">{STEPS.map((s, i) => <li key={s.t}><button onClick={() => toStep(i)} aria-current={i === step ? "step" : undefined}><b>{s.t}</b><div className="d"><div className="mut">{s.d}</div></div></button></li>)}</ul></div>
        <div className="fone"><div className="scr"><div className="sw" key={step} style={{ display: "grid", gap: 12 }}><PhoneScreen n={step} names={names} /></div><button className="fj-btn" onClick={() => toStep((step + 1) % 5)}>{S.b}</button></div></div>
        <div className="map"><h2>How you get into the Room</h2>
          <svg className="m" viewBox="0 0 340 430" role="img" aria-label="A winding path with five stops, ending at an open door">
            <path className="land" transform="matrix(1 0 0 -1 0 436)" d="M-10 330Q80 270 170 318T350 300V440H-10zM-10 170Q60 120 130 160T350 130V210Q250 240 170 214T-10 236z" />
            {TREES.map(([x, y, k], i) => <g key={i} transform={`translate(${x} ${440 - y}) scale(${k})`}><path d="M0 4v12" stroke="#6E5A86" strokeWidth="3" /><circle r="11" fill={i % 2 ? "#8FB0D8" : "#7698C4"} /><circle cx="5" cy="4" r="6" fill="#8FB0D8" /></g>)}
            <path className="way" id="fj-way" d={ROAD} /><path className="done" id="fj-done" pathLength="1" d={ROAD} />
            {STEPS.map((s, i) => <g key={s.t} className="stop" onClick={() => toStep(i)}><circle cx={s.at[0]} cy={s.at[1]} r="22" /><s.I x={s.at[0] - 11} y={s.at[1] - 11} width={22} height={22} /><text x={s.tx[0]} y={s.tx[1]} textAnchor={s.tx[2]}>{s.t}</text></g>)}
            <g id="fj-you"><circle r="11" fill="#FFD873" stroke="#231C40" strokeWidth="2.5" /></g>
          </svg>
          <div className="mc" aria-live="polite"><div className="sw" key={step}><h3>{S.t}</h3><Typed text={S.d} /></div></div></div>
      </div></div></section>

      {guides.length > 0 && <section className="sec g" id="guides" data-bg="#FFFFFF"><div className="w"><Swipe label="free guides" title="Take a guide home, free">
        {guides.map((r) => <article className="gd" key={r.id}><FileText size={27} color="var(--accent)" /><h3>{r.title}</h3><Typed text={r.description || ""} /><button className="fj-lk" onClick={() => setGuide(r)} aria-label={`Get ${r.title}, free`}>Get it free <ArrowRight size={17} /></button></article>)}
      </Swipe><div style={{ marginTop: 26 }}><button className="fj-btn q" onClick={onViewResources}>See all free guides</button></div></div></section>}

      {reviews.length > 0 && <section className="sec g" id="said" data-bg="#3D3372" style={{ color: "#F3F0FD" }}><div className="w"><Swipe label="student reviews" title="What students are saying">{reviews.slice(0, 12).map((t) => <ReviewCard key={t.id} t={t} />)}</Swipe>
        {reviews.length > 3 && <div style={{ marginTop: 26 }}><button className="fj-btn q" style={{ color: "#F3F0FD" }} onClick={onViewTestimonials}>See everyone</button></div>}</div></section>}

      {faqs.length > 0 && <section className="sec g" id="faq" data-bg="#FAF6EC"><div className="w" style={{ maxWidth: 820 }}><h2 className="rv" style={{ marginBottom: 26 }}>Before you ask</h2>{faqs.map((f) => <details className="rv" key={f.id}><summary>{f.q}</summary><p>{f.a}</p></details>)}{wa && <p style={{ marginTop: 28 }}>Still wondering about something? <a className="fj-lk" href={wa} target="_blank" rel="noreferrer">Ask us on WhatsApp</a></p>}</div></section>}

      <footer className="ft sec g"><div className="w"><div><img src={LOGO_SRC} alt="FJ Room" width="92" /><p style={{ marginTop: 14, maxWidth: "18em" }}>This is more than learning. This is your growth room.</p><button className="fj-btn" onClick={() => onSignUp()}>Apply for a course</button></div>
        <div><h3>Learn</h3><button className="fl" onClick={onViewCourses}>All courses</button><button className="fl" onClick={onViewResources}>Free guides</button><button className="fl" onClick={() => go("how")}>How to join</button></div>
        <div><h3>FJ Room</h3><button className="fl" onClick={() => go("about")}>About Fidelia</button>{faqs.length > 0 && <button className="fl" onClick={() => go("faq")}>Questions</button>}<button className="fl" onClick={onSignIn}>Sign in</button></div>
        <div><h3>Talk to us</h3>{brand.email && <a className="fl" href={`mailto:${brand.email}`}>{brand.email}</a>}{wa && <a className="fl" href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}{brand.instagram && <a className="fl" href={`https://instagram.com/${brand.instagram}`} target="_blank" rel="noreferrer">Instagram</a>}{brand.linkedin && <a className="fl" href={/^https?:/i.test(brand.linkedin) ? brand.linkedin : `https://${brand.linkedin}`} target="_blank" rel="noreferrer">LinkedIn</a>}{brand.twitter && <a className="fl" href={`https://x.com/${brand.twitter}`} target="_blank" rel="noreferrer">X (Twitter)</a>}</div></div>
        <p className="w" style={{ marginTop: 44, color: "#A9A2CC", fontSize: 14 }}>© {new Date().getFullYear()} FJ Room</p></footer>

      <button className="rm" onClick={() => menu.current?.showModal()} aria-label="Open menu"><Menu size={22} /></button>
      <dialog className="fj-dlg" ref={menu} onClick={(e) => { if (e.target === menu.current) menu.current.close(); }}><div className="dl">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><b style={{ fontWeight: 500, fontSize: 20 }}>Where to?</b><button onClick={() => menu.current?.close()} aria-label="Close menu" style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><X size={20} /></button></div>
        {[["courses", "Courses"], ["about", "About Fidelia"], ["how", "How to join"], guides.length && ["guides", "Free guides"], reviews.length && ["said", "What students say"], faqs.length && ["faq", "Questions"]].filter(Boolean).map(([id, t]) => <button key={id} className="lk" onClick={() => go(id)}>{t}</button>)}
        {wa && <a className="lk" href={wa} target="_blank" rel="noreferrer"><Phone size={18} /> Ask on WhatsApp</a>}
        <button className="fj-btn" style={{ marginTop: 16 }} onClick={() => onSignUp()}>Apply for a course</button><button className="fj-btn q" onClick={onSignIn}>Sign in</button>
      </div></dialog>
      {guide && <ResourceDetail resource={guide} onClose={() => setGuide(null)} onBrowseMore={onViewResources} />}
    </div>
  );
}

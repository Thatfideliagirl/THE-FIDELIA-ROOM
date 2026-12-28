import React, { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { LOGO_SRC } from "./assets/brandImages.js";
import { fetchOpenClass, isOver, justUsedCode, markPresent, matchNumber } from "./lib/attendance.js";
import "./classPage.css";

const seenKey = (id) => `fj-class-${id}`;
const readSeen = (id) => { try { return JSON.parse(localStorage.getItem(seenKey(id)) || "null"); } catch { return null; } };
// The number this phone is in the middle of sending. If the internet drops after the mark was saved, pressing again must still count as theirs.
const tryKey = (id) => `fj-class-try-${id}`;
const trying = { read: (id) => { try { return localStorage.getItem(tryKey(id)); } catch { return null; } }, set: (id, v) => { try { if (v) localStorage.setItem(tryKey(id), v); else localStorage.removeItem(tryKey(id)); } catch { /* private window */ } } };
const day = (t) => new Date(t).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

// A student types their number, presses one button, and that is all. Once a phone has marked for a class,
// it can't mark anybody else for that same class. A number already used for the class is refused on every other phone.
export default function ClassPage({ linkId }) {
  const [c, setC] = useState(null); const [state, setState] = useState("loading"); // loading | form | pick | code | done | closed | offline
  const [no, setNo] = useState(""); const [choices, setChoices] = useState([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [mine, setMine] = useState(null);
  const head = useRef(null); const field = useRef(null);
  const show = (w) => { setC(w); const s = readSeen(linkId); if (!w || isOver(w)) return setState("closed"); if (s?.session === w.session?.id) { setMine({ ...s, back: true }); return setState("done"); } setState("form"); };
  const load = () => { setState("loading"); const t = setTimeout(() => setState((x) => x === "loading" ? "offline" : x), 8000); fetchOpenClass(linkId).then(show).catch((e) => { console.error("class page", e); setState((x) => x === "loading" ? "offline" : x); }).finally(() => clearTimeout(t)); };
  useEffect(load, [linkId]);
  useEffect(() => { if (state === "done" || state === "code") head.current?.focus(); }, [state]);
  async function mark(id) {
    setBusy(true); setErr("");
    // Ask for the class again first: the page may have been left open since the last one.
    let w = c; try { w = await fetchOpenClass(linkId); } catch { /* use what is on the screen */ }
    if (!w || isOver(w)) { setBusy(false); setC(w || c); return setState("closed"); }
    const s = readSeen(linkId); if (s?.session === w.session.id) { setBusy(false); setC(w); setMine({ ...s, back: true }); return setState("done"); }
    // Only students who have used their access code can mark.
    if (w.wait?.includes(id) && !(await justUsedCode(w, id))) { setBusy(false); setC(w); setState("code"); window.scrollTo(0, 0); return; }
    const sending = `${w.session.id}|${id}`; const again = trying.read(linkId) === sending; trying.set(linkId, sending);
    const out = await markPresent(linkId, w.session.id, id); setBusy(false); setC(w); if (out.ok || out.closed) trying.set(linkId, "");
    if (out.closed) return setState("closed");
    if (!out.ok) { setState("form"); return setErr("It didn't go through. Check your internet and press the button again."); }
    if (out.already && !again && !out.retried) { setState("form"); setErr(`${id} has already been marked for this class. Each number can be used only once. If this is your number and it wasn't you, message Fidelia.`); return; }
    const m = { session: w.session.id, no: id }; try { localStorage.setItem(seenKey(linkId), JSON.stringify(m)); } catch { /* private window */ }
    setMine(m); setState("done"); window.scrollTo(0, 0);
  }
  function submit(e) {
    e.preventDefault(); if (busy) return; const l = no.trim() ? matchNumber(no, c.ids || []) : [];
    if (l.length === 1) return mark(l[0]); if (l.length > 1) { setChoices(l); setErr(""); return setState("pick"); }
    setErr(no.trim() ? "That number isn't on this class list. Check it on your student ID, or message Fidelia." : "Type your student number first."); field.current?.focus();
  }
  const top = (h, p) => <header><img src={LOGO_SRC} alt="FJ Room" /><h1>{h}</h1>{p && <p>{p}</p>}</header>;
  if (state === "loading") return <div className="cp">{top("One moment")}</div>;
  if (state === "offline") return <div className="cp">{top("The page didn't open")}<main><p>Your internet may have dropped.</p><button className="go" onClick={load}>Try again</button></main></div>;
  if (state === "closed") return <div className="cp">{top("Attendance is closed", c?.title)}<main><p>It opens when class is on. If you were in class and couldn't mark, message Fidelia.</p><button className="go" onClick={load}>Check again</button></main></div>;
  return (
    <div className="cp">{top(c.title, <>{c.cohort}<br />{day(c.session.at)}</>)}
      <main>
        {state === "done" && <div className="up"><div className="tk"><Check size={42} strokeWidth={2.6} color="#3A2A75" /></div><h2 ref={head} tabIndex={-1} style={{ outline: "none" }}>{mine.back ? "You're already marked" : "You're marked present"}</h2><p>{mine.no}</p><p className="h">{mine.back ? "You can only mark once for each class. Enjoy the class." : "You can close this page now. Enjoy the class."}</p></div>}
        {state === "code" && <div className="up"><h2 ref={head} tabIndex={-1} style={{ outline: "none" }}>You haven't used your access code yet</h2><p>You are not marked. Attendance is only for students who have used their access code.</p><p className="h">Sign in to FJ Room, enter the code from your acceptance email, then open this attendance link again.</p><a className="go" href="/" style={{ display: "grid", placeItems: "center", textDecoration: "none" }}>Sign in and enter my code</a><button className="ln" onClick={() => setState("form")}>I typed the wrong number</button></div>}
        {state === "pick" && <div className="up"><h2>Which one is yours?</h2>{choices.map((id) => <button key={id} className="pk" disabled={busy} onClick={() => mark(id)}>{id}</button>)}<button className="ln" onClick={() => setState("form")}>Type it again</button></div>}
        {state === "form" && <form onSubmit={submit} noValidate><label htmlFor="cp-no">Your student number</label><input id="cp-no" ref={field} value={no} onChange={(e) => { setNo(e.target.value); setErr(""); }} placeholder="FJ/2026/027" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="done" aria-invalid={!!err} aria-describedby="cp-h" />
          <p id="cp-h" className={err ? "er" : "h"} role={err ? "alert" : undefined}>{err || "You can type only the last part, like 27."}</p><button className="go" disabled={busy}>{busy ? "Marking you…" : "I'm in class"}</button></form>}
      </main></div>
  );
}

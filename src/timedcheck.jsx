import React, { useState, useEffect, useRef } from "react";
import { Clock, UploadCloud } from "lucide-react";
import { RichText, RichTextEditor } from "./components.jsx";
import { uploadFile } from "./lib/storage.js";
import { compressImage } from "./lib/imageCompress.js";

// A timed quick check. Questions come one at a time, each with its own countdown.
// When a countdown ends the whole attempt ends and the student starts again from
// question 1. Pressing Start uses an attempt straight away (so leaving the page does
// not give a free look). The run is saved on the student's enrolment, so refreshing
// the page never resets a clock.
export const BASE_ATTEMPTS = 3;
export const EXTRA_ATTEMPTS = 3;
export const GRACE_MS = 5000; // a slow phone or connection should not cost an attempt
export const fmtClock = (secs) => `${Math.floor(Math.max(0, secs) / 60)}:${String(Math.max(0, Math.floor(secs) % 60)).padStart(2, "0")}`;
export const fmtMinutes = (secs) => { const m = secs / 60; return m >= 1 ? `${Number.isInteger(m) ? m : m.toFixed(1)} minute${m === 1 ? "" : "s"}` : `${secs} seconds`; };

export function attemptsLeft(run) { return BASE_ATTEMPTS + (run?.bonus || 0) - (run?.used || 0); }

export function TimedCheck({ module, questions, kinds, linkTypes, enrollment, updateEnrollment, onFinish, onRequestMore }) {
  const run = enrollment.timed?.[module.id] || {};
  const active = run.active || null;
  const left = attemptsLeft(run);
  const limits = questions.map((q) => Number(q.timeLimit) || 0);
  const total = limits.reduce((a, b) => a + b, 0);
  const [now, setNow] = useState(Date.now());
  const [val, setVal] = useState(""); const [uploading, setUploading] = useState(false); const [err, setErr] = useState("");
  const pastedRef = useRef(false); const leftPage = useRef(0);
  const setRun = (patch) => updateEnrollment({ timed: { ...(enrollment.timed || {}), [module.id]: { ...run, ...patch } } });

  // The clock: only ticks while a run is active.
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [!!active]);
  // Count the times they leave the page during a run (shown to Fidelia only).
  useEffect(() => {
    if (!active) return;
    const onHide = () => { if (document.hidden) leftPage.current += 1; };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [!!active]);
  // New question on screen: clear the answer box.
  useEffect(() => { setVal(""); setErr(""); pastedRef.current = false; }, [active?.qi, active?.startedAt]);

  const qi = active?.qi ?? 0;
  const limit = limits[qi] || 0;
  const deadline = active && limit ? active.qStartedAt + limit * 1000 : null;
  const remaining = deadline ? Math.ceil((deadline - now) / 1000) : null;
  const expired = deadline ? now > deadline + GRACE_MS : false;

  // Time ran out (or the page was reopened after it did): the attempt is over.
  useEffect(() => {
    if (active && expired) setRun({ active: null, lastEnd: "timeup", endedAt: Date.now() });
    // eslint-disable-next-line
  }, [expired, !!active]);

  function start() {
    if (left <= 0) return;
    const t = Date.now(); leftPage.current = 0;
    setRun({ used: (run.used || 0) + 1, lastEnd: null, active: { startedAt: t, qi: 0, qStartedAt: t, answers: [], hints: { took: [], pasted: [], limit: [], attempt: (run.used || 0) + 1 } } });
    setNow(t);
  }
  const answered = kinds[qi] === "choice" ? typeof val === "number" : kinds[qi] === "link" ? !!(linkTypes[qi]?.test((val || "").trim())) : String(val || "").replace(/<[^>]*>/g, "").trim().length > 0 || (kinds[qi] === "picture" && !!val);
  function next() {
    const t = Date.now();
    if (deadline && t > deadline + GRACE_MS) return; // the effect above ends the attempt
    const answers = [...active.answers, val];
    const hints = { ...active.hints, took: [...active.hints.took, Math.round((t - active.qStartedAt) / 1000)], pasted: [...active.hints.pasted, pastedRef.current], limit: [...active.hints.limit, limit] };
    if (qi + 1 >= questions.length) {
      setRun({ active: null, lastEnd: null });
      onFinish(answers, { ...hints, leftPage: leftPage.current });
    } else {
      setRun({ active: { ...active, qi: qi + 1, qStartedAt: t, answers, hints } });
      setNow(t);
    }
  }
  async function pickPicture(file) {
    if (!file) return;
    if (!file.type?.startsWith("image/")) { setErr("Please choose a picture (JPG, PNG…)."); return; }
    setUploading(true); setErr("");
    try { setVal(await uploadFile(await compressImage(file, { maxDim: 1600 }))); }
    catch (e) { console.error("timed picture upload failed", e); setErr("The picture didn't upload — try again."); }
    finally { setUploading(false); }
  }

  const box = (children) => <div className="rounded-2xl p-5 md:p-6" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>{children}</div>;

  // ---- out of attempts
  if (!active && left <= 0) return box(
    <>
      <div className="f-display text-[20px] mb-2" style={{ fontWeight: 600 }}>You've used all your attempts.</div>
      {run.requestedAt
        ? <div className="text-[14.5px]" style={{ color: "var(--ink2)" }}>Your request has been sent to Fidelia.</div>
        : <><div className="text-[14.5px] mb-4" style={{ color: "var(--ink2)" }}>If you'd like to try again, you can ask for more attempts.</div><button onClick={() => { setRun({ requestedAt: Date.now() }); onRequestMore?.(); }} className="btn-primary rounded-lg px-6 py-3 text-[14px]">Request more attempts</button></>}
    </>
  );

  // ---- time's up
  if (!active && run.lastEnd === "timeup") return box(
    <>
      <div className="f-display text-[20px] mb-2" style={{ fontWeight: 600 }}>Time's up.</div>
      <div className="text-[14.5px] mb-4" style={{ color: "var(--ink2)" }}>That attempt has ended. You have {left} attempt{left === 1 ? "" : "s"} left. Starting again begins from question 1.</div>
      <button onClick={() => setRun({ lastEnd: null })} className="btn-primary rounded-lg px-6 py-3 text-[14px]">Continue</button>
    </>
  );

  // ---- start screen
  if (!active) return box(
    <>
      <div className="flex items-center gap-2 mb-2" style={{ color: "var(--accent)" }}><Clock size={18} /><span className="f-display text-[20px]" style={{ fontWeight: 600 }}>This quick check is timed</span></div>
      <div className="text-[14.5px] mb-4" style={{ color: "var(--ink2)" }}>{questions.length} question{questions.length === 1 ? "" : "s"}{total ? <> · {fmtMinutes(total)} in total</> : null} · {left} of {BASE_ATTEMPTS + (run.bonus || 0)} attempts left</div>
      <ul className="text-[14px] mb-5 flex flex-col gap-1.5" style={{ color: "var(--ink2)", paddingLeft: 18, listStyle: "disc" }}>
        <li>Questions come one at a time. You can't go back to an earlier one.</li>
        <li>Each question shows its own countdown{limits.some((l) => !l) ? " (some questions may have none)" : ""}. If it reaches zero, this attempt ends and you start again from question 1.</li>
        <li>Pressing Start uses one attempt straight away, even if you leave the page.</li>
        <li>Refreshing or reopening the page does not stop the clock.</li>
        {kinds.includes("choice") ? <li>You need the pass mark to unlock the next module. A fail uses up that attempt.</li> : <li>Use your own words — Fidelia reads every answer.</li>}
      </ul>
      <button onClick={start} className="btn-primary rounded-lg px-7 py-3 text-[15px]" style={{ fontWeight: 600 }}>Start</button>
    </>
  );

  // ---- a question
  const q = questions[qi];
  const lowTime = remaining != null && remaining <= 10;
  return (
    <div onPasteCapture={() => { pastedRef.current = true; }}>
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <div className="f-label text-[12px]" style={{ color: "var(--mut)" }}>Question {qi + 1} OF {questions.length}</div>
        {remaining != null ? <div className="f-display text-[28px]" aria-live="polite" style={{ fontWeight: 600, color: lowTime ? "var(--bad)" : "var(--accent)", fontVariantNumeric: "tabular-nums" }}>{fmtClock(remaining)}</div> : <div className="text-[13px]" style={{ color: "var(--mut2)" }}>No time limit on this one</div>}
      </div>
      {limit > 0 && <div className="rounded-full overflow-hidden mb-4" style={{ height: 6, background: "var(--tint)" }}><div style={{ width: `${Math.max(0, Math.min(100, ((deadline - now) / (limit * 1000)) * 100))}%`, height: "100%", background: lowTime ? "var(--bad-fill)" : "var(--fill)", transition: "width .5s linear" }} /></div>}
      {q.prompt && kinds[qi] === "choice" && <div className="text-[16px] mb-4" style={{ color: "var(--ink)", fontWeight: 600 }}>{q.prompt}</div>}
      {q.prompt && kinds[qi] !== "choice" && <RichText html={q.prompt} className="rich-content text-[15px] mb-4" style={{ color: "var(--ink)" }} />}
      {kinds[qi] === "choice" ? (
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Choose one answer">{(q.options || []).map((o, oi) => <label key={oi} className="flex items-center gap-2.5 text-[15px] rounded-lg px-4 py-3 cursor-pointer" style={{ minHeight: 44, background: val === oi ? "color-mix(in srgb, var(--accent) 10%, var(--card))" : "var(--card)", border: val === oi ? "1.5px solid var(--accent)" : "1px solid var(--line)" }}><input type="radio" name={"tq" + qi} checked={val === oi} onChange={() => setVal(oi)} />{o}</label>)}</div>
      ) : kinds[qi] === "picture" ? (
        <div>
          {val && <img src={val} alt="Your upload" style={{ maxWidth: "100%", maxHeight: 240, borderRadius: 12, border: "1px solid var(--line)", display: "block", marginBottom: 8 }} />}
          <label className="btn-soft rounded-lg px-4 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer" style={{ fontWeight: 600 }}><UploadCloud size={15} /> {uploading ? "Uploading…" : val ? "Replace picture" : "Choose a picture"}<input type="file" accept="image/*" style={{ display: "none" }} disabled={uploading} onChange={(e) => { pickPicture(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
      ) : kinds[qi] === "link" ? (
        <div>
          <input className="input-field rounded-lg px-3.5 py-2.5 w-full" style={{ fontSize: 16 }} placeholder={linkTypes[qi]?.placeholder} value={val} onChange={(e) => setVal(e.target.value)} />
          {val.trim() && !answered && <div className="text-[12px] mt-1" style={{ color: "var(--bad)" }}>That doesn't look like a {linkTypes[qi]?.label} link.</div>}
        </div>
      ) : (
        <RichTextEditor value={val} onChange={setVal} minRows={6} />
      )}
      {err && <div className="text-[12.5px] mt-2" style={{ color: "var(--bad)" }}>{err}</div>}
      <button onClick={next} disabled={!answered || uploading} className="btn-primary rounded-lg px-6 py-3 text-[14px] mt-4 disabled:opacity-40">{qi + 1 >= questions.length ? "Submit" : "Next question"}</button>
    </div>
  );
}

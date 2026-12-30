import React, { useState } from "react";
import { doubles, pairId } from "./lib/samePerson.js";
import { cohortName, enrolCohort } from "./lib/cohort.js";

const KEY = "fj-not-same"; const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
// Above the students list: people who look like they are in it twice, with one button to join the two.
export function JoinRecords({ students, courses, cohorts, onJoin }) {
  const [no, setNo] = useState(seen); const [open, setOpen] = useState(null); const [keep, setKeep] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState("");
  const list = doubles(students).filter((d) => !no.includes(pairId(d.a, d.b)));
  const different = (d) => { const l = [...no, pairId(d.a, d.b)]; setNo(l); setOpen(null); try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* private window */ } };
  const what = (s) => s.enrollments.map((e) => `${courses.find((c) => c.id === e.courseId)?.title || "A course"}${cohortName(cohorts, enrolCohort(s, e)) ? ` (${cohortName(cohorts, enrolCohort(s, e))})` : ""}${e.status === "awaiting-code" ? ", code not used" : `, ${(e.completedModuleIds || []).length} modules done`}`);
  async function join(d) {
    const k = keep === d.b.id ? d.b : d.a, x = k === d.a ? d.b : d.a; setBusy(true); setErr("");
    try { await onJoin(k, x); setOpen(null); setDone(`Joined. ${String(k.name).trim()} now has everything in one account (${k.studentId}), and signs in with ${k.email}.`); }
    catch (e) { console.error("join records", e); setErr("It didn't finish. Nothing was lost. Check your internet and press Join again."); }
    setBusy(false);
  }
  if (!list.length && !done) return null;
  return (
    <section aria-label="People who may be here twice" className="mb-5 grid gap-3">
      {done && <div role="status" className="rounded-xl px-5 py-3 text-[15px]" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 500 }}>{done}</div>}
      {list.map((d) => { const id = pairId(d.a, d.b), on = open === id; return (
        <div key={id} className="rounded-xl px-5 py-4 text-[15px]" style={{ background: "var(--warn-bg)", color: "var(--ink)" }}>
          <div className="flex items-center justify-between gap-3 flex-wrap"><span className="min-w-0" style={{ flex: "1 1 260px" }}><strong style={{ fontWeight: 600 }}>{String(d.a.name).trim()}</strong> {d.sure ? "is here twice, so they can't see all their courses in one account." : "may be here twice: the names match, but the emails are different."}</span>
            {!on && <button onClick={() => { setOpen(id); setKeep(d.a.id); setErr(""); setDone(""); }} className="btn-primary rounded-full px-5 text-[15px]" style={{ minHeight: 44 }}>Look at both</button>}</div>
          {on && <div className="mt-4 grid gap-4">
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="mb-2" style={{ fontWeight: 500 }}>Which one do they sign in to? That one stays.</legend>
              {[d.a, d.b].map((s, i) => <label key={s.id} className="flex gap-3 items-start py-3 cursor-pointer" style={{ borderTop: "1px solid var(--line2)" }}><input type="radio" name={`keep-${id}`} checked={keep === s.id} onChange={() => setKeep(s.id)} style={{ width: 20, height: 20, marginTop: 2, flexShrink: 0 }} /><span className="min-w-0"><span style={{ fontWeight: 600 }}>{s.studentId}</span>{i === 0 ? ", the older one" : ", the newer one"}<br /><span style={{ overflowWrap: "anywhere" }}>{s.email}</span>{what(s).map((t, n) => <span key={n} className="block" style={{ color: "var(--mut)" }}>{t}</span>)}{!s.enrollments.length && <span className="block" style={{ color: "var(--mut)" }}>No courses</span>}</span></label>)}</fieldset>
            <p>All their courses, access codes, progress and submissions go into the one you keep, and the other is removed. They keep the email, password and student number of the one you keep.</p>
            {err && <p role="alert" style={{ color: "var(--bad)", fontWeight: 500 }}>{err}</p>}
            <div className="flex gap-3 flex-wrap"><button disabled={busy} onClick={() => join(d)} className="btn-primary rounded-full px-6 text-[15px]" style={{ minHeight: 48 }}>{busy ? "Joining…" : "Join them"}</button><button disabled={busy} onClick={() => different(d)} className="btn-soft rounded-full px-5 text-[15px]" style={{ minHeight: 48 }}>They are two different people</button><button disabled={busy} onClick={() => setOpen(null)} className="px-3 text-[15px]" style={{ minHeight: 48 }}>Close</button></div>
          </div>}
        </div>); })}
    </section>);
}

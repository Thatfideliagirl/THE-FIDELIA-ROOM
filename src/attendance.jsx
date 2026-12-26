import React, { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, X } from "lucide-react";
import { SectionHeader, SelectF } from "./components.jsx";
import { SearchBox, finds } from "./search.jsx";
import { acceptedAt } from "./codeTag.jsx";
import { inCohort } from "./lib/cohort.js";
import { saveFile, xlsxBlob } from "./lib/sheet.js";
import { changeBook, classLink, closeNow, fetchBook, fetchMarks, freshBook, hitsOf, inOrder, markOf, openToday, openWindow, publishLink } from "./lib/attendance.js";
import "./attendance.css";

const KEY = "fj-attendance"; const remembered = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const long = (t) => new Date(t).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const wk = (t) => new Date(t).toLocaleDateString("en-GB", { weekday: "short" }); const mon = (t) => new Date(t).toLocaleDateString("en-GB", { month: "short" });
const clock = (t) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const LIMITS = [[30, "after 30 minutes"], [60, "after 1 hour"], [120, "after 2 hours"], [0, "only when I close it"]];
// The cohort in class today, or the next one to start, or the latest.
const current = (cohorts) => { const d = new Date().toISOString().slice(0, 10), l = [...cohorts].filter((c) => (c.courseIds || []).length).sort((a, b) => String(a.startDate || "").localeCompare(String(b.startDate || ""))); return l.find((c) => (c.startDate || "") <= d && (c.endDate || "9999") >= d) || l.find((c) => (c.startDate || "") > d) || l.at(-1) || cohorts[0]; };

export default function AttendanceTab({ students, courses, cohorts }) {
  const [cohortId, setCohortId] = useState(() => { const r = remembered().cohort; return cohorts.some((c) => c.id === r) ? r : current(cohorts)?.id || ""; });
  const cohort = cohorts.find((c) => c.id === cohortId); const offered = courses.filter((c) => (cohort?.courseIds || []).includes(c.id) || students.some((s) => inCohort(s, cohortId, c.id)));
  const [courseId, setCourseId] = useState(() => remembered().course || ""); const size = (c) => students.filter((s) => inCohort(s, cohortId, c.id)).length; const course = offered.find((c) => c.id === courseId) || [...offered].sort((a, b) => size(b) - size(a))[0];
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ cohort: cohortId, course: course?.id })); } catch { /* private window */ } }, [cohortId, course?.id]);
  return (
    <>
      <SectionHeader title="Attendance" />
      <div className="flex gap-4 flex-wrap mb-5"><div style={{ flex: "0 1 240px" }}><SelectF label="Cohort" value={cohortId} onChange={(e) => setCohortId(e.target.value)} options={cohorts.map((c) => ({ value: c.id, label: c.name }))} /></div>
        <div style={{ flex: "0 1 320px" }}><SelectF label="Course" value={course?.id || ""} onChange={(e) => setCourseId(e.target.value)} options={offered.length ? offered.map((c) => ({ value: c.id, label: c.title })) : [{ value: "", label: "No courses in this cohort yet" }]} /></div></div>
      {cohort && course ? <Sheet key={cohort.id + course.id} cohort={cohort} course={course} students={students} /> : <div className="card rounded-2xl p-6 text-[15px]" style={{ color: "var(--mut)" }}>Add a course to this cohort under Cohorts, and its attendance sheet appears here.</div>}
    </>
  );
}

function Sheet({ cohort, course, students }) {
  const seed = useMemo(() => freshBook(cohort, course), [cohort.id, course.id]);
  const [book, setBook] = useState(null); const [marks, setMarks] = useState([]); const [state, setState] = useState("loading"); const [busy, setBusy] = useState(""); const [note, setNote] = useState(null);
  const [q, setQ] = useState(""); const [missed, setMissed] = useState(false); const [ask, setAsk] = useState(null); const [copied, setCopied] = useState(false); const [tick, setTick] = useState(0); const box = useRef(null); const noteT = useRef(null);
  const say = (text, bad = false) => { setNote({ text, bad }); clearTimeout(noteT.current); if (!bad) noteT.current = setTimeout(() => setNote(null), 7000); };
  const list = useMemo(() => students.filter((s) => s.studentId && inCohort(s, cohort.id, course.id)).map((s) => ({ no: s.studentId, name: String(s.name || "").trim(), email: s.email, joined: acceptedAt(s.enrollments.find((e) => e.courseId === course.id)) })).sort((a, b) => a.no.localeCompare(b.no, undefined, { numeric: true })), [students, cohort.id, course.id]);
  const ids = list.map((s) => s.no); const sessions = inOrder(book?.sessions || []); const live = sessions.find((s) => openWindow(s)); const today = sessions.filter((s) => new Date(s.at).toDateString() === new Date().toDateString()).at(-1);
  async function load(first) { try { const b = await fetchBook(cohort.id, course.id); setBook(b || seed); setMarks(b ? await fetchMarks(b.linkId) : []); setState("ready"); } catch (e) { console.error("attendance", e); if (first) setState("error"); } }
  useEffect(() => { load(true); }, []);
  const end = () => requestAnimationFrame(() => { if (box.current) box.current.scrollLeft = 99999; }); useEffect(() => { if (state === "ready") end(); }, [state, sessions.length]);
  // While the link is open, new marks come in every few seconds (only when this page is being looked at).
  useEffect(() => { if (!live || !book) return; const t = setInterval(() => { setTick((n) => n + 1); if (document.visibilityState === "visible") fetchMarks(book.linkId).then(setMarks).catch(() => {}); }, 6000); return () => clearInterval(t); }, [live?.id, book?.linkId]);
  // Its time ran out: take the link offline too.
  const wasLive = useRef(null); useEffect(() => { if (state !== "ready") return; if (wasLive.current === null) { wasLive.current = !!live; if (!live && book.sessions.length) publishLink(book, { cohort, course, ids, open: false }).catch(() => {}); return; } if (wasLive.current && !live && !busy) { publishLink(book, { cohort, course, ids, open: false }).catch(() => {}); fetchMarks(book.linkId).then(setMarks).catch(() => {}); say("The time is up, so the link closed by itself."); } wasLive.current = !!live; }, [state, !!live, tick]);
  // Someone was accepted while the link is open: let them in.
  const lastIds = useRef(""); useEffect(() => { if (!live) { lastIds.current = ""; return; } const k = ids.join(); if (lastIds.current && lastIds.current !== k) publishLink(book, { cohort, course, ids, open: true }).catch(() => {}); lastIds.current = k; }, [ids.join(), !!live]);

  async function change(fn, words) { setBusy(words); try { const b = await changeBook(book, fn); setBook(b); return b; } catch (e) { console.error("attendance save", e); say("That didn't save. Check your connection and try again.", true); return null; } finally { setBusy(""); } }
  async function open(second) { setBusy("Opening…"); try { const b = await changeBook(book, (x) => openToday(x, { second })); await publishLink(b, { cohort, course, ids, open: true }); wasLive.current = true; setBook(b); say(`Open for ${long(b.sessions.at(-1).at)}. Share the link in your class.`); } catch (e) { console.error("open attendance", e); changeBook(book, (x) => closeNow(x)).then(setBook).catch(() => {}); say("It didn't open. Check your connection and try again.", true); } finally { setBusy(""); } }
  async function close() { setBusy("Closing…"); try { await publishLink(book, { cohort, course, ids, open: false }); const b = await changeBook(book, (x) => closeNow(x)); wasLive.current = false; setBook(b); setMarks(await fetchMarks(b.linkId)); say("Closed. Anyone who didn't mark is now absent. You can correct anyone below."); } catch (e) { console.error("close attendance", e); say("It didn't close. Check your connection and try again.", true); } finally { setBusy(""); } }
  async function setLimit(n) { const b = await change((x) => { const y = { ...x, closeAfter: n }; const s = x.sessions.find((z) => openWindow(z)); return s ? { ...y, sessions: y.sessions.map((z) => z.id !== s.id ? z : { ...z, windows: z.windows.map((w, i) => i === z.windows.length - 1 ? { ...w, to: n ? new Date(Math.max(Date.now() + 60000, new Date(w.from).getTime() + n * 60000)).toISOString() : null } : w) }) } : y; }, "Saving…"); if (b && live) publishLink({ ...b, sessions: b.sessions.filter((s) => openWindow(s)) }, { cohort, course, ids, open: true }).catch(() => say("That didn't reach the link. Try again.", true)); }
  const hits = useMemo(() => hitsOf(marks), [marks]); const val = (s, p) => markOf({ session: s, student: p.no, joined: p.joined, hits, fixes: book?.fixes });
  function correct(s, p) { const v = val(s, p) === "P" ? "A" : "P"; const put = (x) => ({ ...x, fixes: { ...x.fixes, [s.id]: { ...(x.fixes?.[s.id] || {}), [p.no]: v } } }); const before = book; setBook(put(book)); changeBook(book, put).catch((e) => { console.error(e); setBook(before); say("That correction didn't save. Try again.", true); }); }
  async function copy() { const l = classLink(book.linkId); try { await navigator.clipboard.writeText(l); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt("Copy this link:", l); } }
  if (state === "loading") return <p style={{ color: "var(--mut)" }}>Opening the sheet…</p>;
  if (state === "error") return <div className="card rounded-2xl p-6"><p className="mb-4">The sheet didn't open. Check your internet.</p><button className="at-b m" onClick={() => { setState("loading"); load(true); }}>Try again</button></div>;
  const sum = (p) => { let came = 0, held = 0; for (const s of sessions) { const v = val(s, p); if (v === "P") { came++; held++; } else if (v === "A") held++; } return { came, held, gone: held - came }; };
  const rows = list.map((p) => ({ ...p, ...sum(p) })).filter((p) => finds(q, [p.name, p.no, p.email]) && (!missed || p.gone >= 2)); const here = live ? list.filter((p) => val(live, p) === "P").length : 0;
  const old = live && new Date(live.at).toDateString() !== new Date().toDateString(); // left open from another day
  const till = live?.windows.at(-1)?.to; const link = classLink(book.linkId);
  const download = () => saveFile(xlsxBlob(["Name", "Student number", ...sessions.map((s) => `${wk(s.at)} ${new Date(s.at).getDate()} ${mon(s.at)}`), "Classes attended", "Classes held"], rows.map((p) => [p.name, p.no, ...sessions.map((s) => ({ P: "Present", A: "Absent", "-": "Not joined yet", "": "" })[val(s, p)]), p.came, p.held]), "Attendance"), `attendance-${cohort.name}-${course.title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".xlsx");
  return (
    <>
      <section className="at-now" aria-label="Today's class">
        <div className="at-r sp"><div><h2>{old ? `Still open from ${long(live.at)}` : live ? long(live.at) : "Attendance is closed"}</h2><p>{live ? `${here} of ${list.length} are here.${till ? ` Closes at ${clock(till)}.` : ""}` : `When class starts, open it. Today's date, ${long(Date.now())}, is added by itself.`}</p></div>
          {live ? <div className="at-r">{old && <button className="at-b m" disabled={!!busy} onClick={() => open(false)}>Open for today</button>}<button className="at-b" disabled={!!busy} onClick={close}>{busy || "Close attendance"}</button></div> : <div className="at-r"><button className="at-b m" disabled={!!busy || !list.length} onClick={() => open(false)}>{busy || (today ? "Open today's again" : "Open for today")}</button>{today && !busy && <button className="at-b" onClick={() => open(true)}>Start a second class today</button>}</div>}</div>
        {book.sessions.length > 0 && <div className="at-r"><span className="lk">{link}</span><button className={`at-b ${live ? "m" : ""}`} onClick={copy}><Copy size={16} /> {copied ? "Link copied" : "Copy link"}</button><a className="at-b" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Attendance for ${course.title} is open. Type your student number here: ${link}`)}`}>Send on WhatsApp</a></div>}
        <label className="at-r"><span>Close it by itself</span><select className="input-field rounded-xl px-3" style={{ width: "auto" }} value={book.closeAfter} disabled={!!busy} onChange={(e) => setLimit(Number(e.target.value))}>{LIMITS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        {book.sessions.length > 0 && <p className="text-[14px]">This link stays the same for every class in {cohort.name}. It only works while attendance is open.</p>}
      </section>
      {note && <div role="status" className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3 text-[15px]" style={{ background: note.bad ? "var(--bad-bg)" : "var(--good-bg)", color: note.bad ? "var(--bad)" : "var(--good)", fontWeight: 500 }}>{note.text}<button aria-label="Close" onClick={() => setNote(null)} style={{ width: 40, height: 40, display: "grid", placeItems: "center" }}><X size={17} /></button></div>}
      {ask && <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3 flex-wrap text-[15px]" role="alertdialog" aria-label="Remove this class" style={{ background: "var(--tint)" }}><span><strong style={{ fontWeight: 600 }}>{long(ask.at)}</strong>: {list.filter((p) => val(ask, p) === "P").length} present. Remove this date from the sheet?</span><span className="flex gap-2"><button className="at-b" style={{ background: "var(--bad-fill)", color: "#fff" }} onClick={async () => { const s = ask; setAsk(null); const b = await change((x) => ({ ...x, sessions: x.sessions.filter((z) => z.id !== s.id) }), "Removing…"); if (b) say("Removed."); }}>Remove it</button><button className="at-b" onClick={() => setAsk(null)}>Keep it</button></span></div>}
      {list.length === 0 ? <div className="card rounded-2xl p-6 text-[15px]" style={{ color: "var(--mut)" }}>Nobody is in {course.title} for {cohort.name} yet. When you accept someone into it, their name comes here by itself.</div> : <>
        <div className="flex items-center gap-x-5 gap-y-3 flex-wrap mb-3"><SearchBox value={q} onChange={setQ} placeholder="Search a name or number" style={{ maxWidth: 320 }} />{sessions.length > 1 && <label className="flex items-center gap-2.5 text-[15px]" style={{ minHeight: 44 }}><input type="checkbox" checked={missed} onChange={(e) => setMissed(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--fill)" }} /> Missed 2 or more</label>}{sessions.length > 0 && <button className="at-b" style={{ background: "var(--tint)" }} onClick={download}><Download size={16} /> Download</button>}</div>
        <div className="at-sh" ref={box} tabIndex={0} aria-label="Attendance sheet"><table className="at-t"><thead><tr><th className="nm" scope="col">{rows.length} {rows.length === 1 ? "student" : "students"}</th>{sessions.map((s) => <th key={s.id} scope="col" className={s === live ? "on" : ""}><button disabled={s === live} title={s === live ? "" : "Remove this date"} aria-label={`${long(s.at)}${s === live ? ", open now" : ", options"}`} onClick={() => { setAsk(s); }}><b>{new Date(s.at).getDate()} {mon(s.at)}</b>{wk(s.at)}</button></th>)}<th scope="col" className="came">Came</th></tr></thead>
          <tbody>{sessions.length > 0 && <tr className="sum"><th className="nm" scope="row">Present in class</th>{sessions.map((s) => <td key={s.id}>{list.filter((p) => val(s, p) === "P").length}</td>)}<td /></tr>}
            {rows.map((p) => <tr key={p.no}><th scope="row" className="nm"><b title={p.name}>{p.name}</b><small>{p.no}</small></th>{sessions.map((s) => { const v = val(s, p); return <td key={s.id} className={s === live ? "on" : ""}><button onClick={() => correct(s, p)} aria-label={`${p.name}, ${long(s.at)}: ${{ P: "present", A: "absent", "": "not marked yet", "-": "had not joined yet" }[v]}. Press to change`}><span className={`at-m ${v === "P" || v === "A" ? v : ""}`}>{v === "-" ? "–" : v || "·"}</span></button></td>; })}<td className={`came ${p.gone >= 2 ? "low" : ""}`}>{p.held ? `${p.came} of ${p.held}` : ""}</td></tr>)}
            {rows.length === 0 && <tr><td colSpan={sessions.length + 2} style={{ padding: 20, textAlign: "left" }}>{missed ? "Nobody here has missed 2 or more classes." : `Nobody found for "${q.trim()}".`}</td></tr>}</tbody></table></div>
        <p className="text-[15px] mt-4" style={{ color: "var(--mut)", maxWidth: "70ch" }}>{sessions.length ? "P is present, A is absent. Press any of them to correct it. A dash means they joined after that class. Press a date to remove a class you opened by mistake." : "Every class you open adds a date here."}</p></>}
    </>
  );
}

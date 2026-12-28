import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

// The row of buttons above the students list. Press a cohort and its own courses drop down from it.
// "Graduated students" and "Code not used" drop down both: which cohort, and which course.
// `count({ view, cohortId, courseId })` says how many people each choice would show.
export const ALL = { view: "students", cohortId: "all", courseId: "all" };
export function StudentFilter({ value, onChange, cohorts, coursesIn, count }) {
  const [open, setOpen] = useState(null); const [at, setAt] = useState({ left: 0, top: 0 }); const row = useRef(null); const menu = useRef(null);
  const { view, cohortId, courseId } = value; const cohort = cohorts.find((c) => c.id === cohortId); const title = coursesIn(cohortId).find((c) => c.id === courseId)?.title;
  useEffect(() => {
    if (!open) return; const out = (e) => { if (!row.current?.contains(e.target)) setOpen(null); }, esc = (e) => { if (e.key === "Escape") { setOpen(null); row.current?.querySelector('[aria-expanded="true"]')?.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", esc); return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  // Right under the button that was pressed, but never past the edge of the screen.
  useLayoutEffect(() => { const b = open && row.current?.querySelector('[aria-expanded="true"]'); if (!b || !menu.current) return; setAt({ left: Math.max(0, Math.min(b.offsetLeft, row.current.clientWidth - menu.current.offsetWidth)), top: b.offsetTop + b.offsetHeight + 8 }); }, [open, cohortId, courseId]);
  const press = (key, next) => { const on = key === (view === "students" ? cohortId : view); if (!on) onChange(next); setOpen(on && open === key ? null : key); };
  const both = open === "graduated" || open === "unused";
  const chip = (key, label, on, next, red) => (
    <button key={key} aria-pressed={on} aria-expanded={open === key} onClick={() => press(key, next)} className="rounded-3xl pl-4 pr-3 py-2 text-[14px] text-left inline-flex items-center gap-1.5" style={{ minHeight: 44, fontWeight: 500, background: red ? (on ? "var(--bad-fill)" : "var(--bad-bg)") : on ? "var(--fill)" : "var(--tint)", color: on ? "#fff" : red ? "var(--bad)" : "var(--ink2)" }}>
      <span>{label}</span><ChevronDown size={16} aria-hidden="true" style={{ flexShrink: 0, transform: open === key ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
    </button>);
  const pickCohort = (id) => onChange({ view, cohortId: id, courseId: coursesIn(id).some((c) => c.id === courseId) ? courseId : "all" });
  const groups = [...(both ? [{ t: "Cohort", items: [{ id: "all", name: "All cohorts" }, ...cohorts].map((c) => ({ id: c.id, label: c.name, on: cohortId === c.id, n: count({ view, cohortId: c.id, courseId: "all" }), go: () => pickCohort(c.id) })) }] : []),
    { t: "Course", items: [{ id: "all", title: "All courses" }, ...coursesIn(cohortId)].map((c) => ({ id: c.id, label: c.title, on: courseId === c.id, n: count({ view, cohortId, courseId: c.id }), go: () => { onChange({ view, cohortId, courseId: c.id }); setOpen(null); } })) }];
  const where = [cohort?.name, title].filter(Boolean).join(", "); const waiting = count({ view: "unused", cohortId, courseId });
  return (
    <div ref={row} className="relative flex items-center gap-2 mb-4 flex-wrap" role="group" aria-label="Which students to show">
      <button aria-pressed={view === "students" && cohortId === "all"} onClick={() => { onChange(ALL); setOpen(null); }} className="rounded-full px-4 text-[14px]" style={{ minHeight: 44, fontWeight: 500, background: view === "students" && cohortId === "all" ? "var(--fill)" : "var(--tint)", color: view === "students" && cohortId === "all" ? "#fff" : "var(--ink2)" }}>All cohorts</button>
      {cohorts.map((co) => { const on = view === "students" && cohortId === co.id; return chip(co.id, on && title ? `${co.name}: ${title}` : co.name, on, { view: "students", cohortId: co.id, courseId: "all" }); })}
      {chip("graduated", view === "graduated" && where ? `Graduated students: ${where}` : "Graduated students", view === "graduated", { view: "graduated", cohortId, courseId })}
      {(waiting > 0 || view === "unused") && chip("unused", `Code not used (${waiting})${view === "unused" && where ? `: ${where}` : ""}`, view === "unused", { view: "unused", cohortId, courseId }, true)}
      {open && <div ref={menu} role="region" aria-label="Choose" className={`card rounded-2xl p-3 absolute grid gap-3 ${both ? "sm:grid-cols-2" : ""}`} style={{ left: at.left, top: at.top, zIndex: 30, width: both ? 560 : 340, maxWidth: "100%", boxShadow: "0 12px 32px rgba(35,28,64,.18)" }}>
        {groups.map((g) => <div key={g.t} role="group" aria-label={g.t} className="min-w-0">{both && <div className="text-[14px] mb-1 px-3" style={{ color: "var(--mut)" }}>{g.t}</div>}
          {g.items.map((x) => <button key={x.id} aria-pressed={x.on} onClick={x.go} className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[15px]" style={{ minHeight: 44, background: x.on ? "color-mix(in srgb, var(--accent) 12%, var(--card))" : "transparent", color: x.on ? "var(--accent)" : undefined, fontWeight: x.on ? 600 : 500 }}><span className="min-w-0" style={{ overflowWrap: "anywhere" }}>{x.label}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{x.n}</span></button>)}</div>)}
      </div>}
    </div>
  );
}

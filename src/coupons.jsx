import React, { useState, useEffect } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { SectionHeader, Field } from "./components.jsx";
import { GOLD } from "./lib/theme.js";
import { fetchCoupons, saveCoupon, setCouponActive, deleteCoupon, formatLikePrice } from "./lib/payments.js";

const cleanCode = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);
const dateLabel = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const blank = () => ({ code: "", percent: 10, ownerMode: "student", ownerStudentId: "", ownerName: "", courseIds: [], expires: "", maxUses: "", active: true, isNew: true });

// Your coupon codes: who each belongs to, how much off, which courses, until
// when, how many people can use it, and an on/off switch. Students never see
// this list -- they can only type a code and be told whether it works.
export function CouponsTab({ students, courses, applicants }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false); const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [openUsers, setOpenUsers] = useState(null);

  async function load() {
    try { setRows(await fetchCoupons()); setError(""); }
    catch (e) { console.error("fetchCoupons failed", e); setError("The coupons aren't set up yet. Run the setup file I sent you in Supabase, then reload this page."); }
  }
  useEffect(() => { load(); }, []);

  const courseTitle = (id) => courses.find((c) => c.id === id)?.title || id;
  const studentById = (id) => students.find((s) => s.id === id);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  function suggest() {
    const nm = form.ownerMode === "student" ? studentById(form.ownerStudentId)?.name : form.ownerName;
    const base = cleanCode((nm || "FJ").split(" ")[0]).slice(0, 8) || "FJ";
    set({ code: `${base}${form.percent || ""}` });
  }
  function startEdit(c) {
    setFormError("");
    setForm({
      code: c.code, percent: c.percent, ownerMode: c.owner_student_id ? "student" : "other", ownerStudentId: c.owner_student_id || "", ownerName: c.owner_name || "",
      courseIds: c.course_ids || [], expires: c.expires_at ? c.expires_at.slice(0, 10) : "", maxUses: c.max_uses ?? "", active: c.active, isNew: false,
    });
  }
  async function save() {
    setFormError("");
    const code = cleanCode(form.code);
    const percent = Number(form.percent);
    if (code.length < 3) { setFormError("Give the code at least 3 letters or numbers."); return; }
    if (!(percent >= 1 && percent <= 100)) { setFormError("The discount must be between 1% and 100%."); return; }
    if (form.isNew && (rows || []).some((r) => r.code === code)) { setFormError("You already have a coupon with that code. Pick a different one."); return; }
    const owner = form.ownerMode === "student" ? studentById(form.ownerStudentId) : null;
    setSaving(true);
    try {
      await saveCoupon({
        code, percent, active: form.active,
        owner_name: owner ? owner.name : (form.ownerName || "").trim(), owner_student_id: owner ? owner.id : null,
        course_ids: form.courseIds,
        expires_at: form.expires ? new Date(form.expires + "T23:59:59").toISOString() : null,
        max_uses: form.maxUses ? Math.max(1, parseInt(form.maxUses, 10)) : null,
      });
      setForm(null); await load();
    } catch (e) { console.error("saveCoupon failed", e); setFormError("Couldn't save that. Check your connection and try again."); }
    finally { setSaving(false); }
  }
  async function toggle(c) {
    setRows((p) => p.map((r) => r.code === c.code ? { ...r, active: !r.active } : r));
    try { await setCouponActive(c.code, !c.active); } catch (e) { console.error(e); load(); }
  }
  async function remove(code) {
    try { await deleteCoupon(code); setRows((p) => p.filter((r) => r.code !== code)); } catch (e) { console.error(e); setError("Couldn't delete that coupon. Try again."); }
    setConfirmDelete(null);
  }
  const usedBy = (code) => (applicants || []).filter((a) => a.couponCode === code);

  if (form) {
    return (
      <>
        <SectionHeader eyebrow="Coupons" title={form.isNew ? "New coupon" : `Edit ${form.code}`} />
        <div className="card rounded-2xl p-7 max-w-[620px] flex flex-col gap-5">
          <div>
            <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Whose code is this?</div>
            <div className="flex gap-2 mb-2 flex-wrap">
              {[["student", "A registered student"], ["other", "Someone else (type a name)"]].map(([k, l]) => <button key={k} onClick={() => set({ ownerMode: k })} className="f-label text-[11px] px-3.5 py-1.5 rounded-full" style={{ background: form.ownerMode === k ? "var(--fill)" : "var(--tint)", color: form.ownerMode === k ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{l}</button>)}
            </div>
            {form.ownerMode === "student"
              ? <select className="input-field rounded-lg px-3.5 py-2.5 w-full" value={form.ownerStudentId} onChange={(e) => set({ ownerStudentId: e.target.value })}><option value="">Choose a student…</option>{[...students].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              : <Field label="" placeholder="Their name" value={form.ownerName} onChange={(e) => set({ ownerName: e.target.value })} />}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
            <div>
              <Field label="Coupon code (letters and numbers)" value={form.code} onChange={(e) => set({ code: cleanCode(e.target.value) })} placeholder="e.g. MAV20" disabled={!form.isNew} />
              {form.isNew && <button onClick={suggest} className="text-[12px] mt-1.5" style={{ color: "var(--accent)", fontWeight: 600 }}>Suggest a code from the name</button>}
            </div>
            <Field label="Discount %" type="number" min={1} max={100} value={form.percent} onChange={(e) => set({ percent: e.target.value })} />
          </div>
          <div>
            <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Which courses does it work on?</div>
            <div className="flex flex-wrap gap-2">{courses.map((c) => { const on = form.courseIds.includes(c.id); return <button key={c.id} onClick={() => set({ courseIds: on ? form.courseIds.filter((x) => x !== c.id) : [...form.courseIds, c.id] })} className="f-label text-[11px] px-3.5 py-1.5 rounded-full" style={{ background: on ? "var(--fill)" : "var(--tint)", color: on ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{on ? "✓ " : ""}{c.title}</button>; })}</div>
            <div className="text-[12px] mt-1.5" style={{ color: "var(--mut2)" }}>{form.courseIds.length === 0 ? "None highlighted = it works on every course." : `Only works on the ${form.courseIds.length} highlighted ${form.courseIds.length === 1 ? "course" : "courses"}.`}</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Last day it works (optional)" type="date" value={form.expires} onChange={(e) => set({ expires: e.target.value })} />
            <Field label="How many people can use it (optional)" type="number" min={1} value={form.maxUses} onChange={(e) => set({ maxUses: e.target.value })} placeholder="Leave empty for no limit" />
          </div>
          <label className="flex items-center gap-2.5 text-[14px] cursor-pointer" style={{ fontWeight: 600 }}><input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} /> Active (people can use it right now)</label>
          {Number(form.percent) === 100 && <div className="rounded-lg px-4 py-3 text-[13px]" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>100% means a free enrolment: the student won't be asked to pay or upload a receipt. They'll go straight to "waiting for you to accept".</div>}
          {formError && <div className="text-[13.5px]" style={{ color: "var(--bad)", fontWeight: 600 }}>{formError}</div>}
          <div className="flex items-center gap-3">
            <button onClick={save} disabled={saving} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">{saving ? "Saving…" : "Save coupon"}</button>
            <button onClick={() => setForm(null)} className="text-[13px]" style={{ color: "var(--mut)" }}>Cancel</button>
          </div>
        </div>
      </>
    );
  }

  const totalUses = (rows || []).reduce((n, r) => n + (r.uses || 0), 0);
  return (
    <>
      <SectionHeader eyebrow="Discounts" title="Coupons" action={!error && <button onClick={() => { setFormError(""); setForm(blank()); }} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> New coupon</button>} />
      {error && <div className="card rounded-2xl p-6 text-[14px]" style={{ color: "var(--bad)" }}>{error}</div>}
      {!error && rows == null && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div>}
      {rows && (
        <>
          <div className="flex items-center gap-3 flex-wrap mb-5">
            <div className="card rounded-xl px-5 py-3"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>Coupons</div><div className="f-display text-[24px]" style={{ fontWeight: 600 }}>{rows.length}</div></div>
            <div className="card rounded-xl px-5 py-3"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>Times used</div><div className="f-display text-[24px]" style={{ fontWeight: 600 }}>{totalUses}</div></div>
          </div>
          {rows.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>No coupons yet. Press <strong>New coupon</strong> to make your first one.</div>}
          <div className="flex flex-col gap-3">
            {rows.map((c) => {
              const expired = c.expires_at && new Date(c.expires_at) < new Date();
              const used = usedBy(c.code); const full = c.max_uses && c.uses >= c.max_uses;
              const live = c.active && !expired && !full;
              return (
                <div key={c.code} className="card rounded-2xl p-5" style={{ opacity: live ? 1 : 0.72, borderLeft: `5px solid ${live ? GOLD : "var(--line2)"}`, boxShadow: "0 14px 30px -22px rgba(40,30,10,.35)" }}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="min-w-0" style={{ flex: "1 1 260px" }}>
                      <div className="flex items-center gap-3 flex-wrap"><span className="f-code text-[18px] px-3.5 py-1 rounded-lg" style={{ background: "var(--warn-bg)", border: `1.5px dashed ${GOLD}`, color: "var(--warn)", fontWeight: 600, letterSpacing: ".08em" }}>{c.code}</span><span className="f-display text-[22px]" style={{ fontWeight: 600, color: "var(--accent)" }}>{c.percent}% off</span>{!live && <span className="f-code text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>{!c.active ? "OFF" : expired ? "Expired" : "Fully used"}</span>}</div>
                      <div className="text-[13.5px] mt-2" style={{ color: "var(--ink2)" }}>{c.owner_name ? <>Belongs to <strong>{c.owner_name}</strong></> : "No owner set"}</div>
                      <div className="flex flex-wrap gap-1.5 mt-2">{(c.course_ids || []).length === 0 ? <span className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">All courses</span> : c.course_ids.map((id) => <span key={id} className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">{courseTitle(id)}</span>)}</div>
                      <div className="text-[12.5px] mt-2" style={{ color: "var(--mut)" }}>{c.expires_at ? (expired ? `Expired ${dateLabel(c.expires_at)}` : `Works until ${dateLabel(c.expires_at)}`) : "No expiry date"} · Used {c.uses}{c.max_uses ? ` of ${c.max_uses}` : ""} {c.uses === 1 ? "time" : "times"}</div>
                      {used.length > 0 && <button onClick={() => setOpenUsers(openUsers === c.code ? null : c.code)} className="text-[12.5px] mt-1.5" style={{ color: "var(--accent)", fontWeight: 600 }}>{openUsers === c.code ? "Hide who used it" : `See who used it (${used.length})`}</button>}
                      {openUsers === c.code && <div className="mt-2 flex flex-col gap-1">{used.map((a) => <div key={a.id} className="text-[13px] rounded-lg px-3 py-2" style={{ background: "var(--panel)" }}><strong>{a.name}</strong> · {courseTitle(a.courseId)}{a.amountDue != null ? ` · paid ${a.discountPercent === 100 ? "nothing (free)" : formatLikePrice(courses.find((x) => x.id === a.courseId)?.price, Number(a.amountDue))}` : ""}</div>)}</div>}
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <button onClick={() => toggle(c)} aria-label={c.active ? "Switch off" : "Switch on"} className="rounded-full" style={{ width: 40, height: 23, background: c.active ? "var(--good-fill)" : "var(--line)", position: "relative", transition: "background .15s" }}><span style={{ position: "absolute", top: 2, left: c.active ? 19 : 2, width: 19, height: 19, borderRadius: "50%", background: "var(--card)", transition: "left .15s" }} /></button>
                      <button onClick={() => startEdit(c)} aria-label="Edit"><Pencil size={15} color="var(--mut)" /></button>
                      {confirmDelete === c.code ? <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete?</span><button onClick={() => remove(c.code)} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes</button><button onClick={() => setConfirmDelete(null)} style={{ color: "var(--mut2)" }}>NO</button></div> : <button onClick={() => setConfirmDelete(c.code)} aria-label="Delete"><Trash2 size={15} color="var(--bad)" /></button>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

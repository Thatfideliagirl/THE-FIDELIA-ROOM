import React, { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { saveFile, xlsxBlob } from "./lib/sheet.js";
import { showPhone, waNumber } from "./lib/phone.js";

// WhatsApp's own shape, drawn here so nothing is loaded from outside.
const WaIcon = ({ size = 17 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2zm0 18.200a8.200 8.200 0 0 1-4.200-1.200l-.3-.2-3 .8.8-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.1-.6.8-.8 1-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300a.5.500 0 0 0 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.700 11.800 11.800 0 0 0 4.500 4c1.700.7 2.300.8 3.100.7a2.700 2.700 0 0 0 1.800-1.300 2.200 2.200 0 0 0 .1-1.300c0-.1-.2-.2-.5-.3z" /></svg>;

// The person's phone number as a button: opens a WhatsApp chat with them.
// `text` writes the message for her; `label` replaces the number on the button.
export function WhatsAppButton({ phone, name, text = "", label = "" }) {
  if (!String(phone || "").trim()) return null;
  const n = waNumber(phone); const first = String(name || "them").trim().split(/\s+/)[0];
  if (!n) return <span className="text-[13.5px] inline-flex items-center px-1" style={{ minHeight: 44, color: "var(--mut)" }}>Phone: {phone} (add the country code to open WhatsApp)</span>;
  return <a href={`https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`} target="_blank" rel="noreferrer" title={`Open a WhatsApp chat with ${first}`} className="btn-soft rounded-lg px-4 text-[14px] inline-flex items-center gap-2" style={{ minHeight: 44, fontWeight: 600, color: "var(--good)", background: "var(--good-bg)" }}><WaIcon /> {label || showPhone(phone)}</a>;
}

// Choose who and which columns, see the first rows, then download.
// scopes: [{ label, rows }]   columns: [{ key, label, get(row) }]   presets: [{ label, keys }]
export function DownloadButton({ title, file, scopes, columns, presets }) {
  const [open, setOpen] = useState(false); const [scope, setScope] = useState(0); const [keys, setKeys] = useState(presets[0].keys);
  const box = useRef(null); const btn = useRef(null);
  const lists = scopes.filter((s, i) => i === 0 || s.rows.length > 0); const rows = (lists[scope] || lists[0]).rows;
  const cols = columns.filter((c) => keys.includes(c.key));
  const same = (p) => p.keys.length === keys.length && p.keys.every((k) => keys.includes(k));
  const close = () => { setOpen(false); btn.current?.focus(); };
  useEffect(() => { if (!open) return; box.current?.focus(); const k = (e) => { if (e.key === "Escape") close(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [open]);
  const table = () => [cols.map((c) => c.label), rows.map((r) => cols.map((c) => c.get(r) ?? ""))];
  const name = `fj-room-${file}-${new Date().toISOString().slice(0, 10)}`;
  // A leading = + - @ would run as a formula when a CSV is opened, so those get a quote mark first.
  const cell = (v) => { let s = String(v ?? ""); if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s) && !/^\+[\d ]+$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  function go(kind) { const [h, body] = table(); saveFile(kind === "xlsx" ? xlsxBlob(h, body, title) : new Blob(["\ufeff" + [h, ...body].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `${name}.${kind}`); close(); }
  const pill = (on) => ({ minHeight: 40, background: on ? "var(--fill)" : "var(--tint)", color: on ? "#FAF6EC" : "var(--ink2)", fontWeight: 500 });
  return (
    <>
      <button ref={btn} onClick={() => { setScope(0); setOpen(true); }} className="btn-soft rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Download size={15} /> Download</button>
      {open && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center" style={{ background: "rgba(20,14,40,.45)" }} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="modal-in w-full sm:max-w-[620px] rounded-t-2xl sm:rounded-2xl p-6 overflow-y-auto" style={{ background: "var(--card)", color: "var(--ink)", maxHeight: "92vh", outline: "none" }}>
            <div className="flex items-start justify-between gap-3"><h2 className="f-display text-[22px]">{title}</h2><button onClick={close} aria-label="Close" className="flex items-center justify-center" style={{ width: 44, height: 44, margin: "-8px -8px 0 0" }}><X size={20} /></button></div>
            {lists.length > 1 && <><div className="text-[14px] mt-4 mb-2" style={{ fontWeight: 600 }}>Who</div><div className="flex flex-wrap gap-2">{lists.map((s, i) => <button key={s.label} aria-pressed={i === scope} onClick={() => setScope(i)} className="rounded-full px-4 text-[14px]" style={pill(i === scope)}>{s.label} ({s.rows.length})</button>)}</div></>}
            <div className="text-[14px] mt-5 mb-2" style={{ fontWeight: 600 }}>What to include</div>
            <div className="flex flex-wrap gap-2">{presets.map((p) => <button key={p.label} aria-pressed={same(p)} onClick={() => setKeys(p.keys)} className="rounded-full px-4 text-[14px]" style={pill(same(p))}>{p.label}</button>)}</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 mt-3">{columns.map((c) => <label key={c.key} className="flex items-center gap-2.5 text-[14px] cursor-pointer" style={{ minHeight: 44 }}><input type="checkbox" checked={keys.includes(c.key)} onChange={() => setKeys((k) => k.includes(c.key) ? k.filter((x) => x !== c.key) : [...k, c.key])} style={{ width: 20, height: 20, accentColor: "var(--fill)", flexShrink: 0 }} />{c.label}</label>)}</div>
            {cols.length > 0 && rows.length > 0 && <div className="overflow-x-auto rounded-xl mt-4" style={{ border: "1px solid var(--line)" }}><table className="text-[13px]" style={{ borderCollapse: "collapse", minWidth: "100%" }}><thead><tr style={{ background: "var(--tint)" }}>{cols.map((c) => <th key={c.key} className="text-left px-3 py-2 whitespace-nowrap" style={{ fontWeight: 600 }}>{c.label}</th>)}</tr></thead><tbody>{rows.slice(0, 3).map((r, i) => <tr key={i} style={{ borderTop: "1px solid var(--tint)" }}>{cols.map((c) => { const v = String(c.get(r) ?? ""); return <td key={c.key} className="px-3 py-2 whitespace-nowrap" style={{ color: "var(--ink2)" }}>{v.length > 40 ? v.slice(0, 40) + "…" : v}</td>; })}</tr>)}</tbody></table></div>}
            {rows.length > 3 && cols.length > 0 && <div className="text-[13px] mt-2" style={{ color: "var(--mut)" }}>Showing 3 of {rows.length} rows.</div>}
            <div className="flex flex-wrap gap-3 mt-5"><button disabled={!cols.length || !rows.length} onClick={() => go("xlsx")} className="btn-primary rounded-lg px-6 text-[15px]" style={{ minHeight: 48 }}>Download for Excel or Google Sheets</button><button disabled={!cols.length || !rows.length} onClick={() => go("csv")} className="rounded-lg px-3 text-[14px]" style={{ minHeight: 48, color: "var(--mut)", textDecoration: "underline", textUnderlineOffset: 4 }}>Download as CSV</button></div>
            {(!cols.length || !rows.length) && <div className="text-[13.5px] mt-2" style={{ color: "var(--bad)" }}>{rows.length ? "Tick at least one column." : "There is nobody in this list yet."}</div>}
          </div>
        </div>
      )}
    </>
  );
}

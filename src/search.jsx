import React from "react";
import { Search, X } from "lucide-react";

const plain = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Does this person match what was typed? Any part of the name, in any order, or the email address.
// Typing a phone number works too, however it was written (0803..., +234 803...).
export function finds(q, fields, phone = "") {
  const words = plain(q).split(/\s+/).filter(Boolean); if (!words.length) return true;
  const hay = fields.map(plain).join(" ");
  if (words.every((w) => hay.includes(w))) return true;
  const typed = String(q).replace(/\D/g, "").replace(/^(00)?234|^0/, ""), has = String(phone || "").replace(/\D/g, "");
  return typed.length >= 4 && /^[\d\s()+-]+$/.test(String(q).trim()) && has.includes(typed);
}
export function SearchBox({ value, onChange, placeholder = "Search a name or email", className = "", style }) {
  return (
    <div className={`relative ${className}`} style={{ width: "100%", maxWidth: 440, ...style }}>
      <Search size={18} color="var(--mut)" aria-hidden="true" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
      <input type="search" className="input-field rounded-xl fj-search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onChange(""); if (e.key === "Enter") e.currentTarget.blur(); }} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" style={{ minHeight: 48, padding: "0 46px 0 42px" }} />
      {value && <button type="button" onClick={() => onChange("")} aria-label="Clear search" style={{ position: "absolute", right: 2, top: 2, width: 44, height: 44, display: "grid", placeItems: "center" }}><X size={18} color="var(--mut)" /></button>}
    </div>
  );
}
// "3 people found" / nothing found, said the same way everywhere.
export function Found({ q, n, what = ["person", "people"], where = "" }) {
  return <div role="status" className="text-[14px] mb-3" style={{ color: "var(--mut)" }}>{n === 0 ? `Nobody found for "${String(q).trim()}"${where}. Check the spelling, or try part of the name or the email.` : `${n} ${n === 1 ? what[0] : what[1]} found${where}.`}</div>;
}

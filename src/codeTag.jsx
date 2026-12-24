import React from "react";

// Accepted, but has never typed in the access code: their course is still waiting to be opened.
export const codeNotUsed = (e) => e?.status === "awaiting-code";
// When they were accepted (the course's own id carries the time it was made).
export const acceptedAt = (e) => { const n = Number(String(e?.id || "").replace(/\D/g, "")); return n > 1.5e12 && n < 1e13 ? n : 0; };
export const daysSince = (t, now = Date.now()) => Math.max(0, Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000));
const ago = (t) => { const d = daysSince(t); return d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };
export const acceptedAgo = (e) => { const t = acceptedAt(e); return t ? `Accepted ${ago(t)}` : ""; };

export function CodeTag({ used }) {
  return <span className="inline-block rounded-full px-3 py-1 text-[13px] whitespace-nowrap" style={{ background: used ? "var(--good-bg)" : "var(--bad-bg)", color: used ? "var(--good)" : "var(--bad)", fontWeight: 600 }}>{used ? "Code used" : "Code not used"}</span>;
}
// The WhatsApp message, already written, for someone who hasn't used their code. She can change it before sending.
export const reminderText = ({ name, course, code, link }) => `Hi ${String(name || "").trim().split(/\s+/)[0] || "there"}, this is FJ Room. You've been accepted into ${course}, but you haven't used your access code yet.\n\nYour access code: ${code}\nSign in here and enter it to open your course: ${link}\n\nReply here if you need any help.`;

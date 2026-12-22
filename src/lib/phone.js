// Turns the number someone typed into the one WhatsApp needs, or null when we can't be sure.
// Nigerian numbers may be typed 0803..., 803... or 234...; anything else must include its country code.
export function waNumber(raw) {
  const s = String(raw || "").trim(); const plus = /^(\+|00)/.test(s); let d = s.replace(/\D/g, "");
  if (s.startsWith("00")) d = d.slice(2);
  if (/^2340[789]\d{9}$/.test(d)) return "234" + d.slice(4);
  if (/^234[789]\d{9}$/.test(d)) return d;
  if (plus) return d.length >= 8 && d.length <= 15 && !d.startsWith("0") ? d : null;
  if (/^0[789]\d{9}$/.test(d)) return "234" + d.slice(1);
  if (/^[789][01]\d{8}$/.test(d)) return "234" + d;
  return null;
}
export const showPhone = (raw) => { const n = waNumber(raw); return !n ? String(raw || "").trim() : n.startsWith("234") && n.length === 13 ? `+234 ${n.slice(3, 6)} ${n.slice(6, 9)} ${n.slice(9)}` : `+${n}`; };
// The number on the application, or the one they gave as an answer to a "phone / WhatsApp" question.
export function applicantPhone(a, course) {
  if (!a) return "";
  if (String(a.phone || "").replace(/\D/g, "").length >= 7) return String(a.phone).trim();
  const i = (course?.applicationQuestions || []).findIndex((q) => /phone|whats\s?app/i.test(String(q?.label ?? q)));
  const v = i >= 0 ? (a.answers || [])[i] : ""; return typeof v === "string" && v.replace(/\D/g, "").length >= 7 ? v.trim() : "";
}
// Students have no phone of their own on file: it comes from their application (newest one that has a number).
export function studentPhone(student, applicants, courses) {
  const mail = String(student?.email || "").toLowerCase();
  for (const a of [...(applicants || [])].reverse()) if (a.studentRef === student?.id || String(a.email || "").toLowerCase() === mail) { const p = applicantPhone(a, (courses || []).find((c) => c.id === a.courseId)); if (p) return p; }
  return "";
}

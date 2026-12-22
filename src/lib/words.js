// "in review" -> "In review". Labels are written as sentences, never in capitals.
export const sent = (v) => { const s = String(v ?? ""); return s.charAt(0).toUpperCase() + s.slice(1); };
// "GET A JOB OPPORTUNITY" -> "Get a job opportunity" (only for showing; the saved name is not touched).
const KEEP = new Set(["AI", "CV", "PDF", "VA", "FJ", "SOP"]);
export const tidyCase = (v) => { const s = String(v ?? "").trim(); if (s !== s.toUpperCase()) return sent(s); return sent(s.split(/\s+/).map((w) => KEEP.has(w) ? w : w.toLowerCase()).join(" ")); };

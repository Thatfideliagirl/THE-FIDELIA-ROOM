// "in review" -> "In review". Labels are written as sentences, never in capitals.
export const sent = (v) => { const s = String(v ?? ""); return s.charAt(0).toUpperCase() + s.slice(1); };

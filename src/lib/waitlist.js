import { supabase } from "./supabaseClient.js";

// A waitlist is a small form she designs. Its definition lives in one flexible
// field (so new options never need a database change); the people who fill it
// in are stored separately and only she can read them.
const defOut = (row) => ({ id: row.id, createdAt: row.created_at, ...(row.data || {}) });

export async function fetchWaitlists() {
  const { data, error } = await supabase.from("waitlists").select("*").order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []).map(defOut);
}
export async function saveWaitlist(w) {
  const { id, createdAt, ...rest } = w;
  const { error } = await supabase.from("waitlists").upsert({ id, data: rest, updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) throw error;
}
export async function deleteWaitlist(id) {
  const { error } = await supabase.from("waitlists").delete().eq("id", id);
  if (error) throw error;
}
// Attendance marks share the same store but are read by the Attendance page only; `days` = just the recent ones (for the bell).
export async function fetchWaitlistEntries({ days = 0 } = {}) {
  // The database hands over at most 1,000 rows at a time, so keep asking until they have all come.
  const all = new Map();
  for (let from = 0; ; from += 1000) {
    let ask = supabase.from("waitlist_entries").select("*").not("waitlist_id", "like", "class--%"); if (days) ask = ask.gte("created_at", new Date(Date.now() - days * 86400000).toISOString());
    const { data, error } = await ask.order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    for (const row of data || []) all.set(row.id, row);
    if ((data || []).length < 1000) return [...all.values()];
  }
}
export async function deleteWaitlistEntry(id) {
  const { error } = await supabase.from("waitlist_entries").delete().eq("id", id);
  if (error) throw error;
}
const REASONS = {
  closed: "This waitlist isn't open right now.",
  name: "Please enter your name.",
  email: "Please enter a valid email address.",
};
export async function submitWaitlist({ waitlistId, name, email, answers }) {
  const { data, error } = await supabase.rpc("submit_waitlist", { p_waitlist_id: waitlistId, p_name: name, p_email: email, p_answers: answers });
  if (error) { console.error("submit_waitlist failed", error); return { ok: false, message: "We couldn't save that right now. Please try again in a moment." }; }
  if (data?.ok) return { ok: true, already: !!data.already };
  return { ok: false, message: REASONS[data?.reason] || "Something went wrong. Please try again." };
}
export const waitlistLink = (id) => `${window.location.origin}/?waitlist=${id}`;
export const FIELD_TYPES = [
  { value: "short", label: "Short answer" }, { value: "paragraph", label: "Paragraph" }, { value: "phone", label: "Phone number" },
  { value: "dropdown", label: "Dropdown" }, { value: "choice", label: "Multiple choice (pick one)" }, { value: "checkboxes", label: "Checkboxes (pick several)" },
];
export const hasOptions = (t) => t === "dropdown" || t === "choice" || t === "checkboxes";

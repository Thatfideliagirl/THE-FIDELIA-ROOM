import { supabase } from "./supabaseClient.js";
import { fetchWaitlists } from "./waitlist.js";

// Testimonial forms are kept in the same private "forms" store as the waitlists (kind: "testimonial"):
// visitors can only send one in, and only Fidelia can read what was sent. So no database change.
export const isTestimonialForm = (w) => w?.kind === "testimonial";
export const testimonialLink = (id) => `${window.location.origin}/?testimonial=${id}`;
export const fetchTestimonialForms = async () => (await fetchWaitlists()).filter(isTestimonialForm).map(upToDate).reverse();
export async function fetchTestimonialForm(id) {
  const { data, error } = await supabase.from("waitlists").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data && isTestimonialForm(data.data) ? upToDate({ id: data.id, ...data.data }) : null;
}
export const safeUrl = (u) => { const s = String(u || "").trim(); if (!s) return ""; const full = /^https?:\/\//i.test(s) ? s : /^[a-z][a-z\d+.-]*:/i.test(s) ? "" : `https://${s}`; try { return new URL(full).hostname.includes(".") ? full : ""; } catch { return ""; } };
const slug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
export const newFormId = (name) => `${slug(name) || "form"}-${Math.random().toString(36).slice(2, 7)}`;
const f = (label, type = "paragraph", more = {}) => ({ id: "f" + Math.random().toString(36).slice(2, 9), label, type, required: false, options: [], ...more });

// Fidelia's Instagram page: where clients go to see her other work.
export const MY_WORK = "https://www.instagram.com/va_wey_dey_pamper";
const WORK = { submitLabel: "Submit and see my work", buttonLabel: "See my work on Instagram", buttonUrl: MY_WORK, autoGo: true, showCourses: false };
const OLD_THANKS = ["I'm grateful you took the time. If you ever need anything on the website, just message me.", "I'm grateful you took the time."];
// A client form made before the Instagram button existed, and never edited, gets it too. Anything she changed herself is left alone.
export const upToDate = (form) => form && form.who !== "student" && form.autoGo === undefined && form.buttonUrl === "https://www.fjroom.com" && OLD_THANKS.includes(form.thanks) ? { ...form, ...WORK, thanks: FORM_KINDS[form.who].make(form.name).thanks, credit: FORM_KINDS[form.who].make(form.name).credit } : form;

// What a new form starts with. Everything can be changed afterwards.
export const FORM_KINDS = {
  website: { label: "A website client", nameLabel: "Which client or website?", placeholder: "Zion Bakery", make: (name) => ({
    title: name ? `How was it working with me on the ${name.replace(/^the\s+/i, "").replace(/\s+website$/i, "")} website?` : "How was it working with me?", intro: "A few honest words from you would mean a lot. It takes about three minutes.",
    fields: [f("In your own words, how was it working with me?", "paragraph", { required: true, main: true }), f("What is better now that you have the website?"), f("Would you recommend me to someone who needs a website?", "choice", { options: ["Yes, definitely", "Maybe", "Not really"] })],
    thanks: "It meant a lot that you trusted me with your website. Working with you was a real joy, and I will keep your words close.\n\nCome and see some of the other things I have made.", credit: "Website by FJ", ...WORK }) },
  student: { label: "My students", nameLabel: "Which class or group?", placeholder: "Blueprint graduates", make: () => ({
    title: "How was your time in FJ Room?", intro: "Tell us how it really was. It takes about three minutes.",
    fields: [f("In your own words, how was the class for you?", "paragraph", { required: true, main: true }), f("What can you do now that you couldn't do before?"), f("What would you tell someone who is thinking of joining?")],
    thanks: "Your words help the next person decide to start. Thank you for being part of the Room.", credit: "FJ Room, by Fidelia Joseph", buttonLabel: "Visit FJ Room", buttonUrl: "https://www.fjroom.com", showCourses: true }) },
  other: { label: "Someone else", nameLabel: "What is it for?", placeholder: "Speaking at the summit", make: (name) => ({
    title: name ? `How was it? ${name}` : "How was it working with me?", intro: "A few honest words from you would mean a lot. It takes about two minutes.",
    fields: [f("In your own words, how was it?", "paragraph", { required: true, main: true }), f("What stood out to you?")],
    thanks: "Working with you was a real joy, and I will keep your words close.\n\nCome and see some of the other things I have made.", credit: "By FJ", ...WORK }) },
};
// `last` = the newest form of the same sort: what people see after sending is carried over, so it is set only once.
export function makeForm(kind, name, last = null) { const n = String(name || "").trim(); const keep = last ? { thanks: last.thanks, credit: last.credit, buttonLabel: last.buttonLabel, buttonUrl: last.buttonUrl, showCourses: last.showCourses, submitLabel: last.submitLabel, autoGo: last.autoGo } : {}; return { id: newFormId(n), kind: "testimonial", who: kind, name: n, active: true, showOnLanding: false, askPhoto: true, askRating: true, ...FORM_KINDS[kind].make(n), ...keep }; }
export function copyForm(form, name) { const n = String(name || "").trim(); const { createdAt, ...rest } = form; const old = String(form.name || "").trim(); return { ...rest, id: newFormId(n), name: n, active: true, title: old && form.title.includes(old.replace(/\s+website$/i, "")) ? form.title.replace(old.replace(/\s+website$/i, ""), n.replace(/\s+website$/i, "")) : form.title }; }
// One reply, however it was sent, in the shape the screens use.
export function readReply(e) { const a = e.answers || {}; const items = a.items || []; const main = items.find((i) => i.main) || items[0]; return { id: e.id, formId: e.waitlist_id, name: String(e.name || "").trim(), email: e.email, at: e.created_at, rating: Number(a.rating) || 0, photo: /\/storage\/v1\/object\/public\/uploads\//.test(a.photo || "") ? safeUrl(a.photo) : "", allow: a.allow !== false, quote: String(a.quote || main?.a || ""), others: items.filter((i) => i !== main && i.a) }; }

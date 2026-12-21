import { supabase } from "./supabaseClient.js";
import { uploadFile } from "./storage.js";
import { compressImage } from "./imageCompress.js";

// ---- Prices. A course's fee is typed by hand ("₦50,000", "N50000", "$40") so
// the number is read out of the text, and results are written back in the same style.
export function parsePrice(text) {
  const n = parseFloat(String(text || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}
export function formatLikePrice(priceText, amount) {
  const prefix = (String(priceText || "").match(/^[^0-9]*/) || [""])[0].trim();
  const rounded = Math.round(amount * 100) / 100;
  const body = rounded.toLocaleString("en-NG", { minimumFractionDigits: rounded % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return `${prefix}${body}`;
}
export function discountedPrice(priceText, percent) {
  const n = parsePrice(priceText);
  if (n == null) return null;
  return Math.round(n * (100 - percent)) / 100;
}

// ---- A coupon typed on the application form travels with the application as one
// extra answer ("COUPON:MAV20"), so no database change is needed. The payment page
// finds it, fills the box and checks it for real.
export const COUPON_ANSWER_PREFIX = "COUPON:";
export function couponFromAnswers(answers) {
  const hit = (answers || []).find((a) => typeof a === "string" && a.startsWith(COUPON_ANSWER_PREFIX));
  return hit ? hit.slice(COUPON_ANSWER_PREFIX.length).trim().toUpperCase() : "";
}

// Someone who came in through a coupon -- a coupon course, a code typed on the form, or a
// coupon that already covered the whole fee -- should never be shown "pay" wording.
// When Fidelia reviews an application she picks which email to send; the pick is kept as a
// marker in the application's answers so the student's own screens match that email.
export const ROUTE_COUPON = "ROUTE:COUPON";
export const ROUTE_PAYMENT = "ROUTE:PAYMENT";
export function routeOf(answers) {
  const list = answers || [];
  if (list.includes(ROUTE_COUPON)) return "coupon";
  if (list.includes(ROUTE_PAYMENT)) return "payment";
  return null;
}
// Quietly records that the student opened their "you've been reviewed" page (needs the small
// supabase-opened-tracking.sql to have been run; until then this just does nothing).
export async function markApplicationOpened(id) {
  try { await supabase.rpc("mark_application_opened", { p_applicant_id: id }); } catch { /* not set up yet -- fine */ }
}

// ---- Near-miss codes. People often type the letter O for the digit 0 (or I for 1 ...). When
// exactly one of Fidelia's coupons matches once those look-alikes are treated as the same,
// we know which coupon they meant, and the coupon email carries the correct code.
export const FIXCODE_PREFIX = "FIXCODE:";
export function fixCodeFromAnswers(answers) {
  const hit = (answers || []).find((a) => typeof a === "string" && a.startsWith(FIXCODE_PREFIX));
  return hit ? hit.slice(FIXCODE_PREFIX.length).trim().toUpperCase() : "";
}
// The code the student's own screens should use: the corrected one if Fidelia fixed it, else what they typed.
export function codeToUse(answers) { return fixCodeFromAnswers(answers) || couponFromAnswers(answers); }
const LOOKALIKE = { O: "0", I: "1", L: "1", S: "5", B: "8", Z: "2" };
export function normalizeCode(c) {
  return String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").split("").map((ch) => LOOKALIKE[ch] || ch).join("");
}
// Why a coupon can't be used for this course right now ("" = it can).
export function couponProblem(c, courseId) {
  if (!c.active) return "it is switched off";
  if (c.expires_at && new Date(c.expires_at) < new Date()) return "it has expired";
  if (c.max_uses && c.uses >= c.max_uses) return "it has been used up";
  if ((c.course_ids || []).length && !c.course_ids.includes(courseId)) return "it isn't for this course";
  return "";
}
// Works out what an applicant's typed code means. Returns null when they typed nothing.
// { typed, code (the real coupon code), corrected, valid, percent, reason }
export function interpretCode(answers, courseId, coupons) {
  const typed = couponFromAnswers(answers);
  const fixed = fixCodeFromAnswers(answers);
  if (!typed && !fixed) return null;
  const want = fixed || typed;
  let c = coupons.find((x) => String(x.code).toUpperCase() === want);
  let corrected = !!fixed && fixed !== typed;
  if (!c) {
    const near = coupons.filter((x) => normalizeCode(x.code) === normalizeCode(want));
    if (near.length === 1) { c = near[0]; corrected = true; }
    else return { typed, code: "", corrected: false, valid: false, reason: near.length > 1 ? "it matches more than one of your coupons" : "that code isn't in your coupon list" };
  }
  const problem = couponProblem(c, courseId);
  if (problem) return { typed, code: String(c.code).toUpperCase(), corrected, valid: false, reason: problem };
  return { typed, code: String(c.code).toUpperCase(), corrected, valid: true, percent: Number(c.percent) };
}

export function isCouponApplicant(a, course) {
  if (a?.discountPercent === 100) return true;
  const r = routeOf(a?.answers);
  if (r === "coupon") return true;
  if (r === "payment") return false;
  return !!(course?.couponCourse || couponFromAnswers(a?.answers));
}

// ---- Coupons, as a student sees them: ask "is this code OK for my course?" and
// get back yes/no (never the list of codes).
const COUPON_REASONS = {
  not_found: "That coupon code isn't correct.",
  empty: "Type a coupon code first.",
  expired: "That coupon has expired.",
  used_up: "That coupon has been fully used.",
  wrong_course: "That coupon isn't valid for this course.",
};
export async function checkCoupon(code, courseId) {
  const { data, error } = await supabase.rpc("check_coupon", { p_code: code, p_course_id: courseId });
  if (error) { console.error("check_coupon failed", error); return { valid: false, message: "We couldn't check that right now — please try again in a moment." }; }
  if (data?.valid) return { valid: true, percent: data.percent, code: data.code };
  return { valid: false, message: COUPON_REASONS[data?.reason] || COUPON_REASONS.not_found };
}

// ---- Receipts: a picture (shrunk) or a PDF, kept in the normal upload storage.
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
export async function uploadReceipt(file) {
  if (!file) throw new Error("no file");
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
  const isImage = file.type?.startsWith("image/");
  if (!isPdf && !isImage) throw new Error("type");
  if (file.size > MAX_RECEIPT_BYTES) throw new Error("size");
  return uploadFile(isImage ? await compressImage(file, { maxDim: 1800, quality: 0.88 }) : file);
}
const PROOF_REASONS = {
  not_yours: "We couldn't find this application on your account.",
  wrong_status: "This application isn't waiting for payment any more — refresh the page.",
  receipt_required: "Please upload your receipt first.",
  coupon_not_found: COUPON_REASONS.not_found, coupon_expired: COUPON_REASONS.expired,
  coupon_used_up: COUPON_REASONS.used_up, coupon_wrong_course: COUPON_REASONS.wrong_course,
};
export async function submitPaymentProof({ applicantId, coupon, receiptUrl, receiptName }) {
  const { data, error } = await supabase.rpc("submit_payment_proof", { p_applicant_id: applicantId, p_coupon: coupon || null, p_receipt_url: receiptUrl || null, p_receipt_name: receiptName || null });
  if (error) { console.error("submit_payment_proof failed", error); return { ok: false, message: "We couldn't save that right now. Please try again in a moment." }; }
  if (data?.ok) return { ok: true, amount: data.amount, percent: data.percent, free: !!data.free };
  return { ok: false, message: PROOF_REASONS[data?.reason] || "Something went wrong. Please try again." };
}

// ---- Admin: her private coupon list (readable only by her login).
export async function fetchCoupons() {
  const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}
export async function saveCoupon(c) {
  const row = {
    code: c.code, percent: c.percent, owner_name: c.owner_name || null, owner_student_id: c.owner_student_id || null,
    course_ids: c.course_ids || [], expires_at: c.expires_at || null, max_uses: c.max_uses || null, active: !!c.active,
  };
  const { error } = await supabase.from("coupons").upsert(row, { onConflict: "code" });
  if (error) throw error;
}
export async function setCouponActive(code, active) {
  const { error } = await supabase.from("coupons").update({ active }).eq("code", code);
  if (error) throw error;
}
export async function deleteCoupon(code) {
  const { error } = await supabase.from("coupons").delete().eq("code", code);
  if (error) throw error;
}

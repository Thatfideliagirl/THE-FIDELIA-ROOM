// Sending by hand from Fidelia's own Gmail, for when the automatic service has hit its daily limit.
// Uses the very same wording as the automatic email (her own saved wording, or the default),
// turned into plain text, with the code / fee / links the automatic email adds as boxes.
import { EMAIL_DEFAULTS, fillTemplate, fillTemplatePlain, firstName } from "./emailDefaults.js";

export function htmlToPlain(html) {
  const s = String(html || "")
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, u, t) => { const w = t.replace(/<[^>]*>/g, "").trim(); return w && w !== u ? `${w} (${u.replace(/^mailto:/i, "")})` : u; })
    .replace(/<li\b[^>]*>/gi, "\n• ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h1|h2|h3|h4|div|ul|ol|blockquote)>/gi, "\n\n").replace(/<[^>]*>/g, "");
  return s.replace(/&nbsp;/g, " ").replace(/&#0?39;|&#x27;|&apos;|&rsquo;/gi, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
const uses = (body, token) => new RegExp(`\\{\\{\\s*${token}\\s*\\}\\}`).test(body || "");

// kind: "welcome" | "acceptance" | "acceptance-coupon" | "application-reviewed" | "application-reviewed-coupon"
export function manualEmail(kind, { name, courseName, accessCode, price, couponCode, loginUrl }, brand = {}) {
  const custom = (brand.emailTemplates || {})[kind] || {};
  const vars = { name: firstName(name), courseName, accessCode, price, couponCode, loginUrl };
  const subject = custom.subject ? fillTemplatePlain(custom.subject, vars) : EMAIL_DEFAULTS[kind].subject(vars);
  const parts = [htmlToPlain(custom.body ? fillTemplate(custom.body, vars) : EMAIL_DEFAULTS[kind].body(vars))];
  if (kind === "welcome") {
    // Nothing to add: the automatic one has no code, fee or button either.
  } else if (kind.startsWith("acceptance")) {
    if (!uses(custom.body, "accessCode")) parts.push(`YOUR ACCESS CODE: ${accessCode}`);
    parts.push(`Sign in here: ${loginUrl}`);
  } else if (kind === "application-reviewed-coupon") {
    if (couponCode && !uses(custom.body, "couponCode")) parts.push(`YOUR COUPON CODE: ${couponCode}`);
    parts.push(`Sign in here to confirm your place: ${loginUrl}`);
  } else {
    if (price && !uses(custom.body, "price")) parts.push(`TRAINING FEE: ${price}`);
    if (brand.paymentDetails) parts.push(`PAYMENT DETAILS\n${String(brand.paymentDetails).trim()}`);
    parts.push(`Sign in here to upload your receipt: ${loginUrl}`);
  }
  const files = (custom.files || []).filter((f) => /^https?:/i.test(f?.url || ""));
  if (files.length) parts.push(`FILES FOR YOU\n${files.map((f) => `${f.name}: ${f.url}`).join("\n")}`);
  return { subject, text: parts.filter(Boolean).join("\n\n") };
}

const enc = encodeURIComponent;
export const deviceKind = () => { const ua = typeof navigator === "undefined" ? "" : navigator.userAgent || ""; return /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "computer"; };
// Where the prepared email opens. The first one is the best choice for the device.
export function openLinks({ email, subject, text }, device = deviceKind()) {
  const body = text.replace(/\n/g, "\r\n");
  const web = { label: "Open in Gmail", href: `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(email)}&su=${enc(subject)}&body=${enc(body)}` };
  const mail = { label: device === "computer" ? "Other mail app" : "Mail app", href: `mailto:${enc(email).replace(/%40/g, "@")}?subject=${enc(subject)}&body=${enc(body)}` };
  if (device === "ios") return [{ label: "Open in Gmail", href: `googlegmail:///co?to=${enc(email)}&subject=${enc(subject)}&body=${enc(body)}` }, mail];
  if (device === "android") return [{ label: "Open my email", href: mail.href }];
  return [web];
}

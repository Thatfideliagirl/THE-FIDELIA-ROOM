// Sends through Resend's REST API, server-side only -- unlike EmailJS's
// public key (safe to ship in the browser by design), Resend's key must
// never reach the client, so this exists purely to keep it there. The
// frontend (src/lib/email.js) calls this same-origin endpoint instead of
// an email provider directly.
//
// Both env vars are read fresh on every request, so setting them in
// Vercel just needs a redeploy (any new push, or "Redeploy" in the
// Vercel dashboard) to take effect -- no code change required here.
import { EMAIL_DEFAULTS, fillTemplate, fillTemplatePlain, firstName } from "../src/lib/emailDefaults.js";

const FROM = process.env.RESEND_FROM; // e.g. "FJ Room <hello@fjroom.com>" -- must match a verified Resend domain
const RESEND_API_KEY = process.env.RESEND_API_KEY;
// Where "a student did something" notifications go -- already the public
// brand contact address used as the app's own default elsewhere, so this
// isn't a new secret, just a sensible fallback. Override by setting
// ADMIN_NOTIFY_EMAIL in Vercel if that address ever changes.
const ADMIN_EMAIL = process.env.ADMIN_NOTIFY_EMAIL || "fjroomm@gmail.com";
// A fixed, unhashed path in /public (copied from the real logo asset) so
// this still resolves after every future rebuild, unlike the hashed
// filename Vite gives the same image inside the app bundle.
const LOGO_URL = "https://www.fjroom.com/logo-email.png";
const SITE_URL = "https://fjroom.com";
// Same values the client already builds with (VITE_-prefixed because Vite
// needs that prefix to inline them into the browser bundle) -- Vercel hands
// every env var to a serverless function regardless of its prefix, so this
// reads the exact same Supabase project with no separate var to set.
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;

// An admin-written template override and her payment details both live on
// the same flexible `brand` settings blob the admin's own branding/ID-card
// templates already live on, so neither needed a migration. Read with the
// public anon key, same as the brand colors/logo every visitor's browser
// already fetches on page load.
async function fetchBrand() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return {};
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?id=eq.main&select=brand`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    const rows = await r.json();
    return rows?.[0]?.brand || {};
  } catch (e) {
    console.error("fetchBrand failed", e);
    return {};
  }
}

// task-decided/quickcheck-decided fan out into an approved and a rejected
// template -- simpler for a non-technical editor to write two plain
// versions than one template with a condition inside it.
function resolveTemplateKey(kind, approved) {
  if (EMAIL_DEFAULTS[kind]) return kind;
  if (kind === "task-decided") return approved ? "task-approved" : "task-rejected";
  if (kind === "quickcheck-decided") return approved ? "quickcheck-approved" : "quickcheck-rejected";
  return null;
}

const BRAND = { bg: "#FAF6EC", accent: "#1C6FA0", ink: "#262019", muted: "#71675A" };

function wrap(bodyHtml) {
  return `<div style="background:${BRAND.bg};padding:32px 16px;font-family:Georgia,'Times New Roman',serif;color:${BRAND.ink};">
    <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:40px 32px;">
      <img src="${LOGO_URL}" alt="FJ Room" width="48" style="display:block;margin:0 0 20px;" />
      ${bodyHtml}
      <div style="margin-top:32px;padding-top:20px;border-top:1px solid #F0E7D6;font-size:12px;color:${BRAND.muted};">This is more than learning. This is your growth room.</div>
    </div>
  </div>`;
}

function button(label, url) {
  return `<a href="${url}" style="display:inline-block;background:${BRAND.accent};color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-size:14px;font-weight:700;">${label}</a>`;
}
// The coupon the student should use to confirm their place (the real code, even if they typed it slightly wrong).
function couponCodeBox(code) {
  return `<div style="border:1.5px dashed #E7DEC9;border-radius:12px;padding:18px;text-align:center;margin:0 0 24px;">
    <div style="font-size:11px;letter-spacing:.08em;color:${BRAND.muted};margin-bottom:6px;">YOUR COUPON CODE</div>
    <div style="font-size:22px;font-weight:700;color:${BRAND.accent};letter-spacing:.04em;">${escapeHtml(code)}</div>
  </div>`;
}
function accessCodeBox(code) {
  return `<div style="border:1.5px dashed #E7DEC9;border-radius:12px;padding:18px;text-align:center;margin:0 0 24px;">
    <div style="font-size:11px;letter-spacing:.08em;color:${BRAND.muted};margin-bottom:6px;">ACCESS CODE</div>
    <div style="font-size:22px;font-weight:700;color:${BRAND.accent};letter-spacing:.04em;">${code}</div>
  </div>`;
}
// A one-line "closes <date>" note -- deliberately NOT the task's full
// instructions or a student's full submission text. These notification
// emails are meant to be a quick nudge back into the app, not a substitute
// for actually opening it: she still wants to click through to review and
// grade a submission, not read the whole thing from her inbox.
function deadlineLine(text) {
  if (!text) return "";
  return `<div style="margin:0 0 18px;font-size:13px;color:${BRAND.muted};">Closes ${text}</div>`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// Fee + her own typed payment details, shown as one fixed box -- same
// reasoning as the access-code box: a real account number is exactly the
// kind of thing that should never depend on her remembering to keep a
// {{token}} in the prose, so it always shows regardless of what she writes
// around it.
function paymentBox(price, details) {
  if (!price && !details) return `<div style="border:1.5px dashed #E7DEC9;border-radius:12px;padding:18px;margin:0 0 24px;font-size:14px;line-height:1.6;color:${BRAND.ink};">We'll share the payment details with you shortly. If you need them sooner, just reply to this email.</div>`;
  return `<div style="border:1.5px dashed #E7DEC9;border-radius:12px;padding:18px;margin:0 0 24px;">
    ${price ? `<div style="font-size:11px;letter-spacing:.08em;color:${BRAND.muted};margin-bottom:4px;">TRAINING FEE</div><div style="font-size:20px;font-weight:700;color:${BRAND.accent};margin-bottom:14px;">${escapeHtml(price)}</div>` : ""}
    ${details ? `<div style="font-size:11px;letter-spacing:.08em;color:${BRAND.muted};margin-bottom:4px;">PAYMENT DETAILS</div><div style="font-size:14px;line-height:1.6;color:${BRAND.ink};white-space:pre-wrap;">${escapeHtml(details)}</div>` : ""}
  </div>`;
}
function socialsRow(brand) {
  const links = [];
  const url = (u) => (/^https?:\/\//i.test(u) ? u : "https://" + u);
  if (brand.instagram) links.push(["Instagram", `https://instagram.com/${brand.instagram}`]);
  if (brand.linkedin) links.push(["LinkedIn", url(brand.linkedin.trim())]);
  if (brand.twitter) links.push(["Twitter / X", `https://x.com/${brand.twitter}`]);
  if (brand.whatsapp) links.push(["WhatsApp", `https://wa.me/${brand.whatsapp}`]);
  if (brand.email) links.push(["Email", `mailto:${brand.email}`]);
  if (!links.length) return "";
  return `<div style="font-size:14px;line-height:2;">Find me here:<br>${links.map(([l, u]) => `<a href="${escapeHtml(u)}" style="color:${BRAND.accent};font-weight:700;text-decoration:none;">${l}</a>`).join(" &nbsp;·&nbsp; ")}</div>`;
}
// Download buttons for any files she attached to this template (e.g. the
// handbook), added to the bottom of every email that has them.
function filesBox(files) {
  const list = (Array.isArray(files) ? files : []).filter((x) => x && typeof x.url === "string" && /^https?:\/\//i.test(x.url));
  if (!list.length) return "";
  return `<div style="margin-top:22px;padding-top:18px;border-top:1px solid #F0E7D6;"><div style="font-size:11px;letter-spacing:.08em;color:${BRAND.muted};margin-bottom:10px;">FILES FOR YOU</div>${list.map((x) => `<div style="margin:0 0 8px;"><a href="${escapeHtml(x.url)}" style="display:inline-block;border:1.5px solid ${BRAND.accent};color:${BRAND.accent};text-decoration:none;padding:9px 18px;border-radius:999px;font-size:14px;font-weight:700;">Download: ${escapeHtml(String(x.name || "file").slice(0, 80))}</a></div>`).join("")}</div>`;
}
// The structural bits every template of a given kind needs -- never part of
// the admin's editable text (see emailDefaults.js), so rewriting the
// message can't delete the one thing that actually shows the access code
// or the button that actually links anywhere.
function extra(templateKey, vars) {
  if (templateKey === "application-reviewed") return paymentBox(vars.price, vars.paymentDetails) + `<div style="margin:0 0 4px;">${button("Open your payment page", vars.loginUrl || SITE_URL)}</div><div style="margin:10px 0 0;font-size:13px;line-height:1.6;color:${BRAND.muted};">Sign in to see your amount, add a coupon code if you have one, and upload your receipt after paying.</div>`;
  if (templateKey === "application-reviewed-coupon") return (vars.couponCode ? couponCodeBox(vars.couponCode) : "") + `<div style="margin:0 0 4px;">${button("Open your enrolment page", vars.loginUrl || SITE_URL)}</div>`;
  if (templateKey === "quickcheck-reassigned" || templateKey === "quickcheck-attempts-approved") return button("Open the quick check", vars.loginUrl || SITE_URL);
  if (templateKey === "quickcheck-attempts-requested") return button("Review the request", SITE_URL);
  if (templateKey === "acceptance" || templateKey === "acceptance-coupon") return accessCodeBox(vars.accessCode) + (vars.loginUrl ? button("Sign in to FJ Room", vars.loginUrl) : "");
  if (templateKey === "task-assigned") return deadlineLine(vars.deadlineText) + button("View the task", vars.loginUrl || SITE_URL);
  if (templateKey === "task-submitted" || templateKey === "quickcheck-submitted") return button("Review it", SITE_URL);
  if (templateKey === "task-approved" || templateKey === "quickcheck-approved") return button("Continue", vars.loginUrl || SITE_URL);
  if (templateKey === "task-rejected" || templateKey === "quickcheck-rejected") return button("Revise it", vars.loginUrl || SITE_URL);
  if (templateKey === "message-to-admin") return button("Open chat", SITE_URL);
  if (templateKey === "message-to-student") return button("View message", vars.loginUrl || SITE_URL);
  if (templateKey === "community-tagged") return button("View it", vars.loginUrl || SITE_URL);
  if (templateKey === "task-deadline-reminder") return deadlineLine(vars.deadlineText) + button("View the task", vars.loginUrl || SITE_URL);
  if (templateKey === "notice-posted") return button("Open the Notice Board", vars.loginUrl || SITE_URL);
  if (templateKey === "meeting-reminder") return button("Open Virtual Meetings", vars.loginUrl || SITE_URL);
  if (templateKey === "free-resource-thanks") return `<div style="margin:0 0 22px;">${button("Visit the Free Resource Lab", SITE_URL + "/?library=1")}</div>${vars.socialsHtml || ""}<div style="margin-top:22px;font-size:12px;color:${BRAND.muted};">You're getting this one-time note because you took a free resource on fjroom.com.</div>`;
  return "";
}

// The actual "build one email and send it through Resend" logic, pulled
// out of the HTTP handler below so the scheduled deadline-reminder job
// (api/send-deadline-reminders.js) can call it directly -- a plain function
// call within the same serverless bundle, not a second HTTP round trip --
// and so both paths share one template/customization system instead of two.
export async function sendTemplatedEmail({ kind, email, name, courseName, accessCode, loginUrl, taskTitle, moduleTitle, studentName, itemTitle, approved, deadlineText, fromName, price, paymentDetails, couponCode, noticeText, meetingTitle, meetingTime, resourceTitle }) {
  if (!RESEND_API_KEY || !FROM) return { skipped: true, reason: "Email not configured yet" };
  if (!kind) return { error: "Missing kind", status: 400 };

  const templateKey = resolveTemplateKey(kind, approved);
  if (!templateKey) return { error: "Unknown kind: " + kind, status: 400 };

  // These kinds always go to the admin, not whatever the caller passed as
  // email -- there's no student-chosen address to trust here anyway, and
  // routing them this way means a caller can never accidentally send an
  // admin alert to a student.
  const notifiesAdmin = kind === "task-submitted" || kind === "quickcheck-submitted" || kind === "message-to-admin" || kind === "quickcheck-attempts-requested";
  const to = notifiesAdmin ? ADMIN_EMAIL : email;
  if (!to) return { error: "Missing email", status: 400 };

  // task-decided/quickcheck-decided send one shared "itemTitle" field --
  // filled into whichever of taskTitle/moduleTitle this template actually
  // uses, so the same payload works for either outcome template.
  // "name" is shortened to a first name once, here -- EMAIL_DEFAULTS below
  // also calls firstName() on it (harmless on an already-short name), but a
  // custom {{name}} template has no such step of its own, so this is what
  // makes {{name}} resolve to "Amaka" rather than "Amaka Obi" either way.
  const brand = await fetchBrand();
  const custom = (brand.emailTemplates || {})[templateKey];
  // A paused template is a deliberate, reversible no-send -- not an error,
  // so this returns cleanly rather than failing the caller (a student
  // submitting a task doesn't need to know or care that her admin-notify
  // email happens to be paused right now).
  if (custom?.muted) return { ok: true, skipped: true, reason: "This email is currently paused" };
  const vars = { name: firstName(name), studentName, courseName, accessCode, loginUrl, taskTitle: taskTitle || itemTitle, moduleTitle: moduleTitle || itemTitle, deadlineText, fromName, price, couponCode, paymentDetails: brand.paymentDetails, noticeText, meetingTitle, meetingTime, resourceTitle };
  // Her contact links (set in Branding), turned into a row of links for the
  // free-resource thank-you.
  vars.socialsHtml = socialsRow(brand);
  // If she has already typed her own links into the wording, don't add the automatic row on top (it would show everything twice).
  if (templateKey === "free-resource-thanks" && custom?.body && /(instagram\.com|linkedin\.com|twitter\.com|x\.com\/|wa\.me)/i.test(custom.body)) vars.socialsHtml = "";
  const defaults = EMAIL_DEFAULTS[templateKey];
  const subject = custom?.subject ? fillTemplatePlain(custom.subject, vars) : defaults.subject(vars);
  const messageHtml = custom?.body ? fillTemplate(custom.body, vars) : defaults.body(vars);
  // The payment box under the message already shows the fee. If her own wording
  // also writes the fee with {{price}}, drop it from the box so it appears once.
  let boxVars = templateKey === "application-reviewed" && custom?.body && /\{\{\s*price\s*\}\}/.test(custom.body) ? { ...vars, price: "" } : vars;
  // Same for the coupon code: if her own wording already writes {{couponCode}}, don't show it twice.
  if (templateKey === "application-reviewed-coupon" && custom?.body && /\{\{\s*couponCode\s*\}\}/.test(custom.body)) boxVars = { ...vars, couponCode: "" };
  const html = wrap(messageHtml + extra(templateKey, boxVars) + filesBox(custom?.files));

  // She wants a quiet copy of her own when an application comes in, same as
  // the old EmailJS setup used to send her -- a BCC, not a second email, so
  // it never shows the applicant another recipient.
  const bcc = (["welcome", "acceptance", "application-reviewed", "acceptance-coupon", "application-reviewed-coupon"].includes(templateKey)) && String(to).toLowerCase() !== ADMIN_EMAIL.toLowerCase() ? [ADMIN_EMAIL] : undefined;

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({ from: FROM, to, ...(bcc && { bcc }), subject, html }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("Resend send failed", r.status, data); return { error: data, status: r.status }; }
    return { ok: true, id: data.id };
  } catch (e) {
    console.error("Resend send error", e);
    return { error: String(e), status: 500 };
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  const result = await sendTemplatedEmail(req.body || {});
  if (result.skipped) { res.status(200).json(result); return; }
  if (result.error) { res.status(result.status || 400).json({ error: result.error }); return; }
  res.status(200).json(result);
}

// Opens a new email already addressed to one person. On a computer that's Gmail's
// "new message" window; on a phone it's the phone's own mail app, because Gmail's
// web link doesn't open the Gmail app there.
export function composeLink(email, { phone = isPhone() } = {}) {
  const to = encodeURIComponent(String(email || "").trim());
  return phone ? `mailto:${to.replace(/%40/g, "@")}` : `https://mail.google.com/mail/?view=cm&fs=1&to=${to}`;
}
function isPhone() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
}
// One new message to several people, all in BCC so nobody sees anyone else's address.
// Very long links get cut off, so past this many the "copy addresses" button is the way.
export const MAX_BCC_LINK = 50;
export function composeManyLink(emails, { phone = isPhone() } = {}) {
  const list = [...new Set((emails || []).map((e) => String(e || "").trim()).filter(Boolean))];
  const bcc = list.map(encodeURIComponent).join(",");
  return phone ? `mailto:?bcc=${bcc.replace(/%40/g, "@")}` : `https://mail.google.com/mail/?view=cm&fs=1&bcc=${bcc}`;
}

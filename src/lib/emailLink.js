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

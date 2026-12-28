// Copies text. Some phones and in-app browsers refuse, so the text is shown for the person to copy by hand instead.
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { window.prompt("Copy this:", text); return false; }
}

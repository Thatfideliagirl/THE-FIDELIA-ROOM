// Light or dark for the inside of the app. Remembered on this device only.
const KEY = "fj-mode";
export const getMode = () => { try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch { return "light"; } };
export function setMode(mode) { document.documentElement.dataset.fjmode = mode; try { localStorage.setItem(KEY, mode); } catch { /* private window: lasts until they leave */ } }
if (typeof document !== "undefined") document.documentElement.dataset.fjmode = getMode();

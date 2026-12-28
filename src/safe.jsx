import React from "react";

// Pages are downloaded the first time they are opened. If the site was updated while someone had it open,
// or their internet dropped, that download fails: try again, then load the newest version of the site once.
const KEY = "fj-reloaded";
const reloadOnce = () => { try { if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60000) return false; sessionStorage.setItem(KEY, String(Date.now())); } catch { return false; } window.location.reload(); return true; };
export const lazyPage = (load) => React.lazy(() => load().catch(() => new Promise((r) => setTimeout(r, 900)).then(load)).catch((e) => { if (reloadOnce()) return new Promise(() => {}); throw e; }));

// If something on a page breaks, only that page says so. The menu and everything else keep working.
export class Safe extends React.Component {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) { console.error("page crashed", e); }
  componentDidUpdate(prev) { if (this.state.bad && prev.page !== this.props.page) this.setState({ bad: false }); }
  render() {
    if (!this.state.bad) return this.props.children;
    return (
      <div role="alert" className="card rounded-2xl p-7" style={{ maxWidth: 520, margin: "40px auto" }}>
        <h1 className="f-display text-[24px] mb-2" style={{ fontWeight: 600 }}>This page didn't open properly</h1>
        <p className="text-[16px] mb-5" style={{ color: "var(--mut)" }}>Nothing you saved is lost. Load the page again. If it still happens, message FJ Room and say which page you were on.</p>
        <button onClick={() => window.location.reload()} className="btn-primary rounded-full px-6 text-[15px]" style={{ minHeight: 48 }}>Load again</button>
      </div>);
  }
}

import { copyText } from "./lib/copy.js";
import React, { useState, useEffect } from "react";
import { CheckCircle2, ArrowLeft, UploadCloud, FileText, X, Ticket, Landmark, Copy, Mail, ShieldCheck, Check } from "lucide-react";
import { LogoMark } from "./components.jsx";
import { GOLD, GOLD_ON_DARK, HERO, BACKDROP, CARD_SHADOW } from "./lib/theme.js";
import { parsePrice, formatLikePrice, discountedPrice, checkCoupon, uploadReceipt, submitPaymentProof, couponFromAnswers, routeOf, codeToUse, markApplicationOpened } from "./lib/payments.js";

// What an applicant sees once they have been marked "reviewed": a clear next
// step (payment), an optional coupon, the amount, where to pay, and a place to
// hand in the receipt. After that, a "we're confirming it" screen.
// Used full-screen after sign-in, and inside the student dashboard for an
// existing student who applied for another course.
export function PaymentPage({ applicant, course, brand, onPaid, onExit, exitLabel = "Sign out", onBack }) {
  const first = (applicant.name || "").split(" ")[0];
  const price = course?.price || "";
  const priceNum = parsePrice(price);
  const [view, setView] = useState(applicant.status === "receipt" ? "received" : "intro"); // intro | pay | received
  // The code to use: the corrected one if Fidelia matched a near-miss, else what they typed on the form.
  const fromForm = codeToUse(applicant.answers);
  const [couponInput, setCouponInput] = useState(applicant.couponCode || fromForm || "");
  const [coupon, setCoupon] = useState(applicant.couponCode && applicant.discountPercent ? { valid: true, code: applicant.couponCode, percent: applicant.discountPercent } : null);
  // Tell Fidelia (once) that they opened their reviewed page.
  useEffect(() => { if (applicant.status === "reviewed") markApplicationOpened(applicant.id); }, [applicant.id]);
  const [couponMsg, setCouponMsg] = useState(""); const [checking, setChecking] = useState(false);
  const [file, setFile] = useState(null); const [preview, setPreview] = useState(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  // A coupon-based course: no fee, no bank details, until a coupon shows there is something to pay.
  // A code typed on the application form also puts them in "coupon" wording -- unless it turns out not to work.
  const [typedBad, setTypedBad] = useState(false);
  const [preChecked, setPreChecked] = useState(!fromForm || !!coupon);
  const route = routeOf(applicant.answers);
  const couponMode = applicant.discountPercent === 100 || (route === "coupon") || (route !== "payment" && (!!course?.couponCourse || (!!fromForm && !typedBad)));
  const percent = coupon?.valid ? coupon.percent : 0;
  const free = percent === 100;
  const hideMoney = couponMode && !coupon;
  const due = priceNum != null ? discountedPrice(price, percent) : null;
  const dueText = due != null ? formatLikePrice(price, due) : null;

  useEffect(() => {
    if (!file || !file.type?.startsWith("image/")) { setPreview(null); return; }
    const u = URL.createObjectURL(file); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  // A code typed on the application form is checked as soon as this page opens, so the wording matches from the first screen.
  useEffect(() => {
    if (preChecked) return;
    let live = true;
    checkCoupon(fromForm, applicant.courseId).then((out) => {
      if (!live) return;
      if (out.valid) { setCoupon(out); setCouponInput(out.code); } else { setTypedBad(true); setCouponMsg(out.message); }
      setPreChecked(true);
    });
    return () => { live = false; };
    // eslint-disable-next-line
  }, []);
  // A code typed on the application form is checked as soon as they reach the payment step.
  useEffect(() => {
    if (view === "pay" && !coupon && fromForm && couponInput === fromForm) applyCoupon();
    // eslint-disable-next-line
  }, [view]);
  async function applyCoupon() {
    if (!couponInput.trim()) { setCouponMsg("Type a coupon code first."); return; }
    setChecking(true); setCouponMsg("");
    const out = await checkCoupon(couponInput.trim(), applicant.courseId);
    setChecking(false);
    if (out.valid) { setCoupon(out); setCouponInput(out.code); setCouponMsg(""); }
    else { setCoupon(null); setCouponMsg(out.message); }
  }
  function removeCoupon() { setCoupon(null); setCouponInput(""); setCouponMsg(""); }
  function pickFile(f) {
    setError("");
    if (!f) return;
    const okType = f.type === "application/pdf" || f.type?.startsWith("image/") || /\.pdf$/i.test(f.name);
    if (!okType) { setError("Please choose a picture (JPG, PNG…) or a PDF."); return; }
    if (f.size > 10 * 1024 * 1024) { setError("That file is too big — 10 MB is the most we can take."); return; }
    setFile(f);
  }
  async function submit() {
    setBusy(true); setError("");
    try {
      let url = null, name = null;
      if (!free) { url = await uploadReceipt(file); name = file.name; }
      const out = await submitPaymentProof({ applicantId: applicant.id, coupon: coupon?.code || "", receiptUrl: url, receiptName: name });
      if (!out.ok) { setError(out.message); return; }
      setResult(out);
      onPaid?.({ id: applicant.id, status: "receipt", couponCode: coupon?.code || null, discountPercent: coupon ? coupon.percent : null, amountDue: out.amount, receiptUrl: url, receiptName: name, receiptAt: new Date().toISOString() });
      setView("received");
    } catch (e) {
      console.error("receipt upload failed", e);
      setError(e?.message === "type" ? "Please choose a picture (JPG, PNG…) or a PDF." : e?.message === "size" ? "That file is too big — 10 MB is the most we can take." : "The upload didn't go through — check your connection and try again.");
    } finally { setBusy(false); }
  }
  const wasFree = result ? result.free : (applicant.discountPercent === 100);
  const shownAmount = result?.amount ?? applicant.amountDue;

  const [copied, setCopied] = useState(false);
  function copyDetails() {
    copyText((brand?.paymentDetails || "").trim()).then((ok) => { if (!ok) return; setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }
  const step = view === "received" ? 3 : view === "pay" ? 2 : 1;

  const shell = (children, showSteps = true) => (
    <div className="min-h-screen flex items-start justify-center px-4 py-8 md:py-12" style={{ background: BACKDROP }}>
      <div className="reveal in w-full" style={{ maxWidth: 520 }}>
        <div className="flex flex-col items-center text-center mb-5"><LogoMark height={54} /></div>
        {showSteps && <Steps current={step} />}
        {children}
        <div className="text-center mt-6">
          {onBack && <button onClick={onBack} className="f-label text-[12px] mr-5" style={{ color: "var(--mut)" }}>Back to my courses</button>}
          {onExit && <button onClick={onExit} className="f-label text-[12px]" style={{ color: "var(--mut2)" }}>{exitLabel}</button>}
        </div>
      </div>
    </div>
  );
  const hero = (label, title, icon = <CheckCircle2 size={30} color="#fff" />) => (
    <div className="text-center" style={{ background: HERO, padding: "30px 24px 28px", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", right: -40, top: -40, width: 150, height: 150, borderRadius: "50%", background: "rgba(255,255,255,.08)" }} />
      <div style={{ position: "absolute", left: -30, bottom: -50, width: 120, height: 120, borderRadius: "50%", background: "rgba(255,255,255,.06)" }} />
      <div className="mx-auto mb-3 flex items-center justify-center rounded-full" style={{ width: 62, height: 62, background: "rgba(255,255,255,.18)", border: "1.5px solid rgba(255,255,255,.45)", position: "relative" }}>{icon}</div>
      <div className="f-label text-[11.5px] mb-1.5" style={{ color: GOLD_ON_DARK, position: "relative" }}>{label}</div>
      <h1 className="f-display text-[27px]" style={{ fontWeight: 600, color: "#fff", lineHeight: 1.15, position: "relative" }}>{title}</h1>
    </div>
  );
  const nextSteps = (
    <div className="rounded-xl px-4 py-4 text-left mb-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
      <div className="f-label text-[10.5px] mb-2.5" style={{ color: "var(--mut2)" }}>What happens next</div>
      {[["We confirm your payment", ShieldCheck], ["Your access code arrives by email", Mail], ["Sign in, enter your code and start learning", Check]].map(([t, Icon], i) => (
        <div key={i} className="flex items-center gap-3 py-1.5"><span className="flex items-center justify-center rounded-full shrink-0" style={{ width: 28, height: 28, background: "color-mix(in srgb, var(--accent) 12%, var(--card))" }}><Icon size={14} color="var(--accent)" /></span><span className="text-[14px]" style={{ color: "var(--ink2)" }}>{t}</span></div>
      ))}
    </div>
  );

  const nextStepsFree = (
    <div className="rounded-xl px-4 py-4 text-left mb-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
      <div className="f-label text-[10.5px] mb-2.5" style={{ color: "var(--mut2)" }}>What happens next</div>
      {[["We confirm your place", ShieldCheck], ["Your access code arrives by email", Mail], ["Sign in, enter your code and start learning", Check]].map(([t, Icon], i) => (
        <div key={i} className="flex items-center gap-3 py-1.5"><span className="flex items-center justify-center rounded-full shrink-0" style={{ width: 28, height: 28, background: "color-mix(in srgb, var(--accent) 12%, var(--card))" }}><Icon size={14} color="var(--accent)" /></span><span className="text-[14px]" style={{ color: "var(--ink2)" }}>{t}</span></div>
      ))}
    </div>
  );

  if (!preChecked) return shell(<div className="card rounded-3xl p-8 text-center text-[14px]" style={{ ...CARD_SHADOW, color: "var(--mut)" }}>One moment…</div>, false);

  if (view === "received") return shell(
    <div className="card rounded-3xl overflow-hidden" style={CARD_SHADOW}>
      {hero(wasFree ? "Place confirmed" : "Receipt received", wasFree ? `Congratulations, ${first}!` : `Thank you, ${first}.`)}
      <div className="p-6 text-center">
        <p className="text-[15px] leading-relaxed mb-5" style={{ color: "var(--mut)" }}>{wasFree ? "Your coupon is confirmed and your place is secured. " : "We've received your receipt and we're confirming it. "}Keep an eye on your email for your access code — and check your spam or promotions folder too.</p>
        <div className="rounded-xl px-4 py-3 text-left text-[13.5px] mb-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          <div className="flex justify-between gap-3"><span style={{ color: "var(--mut)" }}>Course</span><strong style={{ textAlign: "right" }}>{course?.title}</strong></div>
          {applicant.couponCode && <div className="flex justify-between gap-3 mt-1.5"><span style={{ color: "var(--mut)" }}>Coupon</span><strong>{applicant.couponCode} · {applicant.discountPercent}% off</strong></div>}
          {shownAmount != null && <div className="flex justify-between gap-3 mt-1.5"><span style={{ color: "var(--mut)" }}>Amount</span><strong>{wasFree ? "Free" : formatLikePrice(price, Number(shownAmount))}</strong></div>}
        </div>
        {wasFree ? nextStepsFree : nextSteps}
        {!wasFree && <button onClick={() => { setResult(null); setFile(null); setView("pay"); }} className="text-[12.5px]" style={{ color: "var(--accent)", fontWeight: 600 }}>Sent the wrong file? Upload it again</button>}
      </div>
    </div>
  );

  if (view === "intro") return shell(
    <div className="card rounded-3xl overflow-hidden" style={CARD_SHADOW}>
      {hero("Application reviewed", `You've been reviewed, ${first}.`)}
      <div className="p-6">
        <p className="text-[15px] leading-relaxed mb-5 text-center" style={{ color: "var(--mut)" }}>{couponMode ? (coupon?.valid ? (free ? `Good news — your application has been reviewed and your coupon ${coupon.code} covers your place. Confirm it on the next step.` : `Good news — your application has been reviewed and your coupon ${coupon.code} takes ${coupon.percent}% off. The next step shows what is left.`) : "Good news — your application has been reviewed. To confirm your place, enter your coupon code on the next step.") : "Good news — your application has been reviewed. The next step is payment, to secure your place."}</p>
        <div className="rounded-2xl px-5 py-4 mb-6 flex items-center justify-between gap-4" style={{ background: "var(--panel)", border: "1px solid var(--line)", borderLeft: `4px solid ${GOLD}` }}>
          <div className="min-w-0"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>Your course</div><div className="f-display text-[19px] mt-0.5" style={{ fontWeight: 600 }}>{course?.title}</div></div>
          {price && !couponMode && <div className="text-right shrink-0"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>Training fee</div><div className="f-display text-[19px] mt-0.5" style={{ fontWeight: 600, color: "var(--accent)" }}>{price}</div></div>}
        </div>
        <button onClick={() => setView("pay")} className="btn-primary rounded-full px-8 py-4 text-[16px] w-full" style={{ fontWeight: 600, boxShadow: "0 12px 24px -10px color-mix(in srgb, var(--accent) 70%, transparent)" }}>{couponMode ? (coupon?.valid ? (free ? "Confirm my place →" : "Continue →") : "Enter my coupon code →") : "Proceed to payment →"}</button>
      </div>
    </div>
  );

  return shell(
    <>
      <button onClick={() => setView(applicant.status === "receipt" ? "received" : "intro")} className="flex items-center gap-1.5 text-[13px] mb-3" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back</button>
      <h1 className="f-display text-[27px] mb-4" style={{ fontWeight: 600 }}>{couponMode ? (free ? "Confirm your place" : "Confirm your place") : "Complete your payment"}</h1>

      {(hideMoney || free) ? (
        <div className="card rounded-3xl px-5 py-4 mb-4 flex justify-between gap-3 text-[14px]" style={CARD_SHADOW}><span style={{ color: "var(--mut)" }}>Course</span><strong style={{ textAlign: "right" }}>{course?.title}</strong></div>
      ) : (
      <div className="card rounded-3xl overflow-hidden mb-4" style={CARD_SHADOW}>
        <div className="px-5 pt-4 pb-3">
          <div className="flex justify-between gap-3 text-[14px]"><span style={{ color: "var(--mut)" }}>Course</span><strong style={{ textAlign: "right" }}>{course?.title}</strong></div>
          {price && <div className="flex justify-between gap-3 text-[14px] mt-2"><span style={{ color: "var(--mut)" }}>Training fee</span><strong style={coupon ? { textDecoration: "line-through", color: "var(--mut2)" } : undefined}>{price}</strong></div>}
          {coupon && <div className="flex justify-between gap-3 text-[14px] mt-2" style={{ color: "var(--good)" }}><span>Coupon <strong>{coupon.code}</strong></span><strong>−{coupon.percent}%</strong></div>}
        </div>
        {dueText ? (
          <div className="flex justify-between items-center gap-3 px-5 py-4" style={{ background: HERO }}>
            <span className="text-[14px]" style={{ fontWeight: 600, color: "rgba(255,255,255,.88)" }}>{free ? "You pay" : "Amount to pay"}</span>
            <span className="f-display text-[30px]" style={{ fontWeight: 600, color: "#fff" }}>{free ? "Free" : dueText}</span>
          </div>
        ) : coupon ? <div className="px-5 py-3 text-[13.5px]" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Your {coupon.percent}% discount will be applied to the fee.</div> : null}
      </div>

      )}

      <div className="card rounded-3xl p-5 mb-4 relative" style={{ ...CARD_SHADOW, border: `1.5px dashed ${GOLD}` }}>
        <div className="f-label text-[11px] mb-2.5 flex items-center gap-1.5" style={{ color: "var(--mut)" }}><Ticket size={14} color={GOLD} /> {couponMode ? "Enter your coupon code" : "Have a coupon CODE? (OPTIONAL)"}</div>
        {coupon ? (
          <div className="flex items-center justify-between gap-3 rounded-xl px-4 py-3" style={{ background: "var(--good-bg)" }}><span className="text-[14px]" style={{ color: "var(--good)", fontWeight: 600 }}>✓ {coupon.code} applied — {coupon.percent}% off</span><button onClick={removeCoupon} className="text-[12px]" style={{ color: "var(--mut)" }}>Remove</button></div>
        ) : (
          <div className="flex gap-2">
            <input className="input-field rounded-xl px-4 py-3 text-[16px] flex-1 min-w-0" style={{ textTransform: "uppercase", letterSpacing: ".06em" }} placeholder="Enter your code" value={couponInput} onChange={(e) => { setCouponInput(e.target.value); setCouponMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") applyCoupon(); }} />
            <button onClick={applyCoupon} disabled={checking} className="btn-primary rounded-xl px-5 text-[14px]" style={{ fontWeight: 600 }}>{checking ? "Checking…" : "Apply"}</button>
          </div>
        )}
        {couponMsg && <div className="text-[13px] mt-2.5" style={{ color: "var(--bad)", fontWeight: 600 }}>{couponMsg}</div>}
      </div>

      {hideMoney ? (
        <div className="text-[13px] mb-4 text-center" style={{ color: "var(--mut2)" }}>Don't have a code? Reply to the email we sent you and we'll help.</div>
      ) : free ? (
        <div className="card rounded-3xl p-6 mb-4 text-center" style={CARD_SHADOW}>
          <div className="text-[17px] mb-1" style={{ fontWeight: 600 }}>Your coupon is valid</div>
          <div className="text-[13.5px]" style={{ color: "var(--mut)" }}>Confirm below to secure your place and we'll send your access code.</div>
        </div>
      ) : (
        <>
          <div className="card rounded-3xl p-5 mb-4" style={CARD_SHADOW}>
            <div className="flex items-center justify-between mb-3">
              <div className="f-label text-[11px] flex items-center gap-2" style={{ color: "var(--mut)" }}><span className="flex items-center justify-center rounded-full" style={{ width: 26, height: 26, background: "color-mix(in srgb, var(--accent) 12%, var(--card))" }}><Landmark size={13} color="var(--accent)" /></span> HOW TO PAY</div>
              {brand?.paymentDetails?.trim() && <button onClick={copyDetails} className="f-label text-[10.5px] px-3 py-1.5 rounded-full flex items-center gap-1.5" style={{ background: "var(--tint)", color: "var(--mut)", fontWeight: 600 }}><Copy size={11} /> {copied ? "Copied ✓" : "Copy"}</button>}
            </div>
            <div className="text-[14px] mb-3" style={{ color: "var(--ink2)" }}>{dueText ? <>Transfer <strong>{dueText}</strong> to:</> : "Transfer the training fee to:"}</div>
            <div className="rounded-2xl px-4 py-3.5 text-[15px]" style={{ background: "var(--panel)", border: "1.5px dashed #D9CBA8", whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.75, fontWeight: 600 }}>{brand?.paymentDetails?.trim() || "Payment details are on their way to your email."}</div>
          </div>
          <div className="card rounded-3xl p-5 mb-4" style={CARD_SHADOW}>
            <div className="f-label text-[11px] mb-3 flex items-center gap-2" style={{ color: "var(--mut)" }}><span className="flex items-center justify-center rounded-full" style={{ width: 26, height: 26, background: "color-mix(in srgb, var(--accent) 12%, var(--card))" }}><UploadCloud size={13} color="var(--accent)" /></span> THEN UPLOAD YOUR RECEIPT</div>
            {file ? (
              <div className="flex items-center gap-3 rounded-2xl px-3.5 py-3" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
                {preview ? <img src={preview} alt="" style={{ width: 54, height: 54, objectFit: "cover", borderRadius: 10 }} /> : <div className="flex items-center justify-center rounded-xl" style={{ width: 54, height: 54, background: "var(--tint)" }}><FileText size={22} color="var(--mut)" /></div>}
                <div className="min-w-0 flex-1"><div className="text-[14px]" style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{file.name}</div><div className="text-[12px]" style={{ color: "var(--mut2)" }}>{(file.size / 1024 / 1024).toFixed(1)} MB</div></div>
                <button onClick={() => setFile(null)} aria-label="Remove file"><X size={16} color="var(--mut2)" /></button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 rounded-2xl px-4 py-8 cursor-pointer text-center" style={{ border: "1.5px dashed color-mix(in srgb, var(--accent) 45%, var(--card))", background: "color-mix(in srgb, var(--accent) 5%, var(--card))" }}>
                <span className="flex items-center justify-center rounded-full" style={{ width: 46, height: 46, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}><UploadCloud size={22} color="var(--accent)" /></span>
                <span className="text-[15px]" style={{ fontWeight: 600 }}>Choose your receipt</span>
                <span className="text-[12px]" style={{ color: "var(--mut2)" }}>A picture or a PDF · up to 10 MB</span>
                <input type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
          </div>
        </>
      )}
      {error && <div className="rounded-xl px-4 py-3 mb-3 text-[13.5px]" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>{error}</div>}
      <button onClick={submit} disabled={busy || hideMoney || (!free && !file)} className="btn-primary rounded-full px-8 py-4 text-[16px] w-full disabled:opacity-50" style={{ fontWeight: 600, boxShadow: "0 12px 24px -10px color-mix(in srgb, var(--accent) 70%, transparent)" }}>{busy ? "Sending…" : hideMoney ? "Confirm my place" : free ? "Confirm my place" : "Submit receipt"}</button>
    </>
  );
}

function Steps({ current }) {
  const items = ["Reviewed", "Payment", "Confirmation"];
  return (
    <div className="flex items-center justify-center mb-5" aria-label="Progress">
      {items.map((label, i) => {
        const n = i + 1, done = n < current, on = n === current;
        return (
          <React.Fragment key={label}>
            {i > 0 && <div style={{ width: 34, height: 2, background: n <= current ? "var(--fill)" : "var(--line2)", margin: "0 6px 18px" }} />}
            <div className="flex flex-col items-center" style={{ width: 74 }}>
              <div className="flex items-center justify-center rounded-full text-[12px]" style={{ width: 28, height: 28, fontWeight: 600, background: done ? "var(--fill)" : on ? "#fff" : "var(--tint)", color: done ? "#fff" : on ? "var(--accent)" : "var(--mut2)", border: on ? "2px solid var(--accent)" : "2px solid transparent", boxShadow: on ? `0 0 0 4px color-mix(in srgb, var(--accent) 16%, transparent)` : "none" }}>{done ? <Check size={14} /> : n}</div>
              <div className="f-label text-[10px] mt-1.5" style={{ color: on || done ? "var(--ink)" : "var(--mut2)" }}>{label}</div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { CheckCircle2, ArrowLeft, UploadCloud, FileText, X, Ticket } from "lucide-react";
import { LogoMark } from "./components.jsx";
import { parsePrice, formatLikePrice, discountedPrice, checkCoupon, uploadReceipt, submitPaymentProof } from "./lib/payments.js";

// What an applicant sees once they have been marked "reviewed": a clear next
// step (payment), an optional coupon, the amount, where to pay, and a place to
// hand in the receipt. After that, a "we're confirming it" screen.
// Used full-screen after sign-in, and inside the student dashboard for an
// existing student who applied for another course.
export function PaymentPage({ applicant, course, brand, onPaid, onExit, exitLabel = "SIGN OUT", onBack }) {
  const first = (applicant.name || "").split(" ")[0];
  const price = course?.price || "";
  const priceNum = parsePrice(price);
  const [view, setView] = useState(applicant.status === "receipt" ? "received" : "intro"); // intro | pay | received
  const [couponInput, setCouponInput] = useState(applicant.couponCode || "");
  const [coupon, setCoupon] = useState(applicant.couponCode && applicant.discountPercent ? { valid: true, code: applicant.couponCode, percent: applicant.discountPercent } : null);
  const [couponMsg, setCouponMsg] = useState(""); const [checking, setChecking] = useState(false);
  const [file, setFile] = useState(null); const [preview, setPreview] = useState(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const percent = coupon?.valid ? coupon.percent : 0;
  const free = percent === 100;
  const due = priceNum != null ? discountedPrice(price, percent) : null;
  const dueText = due != null ? formatLikePrice(price, due) : null;

  useEffect(() => {
    if (!file || !file.type?.startsWith("image/")) { setPreview(null); return; }
    const u = URL.createObjectURL(file); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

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

  const shell = (children) => (
    <div className="min-h-screen flex items-start justify-center px-5 py-10 md:py-14">
      <div className="reveal in w-full" style={{ maxWidth: 520 }}>
        <div className="flex flex-col items-center text-center mb-6"><LogoMark height={56} /></div>
        {children}
        <div className="text-center mt-6">
          {onBack && <button onClick={onBack} className="f-label text-[12px] mr-5" style={{ color: "#71675A" }}>BACK TO MY COURSES</button>}
          {onExit && <button onClick={onExit} className="f-label text-[12px]" style={{ color: "#A79B84" }}>{exitLabel}</button>}
        </div>
      </div>
    </div>
  );

  if (view === "received") return shell(
    <div className="card rounded-2xl p-7 text-center">
      <div className="mx-auto mb-4 flex items-center justify-center rounded-full" style={{ width: 64, height: 64, background: "#E4F3E9" }}><CheckCircle2 size={34} color="#2F7D4F" /></div>
      <div className="f-label text-[12px] mb-2" style={{ color: "#2F7D4F" }}>{wasFree ? "FREE ENROLMENT" : "RECEIPT RECEIVED"}</div>
      <h1 className="f-display text-[28px] mb-3" style={{ fontWeight: 800 }}>{wasFree ? `Congratulations, ${first}!` : `Thank you, ${first}.`}</h1>
      <p className="text-[15px] leading-relaxed mb-5" style={{ color: "#71675A" }}>{wasFree ? "Your coupon covers the full fee, so there's nothing to pay. " : "We've received your receipt and we're confirming it. "}Keep an eye on your email for your access code — and check your spam or promotions folder too.</p>
      <div className="rounded-xl px-4 py-3 text-left text-[13.5px] mb-4" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}>
        <div className="flex justify-between gap-3"><span style={{ color: "#71675A" }}>Course</span><strong style={{ textAlign: "right" }}>{course?.title}</strong></div>
        {applicant.couponCode && <div className="flex justify-between gap-3 mt-1"><span style={{ color: "#71675A" }}>Coupon</span><strong>{applicant.couponCode} · {applicant.discountPercent}% off</strong></div>}
        {shownAmount != null && <div className="flex justify-between gap-3 mt-1"><span style={{ color: "#71675A" }}>Amount</span><strong>{wasFree ? "Free" : formatLikePrice(price, Number(shownAmount))}</strong></div>}
      </div>
      {!wasFree && <button onClick={() => { setResult(null); setFile(null); setView("pay"); }} className="text-[12.5px]" style={{ color: "var(--accent)", fontWeight: 700 }}>Sent the wrong file? Upload it again</button>}
    </div>
  );

  if (view === "intro") return shell(
    <div className="card rounded-2xl p-7 text-center">
      <div className="mx-auto mb-4 flex items-center justify-center rounded-full" style={{ width: 64, height: 64, background: "#E4F3E9" }}><CheckCircle2 size={34} color="#2F7D4F" /></div>
      <div className="f-label text-[12px] mb-2" style={{ color: "#2F7D4F" }}>APPLICATION REVIEWED</div>
      <h1 className="f-display text-[28px] mb-3" style={{ fontWeight: 800 }}>You've been reviewed, {first}.</h1>
      <p className="text-[15px] leading-relaxed mb-5" style={{ color: "#71675A" }}>Good news — your application has been reviewed. The next step is payment, to secure your place.</p>
      <div className="rounded-xl px-4 py-4 text-left mb-6" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}>
        <div className="f-code text-[10px]" style={{ color: "#A79B84" }}>YOUR COURSE</div>
        <div className="f-display text-[19px] mt-0.5" style={{ fontWeight: 800 }}>{course?.title}</div>
        {price && <div className="text-[13.5px] mt-1" style={{ color: "#71675A" }}>Training fee: <strong style={{ color: "#262019" }}>{price}</strong></div>}
      </div>
      <button onClick={() => setView("pay")} className="btn-primary rounded-full px-8 py-3.5 text-[15px] w-full" style={{ fontWeight: 700 }}>Proceed to payment</button>
    </div>
  );

  return shell(
    <>
      <button onClick={() => setView(applicant.status === "receipt" ? "received" : "intro")} className="flex items-center gap-1.5 text-[13px] mb-4" style={{ color: "#71675A" }}><ArrowLeft size={14} /> Back</button>
      <h1 className="f-display text-[26px] mb-4" style={{ fontWeight: 800 }}>Complete your payment</h1>

      <div className="card rounded-2xl p-5 mb-4">
        <div className="flex justify-between gap-3 text-[14px]"><span style={{ color: "#71675A" }}>Course</span><strong style={{ textAlign: "right" }}>{course?.title}</strong></div>
        {price && <div className="flex justify-between gap-3 text-[14px] mt-2"><span style={{ color: "#71675A" }}>Training fee</span><strong style={coupon ? { textDecoration: "line-through", color: "#A79B84" } : undefined}>{price}</strong></div>}
        {coupon && <div className="flex justify-between gap-3 text-[14px] mt-2" style={{ color: "#2F7D4F" }}><span>Coupon <strong>{coupon.code}</strong></span><strong>−{coupon.percent}%</strong></div>}
        {dueText && <div className="flex justify-between items-baseline gap-3 mt-3 pt-3" style={{ borderTop: "1px solid #F0E7D6" }}><span className="text-[14px]" style={{ fontWeight: 700 }}>{free ? "You pay" : "Amount to pay"}</span><span className="f-display text-[26px]" style={{ fontWeight: 800, color: "var(--accent)" }}>{free ? "Free" : dueText}</span></div>}
        {!dueText && coupon && <div className="mt-3 pt-3 text-[13.5px]" style={{ borderTop: "1px solid #F0E7D6", color: "#2F7D4F", fontWeight: 600 }}>Your {coupon.percent}% discount will be applied to the fee.</div>}
      </div>

      <div className="card rounded-2xl p-5 mb-4">
        <div className="f-label text-[11px] mb-2 flex items-center gap-1.5" style={{ color: "#71675A" }}><Ticket size={13} /> HAVE A COUPON CODE? (OPTIONAL)</div>
        {coupon ? (
          <div className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5" style={{ background: "#E4F3E9" }}><span className="text-[14px]" style={{ color: "#2F7D4F", fontWeight: 700 }}>✓ {coupon.code} applied — {coupon.percent}% off</span><button onClick={removeCoupon} className="text-[12px]" style={{ color: "#71675A" }}>Remove</button></div>
        ) : (
          <div className="flex gap-2">
            <input className="input-field rounded-lg px-3.5 py-2.5 text-[15px] flex-1 min-w-0" style={{ textTransform: "uppercase" }} placeholder="Enter your code" value={couponInput} onChange={(e) => { setCouponInput(e.target.value); setCouponMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") applyCoupon(); }} />
            <button onClick={applyCoupon} disabled={checking} className="btn-soft rounded-lg px-5 text-[14px]" style={{ fontWeight: 700 }}>{checking ? "Checking…" : "Apply"}</button>
          </div>
        )}
        {couponMsg && <div className="text-[13px] mt-2" style={{ color: "#B04A3A", fontWeight: 600 }}>{couponMsg}</div>}
      </div>

      {free ? (
        <div className="card rounded-2xl p-5 mb-4 text-center">
          <div className="text-[15px] mb-1" style={{ fontWeight: 700 }}>Nothing to pay 🎉</div>
          <div className="text-[13.5px]" style={{ color: "#71675A" }}>Your coupon covers the full fee. Confirm below and we'll send your access code.</div>
        </div>
      ) : (
        <>
          <div className="card rounded-2xl p-5 mb-4">
            <div className="f-label text-[11px] mb-2" style={{ color: "#71675A" }}>HOW TO PAY</div>
            <div className="text-[14px] mb-3" style={{ color: "#4A4237" }}>{dueText ? <>Transfer <strong>{dueText}</strong> to:</> : "Transfer the training fee to:"}</div>
            <div className="rounded-lg px-4 py-3 text-[14px]" style={{ background: "#FAF6EC", border: "1.5px dashed #E7DEC9", whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.7 }}>{brand?.paymentDetails?.trim() || "Payment details are on their way to your email."}</div>
          </div>
          <div className="card rounded-2xl p-5 mb-4">
            <div className="f-label text-[11px] mb-2" style={{ color: "#71675A" }}>THEN UPLOAD YOUR RECEIPT</div>
            {file ? (
              <div className="flex items-center gap-3 rounded-lg px-3.5 py-3" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}>
                {preview ? <img src={preview} alt="" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 8 }} /> : <div className="flex items-center justify-center rounded-lg" style={{ width: 52, height: 52, background: "#F0E7D6" }}><FileText size={22} color="#71675A" /></div>}
                <div className="min-w-0 flex-1"><div className="text-[14px]" style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{file.name}</div><div className="text-[12px]" style={{ color: "#A79B84" }}>{(file.size / 1024 / 1024).toFixed(1)} MB</div></div>
                <button onClick={() => setFile(null)} aria-label="Remove file"><X size={16} color="#A79B84" /></button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl px-4 py-7 cursor-pointer text-center" style={{ border: "1.5px dashed #CFC3A8", background: "#FFFDF8" }}>
                <UploadCloud size={26} color="var(--accent)" />
                <span className="text-[14px]" style={{ fontWeight: 700 }}>Choose your receipt</span>
                <span className="text-[12px]" style={{ color: "#A79B84" }}>A picture or a PDF · up to 10 MB</span>
                <input type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
          </div>
        </>
      )}
      {error && <div className="rounded-lg px-4 py-3 mb-3 text-[13.5px]" style={{ background: "#FBEAE7", color: "#B04A3A", fontWeight: 600 }}>{error}</div>}
      <button onClick={submit} disabled={busy || (!free && !file)} className="btn-primary rounded-full px-8 py-3.5 text-[15px] w-full disabled:opacity-50" style={{ fontWeight: 700 }}>{busy ? "Sending…" : free ? "Confirm free enrolment" : "Submit receipt"}</button>
    </>
  );
}

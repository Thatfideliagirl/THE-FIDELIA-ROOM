import { copyText } from "./lib/copy.js";
import { TestimonialForms } from "./testimonialForms.jsx";
import { Found, SearchBox, finds } from "./search.jsx";
import { CodeTag, acceptedAgo, acceptedAt, codeNotUsed, reminderText } from "./codeTag.jsx";
import { lazyPage } from "./safe.jsx";
import CapstoneEditor, { CapstoneLine } from "./capstoneEdit.jsx";
import { PASS, courseCapstone, dayName, dueOf, onTask, partsOf } from "./lib/capstone.js";
import { JoinRecords } from "./samePerson.jsx";
import { alike } from "./lib/samePerson.js";
import { ALL, StudentFilter } from "./studentFilter.jsx";
import { learningIn, waitingIn, cohortIdsOf, cohortName, cohortNames, courseCohort, enrolCohort, inCohort, likelyCohort, moveCourses } from "./lib/cohort.js";
import { DownloadButton, WhatsAppButton } from "./download.jsx";
import { applicantPhone, showPhone, studentPhone } from "./lib/phone.js";
import { sent } from "./lib/words.js";
import React, { useState, useEffect, useRef } from "react";
import {
  Lock, CheckCircle2, Circle, ArrowRight, ArrowLeft, BookOpen, Users,
  MessageCircle, ListChecks, Settings, LogOut, Library, ChevronRight,
  ChevronDown, Sparkles, Plus, Check, Send, X, Heart, MessageSquare,
  FileText, Download, GraduationCap, Mail, Phone, Award,
  UserCircle, FolderPlus, Folder, UploadCloud, ClipboardCheck, HelpCircle as HelpIcon,
  Clock, Inbox, Trash2, Eye, Star, Pencil, PlayCircle, Bell, Megaphone, Layers, AtSign, Home, UserCog, Repeat, RotateCcw, IdCard, Tag, ClipboardList, CalendarCheck } from "lucide-react";
import { OverviewTab } from "./dashboard.jsx";
import { genCode, pairKey, noticeReaches, noticeHtml, noticePlain, ADMIN_EMAIL, TEAM_PERMISSION_TABS, LINK_TYPES, STUDENT_ACCESS_TABS, linkShare, deriveSubmissionStatus, sumLinkScores, capstoneStatus, courseEligibility, formatDateTime, formatRelativeTime, AUTO_APPROVE_THRESHOLD, normalizeQuestions } from "./lib/data.js";
import { renderCertificate, formatIssueDate } from "./lib/certificate.js";
import { renderTestimonialCard } from "./lib/testimonial.js";
import { Field, SectionHeader, NotifBell, ChatLayout, SidebarLink, LogoMark, TextArea, SelectF, ImgField, FileField, TaskFileList, ChangePasswordCard, RichTextEditor, RichText, DashboardShell, WelcomeTour, TEAM_TOUR_STEPS } from "./components.jsx";
import { CommunityPanel, SOCIAL_PLATFORMS } from "./student.jsx";
import { fetchTeamMembers, addTeamMember, updateTeamMember, removeTeamMember, fetchTeamActivity, updateMyTeamProfile, markTourSeen } from "./lib/team.js";
import { sendWelcomeEmail, sendAttemptsApprovedEmail, sendQuickCheckReassignedEmail, sendFreeResourceThanks, sendAcceptanceEmail, sendTaskAssignedEmail, sendTaskDecisionEmail, sendQuickCheckDecisionEmail, sendApplicationReviewedEmail, sendNoticeEmail } from "./lib/email.js";
import { EMAIL_TEMPLATE_KEYS, EMAIL_STARTERS, VAR_LABELS, SAMPLE_VARS, fillTemplate, fillTemplatePlain } from "./lib/emailDefaults.js";
import { prepareImage } from "./lib/imageCompress.js";
import { uploadFile } from "./lib/storage.js";
import { fetchFreeResourceEmails, deleteFreeResourceEmail } from "./lib/leads.js";
import { PhotoCleanupTab } from "./photoCleanup.jsx";
import { fmtMinutes, fmtClock, EXTRA_ATTEMPTS } from "./timedcheck.jsx";
import { CouponsTab } from "./coupons.jsx";
import { WaitlistTab } from "./waitlist.jsx";
import { setApplicantAnswers } from "./lib/db.js";
import { composeLink, composeManyLink, MAX_BCC_LINK } from "./lib/emailLink.js";
import { manualEmail, openLinks } from "./lib/manualEmail.js";
import { couponProblem, formatLikePrice, couponFromAnswers, fetchCoupons, routeOf, ROUTE_COUPON, ROUTE_PAYMENT, FIXCODE_PREFIX, interpretCode, isCouponApplicant } from "./lib/payments.js";
import { buildSubmissionItems, submissionStatusColor, SubmissionBody, SubmissionBadges, AnswerValue } from "./submissions.jsx";
// Loaded only when she opens it, so it never slows the other pages.
const AttendanceTab = lazyPage(() => import("./attendance.jsx"));

// One applicant row, shared by the "pending" and "awaiting payment" queues
// below -- same expand-to-see-answers shape either way, only which action
// buttons show changes. "Mark reviewed" only appears on a first-review
// (pending) applicant; "Accept" works from either stage, so she's never
// forced through the payment step for a course that doesn't need it.
// What she needs to check before accepting someone who has paid: the receipt
// itself, the coupon they used and the amount they should have paid.
function ReceiptBlock({ a, course }) {
  const free = a.discountPercent === 100;
  const isPdf = /\.pdf(\?|#|$)/i.test(a.receiptUrl || "") || /\.pdf$/i.test(a.receiptName || "");
  const amount = a.amountDue != null ? (free ? "Free" : formatLikePrice(course?.price, Number(a.amountDue))) : "Check against the course fee";
  const row = (k, v) => <div className="flex justify-between gap-4 text-[13.5px] py-1"><span style={{ color: "var(--mut)" }}>{k}</span><strong style={{ textAlign: "right" }}>{v}</strong></div>;
  return (
    <div className="rounded-xl p-4 mb-5" style={{ background: "#F2F7F4", border: "1px solid var(--good-bg)" }}>
      <div className="f-label text-[11px] mb-1.5" style={{ color: "var(--good)" }}>Payment</div>
      {row("Amount they should have paid", amount)}
      {a.couponCode && row("Coupon used", `${a.couponCode} · ${a.discountPercent}% off`)}
      {a.receiptAt && row("Receipt sent", formatDateTime(a.receiptAt))}
      {free ? <div className="text-[13px] mt-2" style={{ color: "var(--good)", fontWeight: 600 }}>100% coupon — no payment or receipt needed. Accept them when you're ready.</div>
        : a.receiptUrl ? (isPdf
          ? <a href={a.receiptUrl} target="_blank" rel="noreferrer" className="btn-primary inline-flex items-center gap-2 mt-3 rounded-lg px-5 py-2.5 text-[14px]" style={{ fontWeight: 600 }}><FileText size={16} /> View receipt (PDF) ↗</a>
          : <div className="mt-3"><a href={a.receiptUrl} target="_blank" rel="noreferrer" className="block"><img src={a.receiptUrl} alt="Payment receipt" style={{ maxWidth: "100%", maxHeight: 560, borderRadius: 12, border: "1px solid var(--good-bg)", display: "block" }} /></a><a href={a.receiptUrl} target="_blank" rel="noreferrer" className="btn-soft inline-flex items-center gap-2 mt-3 rounded-lg px-5 py-2.5 text-[13.5px]" style={{ fontWeight: 600 }}>View receipt full size ↗</a></div>)
          : <div className="text-[13px] mt-2" style={{ color: "var(--mut)" }}>No receipt uploaded yet.</div>}
    </div>
  );
}
// "Email" button: opens a new message with this person's address already filled in.
function EmailButton({ email, name }) {
  if (!email) return null;
  return <a href={composeLink(email)} target="_blank" rel="noreferrer" aria-label={`Email ${name || email}`} className="btn-soft rounded-lg px-4 text-[14px] inline-flex items-center gap-2" style={{ minHeight: 44, textDecoration: "none", fontWeight: 600 }}><Mail size={16} /> Email {String(name || "").trim().split(/\s+/)[0] || "them"}</a>;
}
// Ticked several people? Open one new email with all of them in BCC, or copy their addresses.
function BulkNames({ title, people, color }) {
  return (
    <div className="mb-2">
      <div className="text-[14px] mb-1.5" style={{ fontWeight: 600, color }}>{title}</div>
      <ul className="rounded-xl" style={{ listStyle: "none", padding: 0, margin: 0, border: "1px solid var(--line)", maxHeight: 340, overflowY: "auto" }}>
        {people.map((a) => <li key={a.id} className="px-4 py-2.5 text-[14px]" style={{ borderBottom: "1px solid var(--tint)" }}><span style={{ fontWeight: 600 }}>{String(a.name || "").trim()}</span><span className="block text-[13px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{a.email}</span></li>)}
      </ul>
    </div>
  );
}
function EmailMany({ people }) {
  const [copied, setCopied] = useState(false);
  const emails = [...new Set(people.map((p) => String(p.email || "").trim().toLowerCase()).filter(Boolean))];
  if (emails.length === 0) return null;
  async function copy() {
    try { await navigator.clipboard.writeText(emails.join(", ")); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { window.prompt("Copy these addresses:", emails.join(", ")); }
  }
  return (
    <>
      {emails.length <= MAX_BCC_LINK
        ? <a href={composeManyLink(emails)} target="_blank" rel="noreferrer" className="btn-soft rounded-lg px-4 text-[13px] inline-flex items-center gap-2" style={{ minHeight: 40, textDecoration: "none", fontWeight: 600 }}><Mail size={15} /> Email {emails.length} in BCC</a>
        : <span style={{ color: "var(--warn)" }}>More than {MAX_BCC_LINK} people: copy the addresses and paste them into BCC.</span>}
      <button onClick={copy} className="btn-soft rounded-lg px-4 text-[13px]" style={{ minHeight: 40 }}>{copied ? "Copied" : `Copy ${emails.length} ${emails.length === 1 ? "address" : "addresses"}`}</button>
    </>
  );
}
function ApplicantRow({ like = null, known, allCourses = [], a, priorLines = [], course, cohorts, open, onToggleOpen, accepting, acceptError, onSend, onDecline, confirmDeleteId, setConfirmDeleteId, onConfirmRemove, page = false, couponInfo = null }) {
  const Head = page ? "div" : "button";
  return (
    <div className="card rounded-2xl p-6">
      <Head className="w-full flex items-center justify-between" {...(page ? {} : { onClick: onToggleOpen })}><div className="text-left"><div className="text-[17px]" style={{ fontWeight: 600 }}>{a.name} {a.studentRef && <span className="f-code text-[10px] tint-badge px-2 py-0.5 rounded-full ml-1">Existing student</span>}{priorLines.length > 0 && <span className="f-code text-[10px] px-2 py-0.5 rounded-full ml-1" style={{ background: "var(--warn-bg)", color: "var(--warn)", fontWeight: 600 }}>Reapplied · #{priorLines.length + 1}</span>}{a.status === "reviewed" && <span className="f-code text-[10px] px-2 py-0.5 rounded-full ml-1" style={{ background: "var(--tint)", color: "var(--mut)", fontWeight: 600 }}>Awaiting payment</span>}{a.status === "receipt" && <span className="f-code text-[10px] px-2 py-0.5 rounded-full ml-1" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>{a.discountPercent === 100 ? "Free · ready to accept" : "Receipt uploaded"}</span>}</div><div className="text-[13px] mt-1" style={{ color: "var(--mut)" }}>{a.email} · applying to {course?.title}{a.createdAt && <> · applied {formatDateTime(a.createdAt)}</>}</div></div>{!page && <ChevronDown size={18} color="var(--mut2)" style={{ transform: open ? "rotate(180deg)" : "none" }} />}</Head>
      {(open || page) && <div className="mt-4 flex flex-wrap gap-3"><EmailButton email={a.email} name={a.name} /><WhatsAppButton phone={applicantPhone(a, course)} name={a.name} /></div>}
      {(open || page) && like && <div className="mt-4 rounded-xl px-4 py-3 text-[15px]" style={{ background: "var(--warn-bg)" }}><strong style={{ fontWeight: 600 }}>Check the email before you accept.</strong> You already have a student with this name, {like.studentId}, who uses <strong style={{ overflowWrap: "anywhere" }}>{like.email}</strong>. This application came from <strong style={{ overflowWrap: "anywhere" }}>{a.email}</strong>. If it is the same person, accepting makes a second account. You can join the two under Students afterwards.</div>}
      {(open || page) && known && <div className="mt-4 rounded-xl px-4 py-3" style={{ background: "var(--tint)" }}><div className="text-[14px]" style={{ fontWeight: 600 }}>Already a student ({known.studentId})</div>{known.enrollments.map((e) => <div key={e.id} className="text-[14px] mt-1">{(allCourses.find((c) => c.id === e.courseId)?.title) || "A course"}, in <strong>{cohortName(cohorts, enrolCohort(known, e)) || "no cohort"}</strong></div>)}<div className="text-[14px] mt-2" style={{ color: "var(--ink2)" }}>Now applying for <strong>{course?.title}</strong>. You choose the cohort when you accept them, and the old course stays where it is.</div></div>}
      {(open || page) && <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--tint)" }}>{couponFromAnswers(a.answers) && a.status !== "receipt" && <div className="rounded-lg px-4 py-3 mb-4 text-[13.5px]" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>🎟 They entered the coupon code <strong>{couponFromAnswers(a.answers)}</strong> on the form.{couponInfo?.valid ? (couponInfo.percent === 100 ? <>{couponInfo.corrected && <> That is not exactly one of your codes, but it matches <strong>{couponInfo.code}</strong>, so the coupon email will carry <strong>{couponInfo.code}</strong> and fill it in for them. </>} It is a valid coupon that covers the whole fee. Press <strong>Send review email with coupon</strong> below — no fee, no account details.</> : <>{couponInfo.corrected && <> It matches your coupon <strong>{couponInfo.code}</strong>. </>} It is a valid coupon for {couponInfo.percent}% off. <strong>Send review email with payment details</strong> is usually right — they still pay the reduced fee.</>) : couponInfo ? <> <strong>This code does not work</strong> ({couponInfo.reason}). You choose: <strong>payment details</strong> (they pay normally), or <strong>coupon</strong>, where you pick a working code for them.</> : <> It is checked when they reach the payment page.</>}</div>}{(a.status === "receipt" || a.couponCode) && <ReceiptBlock a={a} course={course} />}{priorLines.length > 0 && <div className="rounded-lg px-4 py-3 mb-4 text-[13px]" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}><strong>This person applied before:</strong>{priorLines.map((l, i) => <div key={i}>{l}</div>)}</div>}{(course?.applicationQuestions || []).map((q, i) => <div key={i} className="mb-3"><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>{sent(q)}</div><div className="text-[14px]">{a.answers[i]}</div></div>)}{accepting !== a.id && acceptError && <div className="text-[13px] mb-3" style={{ color: "var(--bad)" }}>{acceptError}</div>}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex gap-3 flex-wrap">
            <button disabled={accepting === a.id} onClick={() => onSend(a, "code")} className="btn-primary rounded-lg px-5 text-[14px]" style={{ minHeight: 46 }}>{accepting === a.id ? "Accepting…" : "Accept and send access code"}</button>
            <button onClick={() => onSend(a, "coupon")} className="btn-soft rounded-lg px-5 text-[14px]" style={{ minHeight: 46 }}>{a.status === "pending" ? "Send review email with coupon" : "Send coupon email again"}</button>
            <button onClick={() => onSend(a, "payment")} className="btn-soft rounded-lg px-5 text-[14px]" style={{ minHeight: 46 }}>{a.status === "pending" ? "Send review email with payment details" : "Send payment email again"}</button>
            <button onClick={() => onSend(a, "welcome")} className="btn-soft rounded-lg px-5 text-[14px]" style={{ minHeight: 46 }}>Send "application received" email</button>
            <button onClick={() => onDecline(a)} className="btn-ghost rounded-lg px-5 py-2.5 text-[14px]">Decline</button>
          </div>
          {confirmDeleteId === a.id ? (
            <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete this application?</span><button onClick={onConfirmRemove} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes, delete</button><button onClick={() => setConfirmDeleteId(null)} style={{ color: "var(--mut2)" }}>Cancel</button></div>
          ) : (
            <button onClick={() => setConfirmDeleteId(a.id)} className="flex items-center gap-1.5 text-[12px]" style={{ color: "var(--bad)" }}><Trash2 size={14} /> Delete</button>
          )}
        </div>
      </div>}
    </div>
  );
}
function SendChoice({ ask, onClose }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal?.(); }, []);
  const pick = (byHand) => { onClose(); ask.run(byHand); };
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="modal-in" aria-label={ask.title} style={{ border: 0, padding: 0, margin: "auto", borderRadius: 22, width: "min(92vw, 460px)", color: "var(--ink)", background: "var(--card)" }}>
      <div className="p-6 grid gap-3">
        <div className="f-display text-[21px]" style={{ fontWeight: 600, lineHeight: 1.25 }}>{ask.title}</div>
        <div className="text-[14px]" style={{ color: "var(--mut)" }}>{ask.note} How should the email go out?</div>
        <button onClick={() => pick(false)} className="btn-primary rounded-xl px-5 py-3 text-left"><span className="block text-[16px]" style={{ fontWeight: 600 }}>Send it automatically</span><span className="block text-[13.5px]">Goes now, and uses one of your daily emails</span></button>
        <button onClick={() => pick(true)} className="btn-soft rounded-xl px-5 py-3 text-left"><span className="block text-[16px]" style={{ fontWeight: 600 }}>Send it from my Gmail</span><span className="block text-[13.5px]">Opens in Gmail already written, and you press send</span></button>
        <button onClick={onClose} className="text-[15px]" style={{ minHeight: 44, color: "var(--mut)" }}>Cancel</button>
      </div>
    </dialog>
  );
}
// Every email an applicant can get, for one person or many: pick which one, then how it goes out.
const MAILS = [
  { key: "welcome", label: "Application received", help: "The first email. It says their application is being reviewed." },
  { key: "payment", label: "Reviewed, with payment details", help: "They are marked as reviewed and told the fee and your account details." },
  { key: "coupon", label: "Reviewed, with a coupon code", help: "They are marked as reviewed and given a code. No fee is mentioned." },
  { key: "code", label: "Access code", help: "They are accepted, and the email carries their own access code." },
];
function MailDialog({ people, start, courses, cohorts, coupons, couponInfoOf, studentOf, onSend, onClose }) {
  const best = likelyCohort(cohorts, [...new Set(people.map((a) => a.courseId))]); const [cohort, setCohort] = useState(best?.id || "");
  const ref = useRef(null); const [mail, setMail] = useState(start); const [give, setGive] = useState("");
  useEffect(() => { ref.current?.showModal?.(); }, []);
  const one = people.length === 1 ? people[0] : null; const who = one ? String(one.name).trim() : `${people.length} people`;
  const without = people.filter((a) => !couponInfoOf(a)?.valid);
  // Only coupons that work right now, for every course among the people who need one.
  const usable = coupons.filter((c) => without.every((a) => !couponProblem(c, a.courseId)));
  const picked = usable.find((c) => String(c.code) === give); const left = picked?.max_uses ? picked.max_uses - (picked.uses || 0) : Infinity;
  const co = cohorts.find((c) => c.id === cohort); const wanted = [...new Set(people.map((a) => a.courseId))]; const title = (id) => courses.find((c) => c.id === id)?.title || "this course";
  const missing = co ? wanted.filter((id) => !(co.courseIds || []).includes(id)) : []; const shut = co ? wanted.filter((id) => !missing.includes(id) && !(co.unlockedCourseIds || []).includes(id)) : [];
  // Already with her: a new course is added beside the old one; the same course moves to the new cohort.
  const known = people.map((a) => ({ a, s: studentOf(a) })).filter((x) => x.s); const again = known.filter((x) => { const e = x.s.enrollments.find((y) => y.courseId === x.a.courseId); return e && cohort && enrolCohort(x.s, e) !== cohort; });
  const ready = (mail !== "coupon" || without.length === 0 || give) && (mail !== "code" || cohort);
  const detail = (a) => mail === "coupon" ? (couponInfoOf(a)?.valid ? couponInfoOf(a).code : give && give !== "none" ? give : give === "none" ? "No code" : "Choose a code") : mail === "code" ? "Own access code" : courses.find((c) => c.id === a.courseId)?.price && mail === "payment" ? courses.find((c) => c.id === a.courseId).price : "";
  const go = (byHand) => { onClose(); onSend(people, mail, byHand, give === "none" ? "" : give, cohort); };
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="modal-in" aria-label={`Send an email to ${who}`} style={{ border: 0, padding: 0, margin: "auto", borderRadius: 22, width: "min(94vw, 540px)", maxHeight: "92vh", color: "var(--ink)", background: "var(--card)" }}>
      <div className="p-6 grid gap-4">
        <div className="flex items-start justify-between gap-3"><div className="f-display text-[21px]" style={{ lineHeight: 1.25, overflowWrap: "anywhere" }}>Send an email to {who}</div><button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, display: "grid", placeItems: "center", flexShrink: 0, margin: "-8px -10px 0 0" }}><X size={20} /></button></div>
        <div className="grid gap-2" role="radiogroup" aria-label="Which email">{MAILS.map((m) => <button key={m.key} role="radio" aria-checked={mail === m.key} onClick={() => setMail(m.key)} className="rounded-xl px-4 py-3 text-left" style={{ border: `1.5px solid ${mail === m.key ? "var(--accent)" : "var(--line)"}`, background: mail === m.key ? "var(--tint)" : "transparent" }}><span className="block text-[15px]" style={{ fontWeight: 600 }}>{m.label}</span>{mail === m.key && <span className="block text-[13.5px] mt-0.5" style={{ color: "var(--mut)" }}>{m.help}</span>}</button>)}</div>
        {mail === "coupon" && without.length > 0 && <div className="grid gap-1.5">
          <label className="text-[14px]" style={{ fontWeight: 600 }} htmlFor="give-coupon">{one ? "Which coupon code should they get?" : `${without.length} of them ${without.length === 1 ? "has" : "have"} no working code. Which code should they get?`}</label>
          <select id="give-coupon" className="input-field rounded-lg px-3" value={give} onChange={(e) => setGive(e.target.value)}><option value="">Choose a code</option>{usable.map((c) => <option key={c.code} value={String(c.code)}>{c.code} ({Number(c.percent) === 100 ? "covers the whole fee" : `${c.percent}% off`})</option>)}<option value="none">No code, they will type their own</option></select>
          {usable.length === 0 && <div className="text-[13.5px]" style={{ color: "var(--warn)" }}>You have no coupon that works for this course right now. Make one under Coupons, then come back.</div>}
          {picked && Number(picked.percent) !== 100 && <div className="text-[13.5px]" style={{ color: "var(--warn)" }}>This code takes {picked.percent}% off, so they still have something to pay, but this email doesn't mention a fee.</div>}
          {left < without.length && <div className="text-[13.5px]" style={{ color: "var(--warn)" }}>This code can only be used {left} more {left === 1 ? "time" : "times"}, and {without.length} people would get it.</div>}
        </div>}
        {mail === "coupon" && one && without.length === 0 && <div className="text-[14px]">Their code <strong>{couponInfoOf(one).code}</strong> works, so it goes in the email.</div>}
        {mail === "code" && <div className="grid gap-1.5"><SelectF label={`Which cohort ${one ? "is this for" : "are they joining"}?`} value={cohort} onChange={(e) => setCohort(e.target.value)} options={[{ value: "", label: "Choose a cohort" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />
          {known.length > 0 && again.length < known.length && <div className="text-[13.5px]" style={{ color: "var(--mut)" }}>{one ? `Already a student (${cohortNames(cohorts, known[0].s) || "no cohort"}). This course is added beside what they have; their old course stays where it is.` : `${known.length - again.length} already ${known.length - again.length === 1 ? "takes" : "take"} a course with you. This one is added beside it.`}</div>}
          {again.length > 0 && <div className="text-[13.5px]" style={{ color: "var(--warn)" }}>{one ? "They already take this same course in another cohort. It moves to this one, with a new code, and their progress is kept." : `${again.length} already ${again.length === 1 ? "takes" : "take"} this same course in another cohort. It moves here, with a new code, and their progress is kept.`}</div>}
          {missing.map((id) => <div key={id} className="text-[13.5px]" style={{ color: "var(--warn)" }}>{title(id)} is not one of the courses in {co.name} yet. Add it under Cohorts, or they won't be able to open it.</div>)}
          {shut.map((id) => <div key={id} className="text-[13.5px]" style={{ color: "var(--mut)" }}>{title(id)} is still locked for {co.name}. They will see it, and lessons open when you unlock it under Cohorts.</div>)}</div>}
        {!one && <div className="rounded-xl" style={{ border: "1px solid var(--line)", maxHeight: 190, overflowY: "auto" }}>{people.map((a) => <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13.5px]" style={{ borderBottom: "1px solid var(--tint)" }}><span className="min-w-0" style={{ overflowWrap: "anywhere" }}><strong>{String(a.name).trim()}</strong><span className="block" style={{ color: "var(--mut)" }}>{a.email}</span></span><span className="shrink-0" style={{ fontWeight: 600, color: "var(--ink2)" }}>{detail(a)}</span></div>)}</div>}
        <div className="grid gap-2">
          <button disabled={!ready} onClick={() => go(true)} className="btn-primary rounded-xl px-5 py-3 text-left"><span className="block text-[16px]" style={{ fontWeight: 600 }}>Send from my Gmail</span><span className="block text-[13.5px]">{one ? "Opens in Gmail already written, and you press send" : "Writes each one for you to open and send"}</span></button>
          <button disabled={!ready} onClick={() => go(false)} className="btn-soft rounded-xl px-5 py-3 text-left disabled:opacity-50"><span className="block text-[16px]" style={{ fontWeight: 600 }}>Send automatically</span><span className="block text-[13.5px]">{one ? "Goes now, and uses one of your daily emails" : `Goes now, and uses at least ${people.length} of your 100 daily emails`}</span></button>
        </div>
      </div>
    </dialog>
  );
}
// Emails written and ready to send from her own Gmail, one button each. Remembers on this
// device which ones she has already opened, so she can stop and carry on later.
const openedKey = "fj-gmail-opened";
const readOpened = () => { try { return JSON.parse(localStorage.getItem(openedKey) || "{}"); } catch { return {}; } };
function GmailQueue({ items, onClose }) {
  const [opened, setOpened] = useState(readOpened);
  const [copied, setCopied] = useState("");
  function mark(id) { const next = { ...readOpened(), [id]: Date.now() }; try { localStorage.setItem(openedKey, JSON.stringify(next)); } catch { /* private window */ } setOpened(next); }
  async function copy(it) { try { await navigator.clipboard.writeText(`${it.subject}\n\n${it.text}`); setCopied(it.id); setTimeout(() => setCopied(""), 2000); } catch { window.prompt("Copy this message:", it.text); } }
  const left = items.filter((i) => !opened[i.id]).length;
  return (
    <div className="rounded-2xl p-5 mb-6" style={{ background: "var(--card)", border: "1.5px solid var(--accent)" }} role="region" aria-label="Emails to send from my Gmail">
      <div className="flex items-start justify-between gap-3">
        <div><div className="f-display text-[19px]" style={{ fontWeight: 600 }}>{items.length === 1 ? `${String(items[0].name).trim()}'s email is ready` : `${items.length} emails are ready`}</div>
          <div className="text-[13.5px] mt-1" style={{ color: "var(--mut)" }}>{items.length === 1 ? "Open it, check it, then press send in your Gmail." : `${left} left to open. Open each one, press send in your Gmail, then come back for the next.`}</div></div>
        <button onClick={onClose} aria-label="Close" style={{ width: 40, height: 40, display: "grid", placeItems: "center", flexShrink: 0 }}><X size={18} /></button>
      </div>
      <ul className="mt-3" style={{ listStyle: "none", padding: 0, margin: "12px 0 0", maxHeight: 520, overflowY: "auto" }}>
        {items.map((it) => { const [main, other] = openLinks(it); const at = opened[it.id]; return (
          <li key={it.id} className="py-3" style={{ borderTop: "1px solid var(--tint)" }}>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0" style={{ flex: "1 1 200px" }}><div className="text-[15px]" style={{ fontWeight: 600 }}>{String(it.name).trim()}</div><div className="text-[13px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{it.email}</div><div className="text-[13px]" style={{ color: at ? "var(--good)" : "var(--mut)", fontWeight: at ? 700 : 400 }}>{at ? `Opened ${formatDateTime(at)}` : it.what}</div></div>
              <div className="flex items-center gap-2 flex-wrap">
                <a href={main.href} target={main.href.startsWith("https") ? "_blank" : undefined} rel="noreferrer" onClick={() => mark(it.id)} className={`${at ? "btn-soft" : "btn-primary"} rounded-lg px-4 text-[14px] inline-flex items-center gap-2`} style={{ minHeight: 44, textDecoration: "none", fontWeight: 600 }}><Mail size={16} /> {at ? "Open again" : main.label}</a>
                {other && <a href={other.href} onClick={() => mark(it.id)} className="btn-soft rounded-lg px-4 text-[13px] inline-flex items-center" style={{ minHeight: 44, textDecoration: "none" }}>{other.label}</a>}
                <button onClick={() => copy(it)} className="text-[13px] px-2" style={{ minHeight: 44, color: "var(--mut)" }}>{copied === it.id ? "Copied" : "Copy"}</button>
              </div>
            </div>
          </li>); })}
      </ul>
    </div>
  );
}
export function ApplicantsTab({ startOpenId = null, applicants, setApplicants, onRemove, students, setStudents, courses, cohorts, onAccept, brand = {} }) {
  // Before any email goes out she is asked how: by the email service, or written for her own Gmail.
  const [mailer, setMailer] = useState(null); // { people, start }
  const [ask, setAsk] = useState(null); // { title, note, run(byHand) }
  const [selecting, setSelecting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [queue, setQueue] = useState(null);
  const studentOf = (a) => (students || []).find((s) => s.email.toLowerCase() === a.email.toLowerCase());
  const enrolmentOf = (a) => studentOf(a)?.enrollments.find((e) => e.courseId === a.courseId);
  function gmailItem(kind, a, extra) {
    const c = courses.find((x) => x.id === a.courseId);
    const m = manualEmail(kind, { name: a.name, courseName: c?.title || "your course", price: c?.price, loginUrl: window.location.origin, ...extra }, brand);
    return { id: `${kind}:${a.id}:${extra.accessCode || extra.couponCode || ""}`, name: a.name, email: a.email, what: kind === "welcome" ? "Application received" : kind.startsWith("acceptance") ? `Access code ${extra.accessCode}` : kind.endsWith("coupon") ? (extra.couponCode ? `Coupon ${extra.couponCode}` : "Coupon email, no code") : "Payment email", ...m };
  }
  const codeItem = (a, code) => gmailItem(isCouponApplicant(a, courses.find((x) => x.id === a.courseId)) ? "acceptance-coupon" : "acceptance", a, { accessCode: code });
  const reviewItem = (a, mode, couponCode) => gmailItem(mode === "coupon" ? "application-reviewed-coupon" : "application-reviewed", a, { couponCode });
  // Shows the prepared emails at the top of the page.
  const showQueue = (items) => { setSelecting(false); setPicking(false); setQueue(items); setOpenId(null); setEmailNote(null); window.scrollTo({ top: 0 }); };
  const [openId, setOpenId] = useState(startOpenId);
  // Opened from a student's page for a course that was accepted but never reached their account: go straight to giving it.
  useEffect(() => { const a = applicants.find((x) => x.id === startOpenId); if (a?.status === "accepted" && !enrolmentOf(a)) { setFolder("decided"); setMailer({ people: [a], start: "code" }); } }, []);
  const [accepting, setAccepting] = useState(null);
  const [acceptError, setAcceptError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  // Says plainly whether an email really went out (and why not, if it didn't).
  const [emailNote, setEmailNote] = useState(null);
  const [folder, setFolder] = useState("pending");
  const course = (id) => courses.find((c) => c.id === id);
  // Her coupons (readable only by her login) -- used to tell whether a code an applicant typed really works.
  const [coupons, setCoupons] = useState([]);
  useEffect(() => { fetchCoupons().then(setCoupons).catch((e) => console.error("couldn't load coupons", e)); }, []);
  // What an applicant's typed code really means (a near-miss like FJO10 for FJ010 is matched to the one coupon it must be).
  const couponInfoOf = (a) => interpretCode(a.answers, a.courseId, coupons);
  async function resendAccess(a) {
    const stu = (students || []).find((s) => s.email.toLowerCase() === a.email.toLowerCase());
    const code = stu?.enrollments.find((e) => e.courseId === a.courseId)?.code;
    if (!code) { setEmailNote({ ok: false, text: `Couldn't find ${a.name}'s access code. Open them in Students to see or reissue it.` }); return; }
    const out = await sendAcceptanceEmail({ email: a.email, name: a.name, courseName: course(a.courseId)?.title || "your course", accessCode: code, loginUrl: window.location.origin, couponWording: isCouponApplicant(a, course(a.courseId)) });
    setEmailNote(out.ok ? { ok: true, text: `Access-code email re-sent to ${a.email} ✓` } : { ok: false, text: `Still couldn't send it (${out.message}).` });
  }
  // A separate stage from Accept, not a replacement for it -- this tells
  // them what to pay and sends no access code. She confirms the transfer
  // herself (no payment gateway involved) and only then clicks Accept,
  // same as for any other applicant.
  // She chooses which email goes out: "payment" (fee + her account details) or "coupon" (no money).
  // The choice is saved with the application so the student's own screens match the email.
  async function markReviewed(a, mode, opts = {}) {
    const info = couponInfoOf(a);
    const withoutRoute = (a.answers || []).filter((x) => x !== ROUTE_COUPON && x !== ROUTE_PAYMENT && !(typeof x === "string" && x.startsWith(FIXCODE_PREFIX)));
    // For the coupon email: the REAL coupon code goes in the email and is filled in on the student's page.
    // Someone with no working code gets the one she picked for them.
    const sendCode = mode !== "coupon" ? "" : info?.valid ? info.code : String(opts.giveCode || "").toUpperCase();
    const newAnswers = [...withoutRoute, mode === "coupon" ? ROUTE_COUPON : ROUTE_PAYMENT, ...(sendCode && (info?.corrected || !info?.valid) ? [FIXCODE_PREFIX + sendCode] : [])];
    const apply = async () => {
      if (a.status === "receipt") return; // they have already paid or confirmed: only the email goes again
      setApplicants((prev) => prev.map((x) => x.id === a.id ? { ...x, status: "reviewed", answers: newAnswers } : x));
      try { await setApplicantAnswers(a.id, newAnswers); } catch (e) { console.error("couldn't save the review choice", e); }
    };
    // One at a time: mark first, then email. In a bulk send: email first, so a person whose email
    // didn't go out stays in "New" and you can see exactly who is left.
    if (opts.byHand) { await apply(); const it = reviewItem(a, mode, sendCode); if (!opts.silent) showQueue([it]); return it; }
    if (!opts.emailFirst) await apply();
    const out = await sendApplicationReviewedEmail({ email: a.email, name: a.name, courseName: course(a.courseId)?.title, price: course(a.courseId)?.price, couponCourse: mode === "coupon", couponCode: sendCode });
    if (opts.emailFirst && out?.ok) await apply();
    if (opts.silent) return out?.ok ? true : out?.message || "unknown reason";
    if (!opts.silent) setEmailNote(out?.ok ? { ok: true, text: `${mode === "coupon" ? "Coupon email (no fee mentioned)" : "Payment-info email"} sent to ${a.email} ✓` } : { ok: false, text: `Marked reviewed, but the payment email did NOT go out (${out?.message || "unknown reason"}).` });
    return !!out?.ok;
  }
  // ---- Sending the coupon email to many people at once (with a preview first).
  const [selected, setSelected] = useState(() => new Set());
  const [bulk, setBulk] = useState(null); // null | { phase: "confirm" } | { phase: "sending", i, total } | { phase: "done", sent, failed, notTried }
  const toggleSel = (id) => setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selectedPeople = () => applicants.filter((a) => selected.has(a.id) && a.status !== "accepted" && a.status !== "declined");
  // Sends (or writes, for her Gmail) one email to one person. Gives back { ok, item, message }.
  async function sendOne(a, mail, byHand, giveCode, cohortId) {
    if (mail === "code") {
      const r = await onAccept(a, cohortId, { byHand });
      if (typeof r === "string") return { ok: false, message: r };
      return byHand ? { ok: true, item: codeItem(a, r.code) } : { ok: !!r?.emailOk, accepted: true, message: r?.emailMessage };
    }
    if (mail === "welcome") {
      if (byHand) return { ok: true, item: gmailItem("welcome", a, {}) };
      const out = await sendWelcomeEmail({ email: a.email, name: a.name, courseName: course(a.courseId)?.title || "your course" }); return { ok: !!out?.ok, message: out?.message };
    }
    if (byHand) return { ok: true, item: await markReviewed(a, mail, { byHand: true, silent: true, giveCode }) };
    const res = await markReviewed(a, mail, { emailFirst: true, silent: true, giveCode }); return { ok: res === true, message: typeof res === "string" ? res : "" };
  }
  async function sendMail(people, mail, byHand, giveCode, cohortId) {
    setQueue(null); setEmailNote(null); setAcceptError("");
    const one = people.length === 1; if (one) setAccepting(people[0].id); else { setSelecting(false); setOpenId(null); window.scrollTo({ top: 0 }); }
    const sent = [], failed = [], items = []; let strikes = 0, stoppedAt = -1, why = "", accepted = false;
    for (let k = 0; k < people.length; k++) {
      if (!one) setBulk({ phase: "sending", i: k + 1, total: people.length, byHand });
      const r = await sendOne(people[k], mail, byHand, giveCode, cohortId);
      if (r.ok) { sent.push(people[k]); if (r.item) items.push(r.item); strikes = 0; } else { failed.push(people[k]); accepted = accepted || !!r.accepted; why = r.message || why; strikes += 1; if (strikes >= 3) { stoppedAt = k + 1; break; } }
      if (!byHand && !one) await new Promise((x) => setTimeout(x, 450));
    }
    setAccepting(null); setSelected(new Set());
    if (one) {
      const a = people[0], name = String(a.name).trim(), label = MAILS.find((m) => m.key === mail).label.toLowerCase();
      if (items.length) { showQueue(items); return; }
      if (failed.length && mail === "code" && !accepted) { setAcceptError(why); return; }
      if (failed.length === 0 || mail === "code") { setOpenId(null); window.scrollTo({ top: 0 }); }
      setEmailNote(sent.length ? { ok: true, text: `${mail === "code" ? `Accepted ${name}. ` : ""}The "${label}" email was sent to ${a.email}.` } : { ok: false, text: `${accepted ? `${name} is accepted, but the` : "The"} email did NOT go out (${why || "unknown reason"}). ${accepted ? 'Go to Decided and press "Send access code" beside their name to send it from your Gmail.' : "You can send it from your Gmail instead."}` });
      return;
    }
    const notTried = stoppedAt >= 0 ? people.slice(stoppedAt) : [];
    if (items.length) showQueue(items);
    if (byHand && failed.length + notTried.length === 0) setBulk(null);
    else setBulk({ phase: "done", mail, byHand, why, giveCode, cohortId, sent, failed, notTried });
  }
  function decline(a) { setApplicants((prev) => prev.map((x) => x.id === a.id ? { ...x, status: "declined" } : x)); }
  function confirmRemove(id) { onRemove(id); setConfirmDeleteId(null); setOpenId(null); }
  // Earlier applications from the same email -- a reapplication is its own
  // entry, with a note pointing back at the ones before it.
  const priorLinesOf = (a) => applicants.filter((x) => x.id !== a.id && x.email.toLowerCase() === a.email.toLowerCase() && (x.createdAt || "") < (a.createdAt || "")).map((x) => `${course(x.courseId)?.title || "A course"} — ${x.status}${x.createdAt ? ", " + new Date(x.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : ""}`);
  // Course filter: applies to every folder, its counts and the "tick everyone" shortcuts.
  const [courseFilter, setCourseFilter] = useState("all");
  const inCourse = courseFilter === "all" ? applicants : applicants.filter((a) => a.courseId === courseFilter);
  const pending = inCourse.filter((a) => a.status === "pending");
  const reviewing = inCourse.filter((a) => a.status === "reviewed");
  const receipts = inCourse.filter((a) => a.status === "receipt");
  const resolved = inCourse.filter((a) => a.status === "accepted" || a.status === "declined");
  const rowProps = { cohorts, accepting, acceptError, onSend: (x, start) => setMailer({ people: [x], start }), onDecline: (x) => { decline(x); setOpenId(null); }, confirmDeleteId, setConfirmDeleteId };
  // Has an accepted person opened their course with the code? If someone was accepted for the same
  // course twice, only the newest application carries the label.
  const newestFor = {}; for (const a of applicants) if (a.status === "accepted") { const k = `${a.email.toLowerCase()}|${a.courseId}`; if (!newestFor[k] || (a.createdAt || "") > (newestFor[k].createdAt || "")) newestFor[k] = a; }
  const codeState = (a) => { if (a.status !== "accepted") return null; const e = enrolmentOf(a); if (!e) return "gone"; if (newestFor[`${a.email.toLowerCase()}|${a.courseId}`]?.id !== a.id) return "earlier"; return codeNotUsed(e) && e.code ? "unused" : "used"; };
  // Whoever has waited longest comes first.
  const unusedList = resolved.filter((a) => codeState(a) === "unused").sort((x, y) => acceptedAt(enrolmentOf(x)) - acceptedAt(enrolmentOf(y)));
  const [decidedView, setDecidedView] = useState("all");
  // Searching looks through every applicant, whichever folder or course they are under.
  const [find, setFind] = useState(""); const searching = !!find.trim();
  const found = searching ? applicants.filter((a) => finds(find, [a.name, a.email], applicantPhone(a, course(a.courseId)))) : [];
  const isDecided = (a) => a.status === "accepted" || a.status === "declined";
  const decidedShow = decidedView === "unused" && unusedList.length === 0 ? "all" : decidedView;
  const decidedList = decidedShow === "unused" ? unusedList : decidedShow === "used" ? resolved.filter((a) => codeState(a) === "used") : decidedShow === "declined" ? resolved.filter((a) => a.status === "declined") : [...unusedList, ...resolved.filter((a) => codeState(a) !== "unused")];
  // Folders, same idea as Submissions: she opens the one she's working on.
  const folders = [
    { key: "pending", label: "New", list: pending, empty: "No new applications." },
    { key: "reviewed", label: "Awaiting payment", list: reviewing, empty: "Nobody is waiting to pay right now." },
    { key: "opened", label: "Opened the page", list: reviewing.filter((a) => a.openedAt), empty: "Nobody has opened their reviewed page yet (or the small tracking set-up hasn't been run — see the note I sent you)." },
    { key: "receipt", label: "Receipt uploaded", list: receipts, empty: "No receipts waiting for you." },
    { key: "coupon", label: "Used a coupon", list: inCourse.filter((a) => a.status !== "accepted" && a.status !== "declined" && (couponFromAnswers(a.answers) || routeOf(a.answers) === "coupon")), empty: "Nobody who is still in progress has used a coupon code." },
    { key: "decided", label: "Decided", list: resolved, empty: "Nothing decided yet." },
  ];
  const activeFolder = folders.find((f) => f.key === folder) || folders[0];
  const openList = searching ? found.filter((a) => !isDecided(a)) : activeFolder.key === "decided" ? [] : activeFolder.list;
  const closedList = searching ? found.filter(isDecided) : activeFolder.key === "decided" ? decidedList : [];
  // The coupon email only goes to people who are still new.
  const canCoupon = (searching || activeFolder.key === "pending" || activeFolder.key === "coupon") && openList.some((a) => a.status === "pending");
  // Does this person belong in the folder that's open? (Used for the numbers beside each course.)
  const folderHas = (a) => ({
    pending: a.status === "pending", reviewed: a.status === "reviewed", opened: a.status === "reviewed" && !!a.openedAt, receipt: a.status === "receipt",
    coupon: a.status !== "accepted" && a.status !== "declined" && !!(couponFromAnswers(a.answers) || routeOf(a.answers) === "coupon"),
    decided: a.status === "accepted" || a.status === "declined",
  })[activeFolder.key];
  // The first time this page opens, land on whatever needs her most.
  const pickedRef = useRef(false);
  useEffect(() => {
    if (pickedRef.current || applicants.length === 0) return;
    pickedRef.current = true;
    const first = [receipts, pending, reviewing].findIndex((l) => l.length > 0);
    if (first >= 0) setFolder(["receipt", "pending", "reviewed"][first]);
  }, [applicants.length]);
  const stageOf = (a) => ({ pending: "New", reviewed: routeOf(a.answers) === "coupon" || isCouponApplicant(a, course(a.courseId)) ? "Reviewed, confirming their place" : "Reviewed, awaiting payment", receipt: "Receipt uploaded", accepted: "Accepted", declined: "Declined" })[a.status] || a.status;
  const plainAnswers = (a) => { const qs = course(a.courseId)?.applicationQuestions || []; return (a.answers || []).filter((x) => typeof x === "string" && !/^(ROUTE|FIXCODE|COUPON):/.test(x)).map((x, i) => `${String(qs[i]?.label ?? qs[i] ?? `Answer ${i + 1}`).trim()}: ${x}`).join("\n"); };
  const applicantColumns = [
    { key: "name", label: "Name", get: (a) => String(a.name || "").trim() }, { key: "email", label: "Email", get: (a) => a.email }, { key: "phone", label: "Phone", get: (a) => showPhone(applicantPhone(a, course(a.courseId))) },
    { key: "course", label: "Course", get: (a) => course(a.courseId)?.title || "" }, { key: "stage", label: "Stage", get: stageOf }, { key: "used", label: "Used access code", get: (a) => ({ used: "Yes", unused: "No" })[codeState(a)] || "" }, { key: "coupon", label: "Coupon code", get: (a) => couponFromAnswers(a.answers) || a.couponCode || "" },
    { key: "date", label: "Applied on", get: (a) => a.createdAt ? new Date(a.createdAt).toISOString().slice(0, 10) : "" }, { key: "answers", label: "Their answers", get: plainAnswers },
  ];
  const applicantPresets = [{ label: "Name and email", keys: ["name", "email"] }, { label: "Name and phone", keys: ["name", "phone"] }, { label: "Name, email, phone, course", keys: ["name", "email", "phone", "course"] }, { label: "Everything", keys: applicantColumns.map((c) => c.key) }];
  const dialogs = <>{ask && <SendChoice ask={ask} onClose={() => setAsk(null)} />}{mailer && <MailDialog people={mailer.people} start={mailer.start} courses={courses} cohorts={cohorts} coupons={coupons} couponInfoOf={couponInfoOf} studentOf={studentOf} onSend={sendMail} onClose={() => setMailer(null)} />}{emailNote && openId && <div className="rounded-xl px-5 py-3 mb-5 text-[14px]" role="status" style={{ background: emailNote.ok ? "var(--good-bg)" : "var(--bad-bg)", color: emailNote.ok ? "var(--good)" : "var(--bad)", fontWeight: 600 }}>{emailNote.text}</div>}</>;
  const openApp = openId ? applicants.find((x) => x.id === openId) : null;
  if (openApp && openApp.status !== "accepted" && openApp.status !== "declined") {
    return (
      <div className="max-w-[760px]">
        <button onClick={() => setOpenId(null)} className="flex items-center gap-1.5 text-[13px] mb-5" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to applicants</button>
        {dialogs}
        <ApplicantRow key={openApp.id} page like={alike(openApp, students || [])} known={studentOf(openApp)} allCourses={courses} a={openApp} priorLines={priorLinesOf(openApp)} course={course(openApp.courseId)} open onToggleOpen={() => {}} onConfirmRemove={() => confirmRemove(openApp.id)} couponInfo={couponInfoOf(openApp)} {...rowProps} />
      </div>
    );
  }
  return (
    <>
      <SectionHeader eyebrow="Review queue" title="Applicants" />
      {accepting && <div role="status" className="rounded-xl px-5 py-3 mb-5 text-[14px]" style={{ background: "var(--tint)", fontWeight: 600 }}>Accepting them and sending the email…</div>}
      {emailNote && <div className="rounded-xl px-5 py-3 mb-5 text-[14px] flex items-start justify-between gap-3" style={{ background: emailNote.ok ? "var(--good-bg)" : "var(--bad-bg)", color: emailNote.ok ? "var(--good)" : "var(--bad)", fontWeight: 600 }}><span>{emailNote.text}</span><button onClick={() => setEmailNote(null)}><X size={14} /></button></div>}
      {bulk && (
        <div className="rounded-2xl p-5 mb-6" style={{ background: "var(--card)", border: "1.5px solid var(--accent)" }}>
          {bulk.phase === "sending" && <div><div className="f-display text-[19px]" style={{ fontWeight: 600 }}>{bulk.byHand ? "Writing" : "Sending"} {bulk.i} of {bulk.total}…</div><div className="text-[13.5px] mt-1" style={{ color: "var(--mut)" }}>Please keep this page open until it finishes.</div><div className="rounded-full overflow-hidden mt-3" style={{ height: 8, background: "var(--tint)" }}><div style={{ width: `${Math.round((bulk.i / Math.max(1, bulk.total)) * 100)}%`, height: "100%", background: "var(--fill)", transition: "width .3s" }} /></div></div>}
          {bulk.phase === "done" && (
            <>
              <div className="f-display text-[19px] mb-1" style={{ fontWeight: 600 }}>{bulk.sent.length} {bulk.byHand ? "written for your Gmail" : "sent"}{bulk.failed.length ? `, ${bulk.failed.length} ${bulk.byHand ? "could not be written" : "did not go out"}` : ""}.</div>
              {bulk.sent.length > 0 && !bulk.byHand && <><BulkNames title={`Sent (${bulk.sent.length})`} people={bulk.sent} color="var(--good)" /><div className="text-[13.5px] mb-3" style={{ color: "var(--mut)" }}>{bulk.mail === "code" ? "They are accepted, and now in Decided." : bulk.mail === "welcome" ? "They stay where they were." : "They are now in Awaiting payment."}</div></>}
              {bulk.failed.length > 0 && <><BulkNames title={`Did not go out (${bulk.failed.length})`} people={bulk.failed} color="var(--bad)" /><div className="text-[13.5px] mb-3" style={{ color: "var(--mut)" }}>{bulk.why ? `Reason: ${bulk.why}. ` : ""}{bulk.mail === "code" && !bulk.byHand ? "Anyone who was accepted is in Decided, where you can write their access code email for your Gmail." : "Nothing changed for them, so you can try again."}</div></>}
              {bulk.notTried.length > 0 && <><BulkNames title={`Not tried yet (${bulk.notTried.length})`} people={bulk.notTried} color="var(--warn)" /><div className="text-[13.5px] mb-3" style={{ color: "var(--mut)" }}>I stopped after three failures in a row. Your daily email limit may be used up.</div></>}
              {!bulk.byHand && bulk.failed.length + bulk.notTried.length > 0 && <button onClick={() => sendMail([...bulk.failed, ...bulk.notTried], bulk.mail, true, bulk.giveCode, bulk.cohortId)} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] mt-1 mr-3">Send these from my Gmail instead</button>}
              <button onClick={() => setBulk(null)} className="btn-soft rounded-lg px-5 py-2.5 text-[14px] mt-1">Close</button>
            </>)}
        </div>
      )}
      {queue && <GmailQueue key={queue.map((q) => q.id).join()} items={queue} onClose={() => setQueue(null)} />}
      <SearchBox className="mb-4" value={find} onChange={(v) => { setFind(v); setPicking(false); }} placeholder="Search a name or email" />
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        {searching ? <div role="status" className="text-[15px]" style={{ flex: "1 1 220px" }}>{found.length === 0 ? `Nobody found for "${find.trim()}". Check the spelling, or try part of the name or the email.` : `${found.length} ${found.length === 1 ? "application" : "applications"} found in all applicants.`}</div> : <button onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="card rounded-xl px-4 text-left flex items-center gap-4 min-w-0" style={{ minHeight: 56, maxWidth: "100%" }}>
          <span className="min-w-0"><span className="block text-[16px]" style={{ fontWeight: 600 }}>{activeFolder.label} <span style={{ color: "var(--mut)", fontWeight: 500 }}>({activeFolder.list.length})</span></span><span className="block text-[13px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{courseFilter === "all" ? "All courses" : course(courseFilter)?.title}</span></span>
          <ChevronDown size={18} color="var(--mut)" style={{ flexShrink: 0, transform: picking ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
        </button>}
        <div className="flex items-center gap-2 flex-wrap">{openList.length + closedList.length > 0 && <button onClick={() => { setSelecting((v) => !v); setSelected(new Set()); }} className="btn-soft rounded-lg px-5 text-[14px]" style={{ minHeight: 46, fontWeight: 600 }}>{selecting ? "Done" : "Select"}</button>}
        <DownloadButton title="Download applicants" file="applicants" columns={applicantColumns} presets={applicantPresets} scopes={[...(searching ? [{ label: "Search results", rows: found }] : []), ...(selected.size ? [{ label: "People I selected", rows: applicants.filter((a) => selected.has(a.id)) }] : []), { label: activeFolder.label, rows: activeFolder.list }, ...(unusedList.length ? [{ label: "Code not used", rows: unusedList }] : []), { label: courseFilter === "all" ? "All applicants" : `All for ${course(courseFilter)?.title}`, rows: inCourse }]} />
        </div>
      </div>
      {picking && (
        <div className="card rounded-2xl p-5 mb-5 grid sm:grid-cols-2 gap-x-8 gap-y-5 modal-in" role="region" aria-label="Choose who to show">
          {[{ t: "Show", items: folders.map((f) => ({ id: f.key, label: f.label, n: f.list.length, on: folder === f.key, go: () => setFolder(f.key) })) },
            { t: "Course", items: [{ id: "all", title: "All courses" }, ...courses].map((c) => ({ id: c.id, label: c.title, n: applicants.filter((a) => (c.id === "all" || a.courseId === c.id) && folderHas(a)).length, on: courseFilter === c.id, go: () => setCourseFilter(c.id) })) }].map((g) => (
            <div key={g.t} role="group" aria-label={g.t} className="min-w-0"><div className="text-[14px] mb-1.5 px-3" style={{ color: "var(--mut)" }}>{g.t}</div>
              {g.items.map((x) => <button key={x.id} aria-pressed={x.on} onClick={() => { x.go(); setSelected(new Set()); }} className="w-full flex items-center justify-between gap-3 rounded-lg px-3 text-left text-[15px]" style={{ minHeight: 44, background: x.on ? "color-mix(in srgb, var(--accent) 12%, var(--card))" : "transparent", color: x.on ? "var(--accent)" : undefined, fontWeight: x.on ? 700 : 500 }}><span className="min-w-0" style={{ overflowWrap: "anywhere" }}>{x.label}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{x.n}</span></button>)}
            </div>))}
          <div className="sm:col-span-2"><button onClick={() => setPicking(false)} className="btn-primary rounded-lg px-6 text-[14px]" style={{ minHeight: 46 }}>Show {activeFolder.list.length} {activeFolder.list.length === 1 ? "person" : "people"}</button></div>
        </div>
      )}
      {dialogs}
      {selecting && openList.length + closedList.length > 0 && (
        <div className="modal-in rounded-xl px-4 py-3 mb-4 flex items-center gap-3 flex-wrap text-[13.5px]" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          <span style={{ fontWeight: 600 }}>{selected.size > 0 ? `${selected.size} selected` : "Choose people below"}</span>
          <button onClick={() => setSelected(new Set([...openList, ...closedList].map((a) => a.id)))} className="btn-soft rounded-lg px-4 text-[13px]" style={{ minHeight: 40 }}>Select everyone here</button>
          {canCoupon && [["With a working coupon", (a) => !!couponInfoOf(a)?.valid], ["Without a coupon", (a) => !couponInfoOf(a)?.valid]].map(([label, test]) => { const l = openList.filter((a) => a.status === "pending" && test(a)); return l.length > 0 && <button key={label} onClick={() => setSelected(new Set(l.map((a) => a.id)))} className="btn-soft rounded-lg px-4 text-[13px]" style={{ minHeight: 40 }}>{label} ({l.length})</button>; })}
          {selected.size > 0 && <><EmailMany people={applicants.filter((a) => selected.has(a.id))} />{selectedPeople().length > 0 && <button onClick={() => { const l = selectedPeople(); setMailer({ people: l, start: l.every((a) => a.status !== "pending") ? "code" : l.some((a) => couponInfoOf(a)?.valid) ? "coupon" : "payment" }); }} className="btn-primary rounded-lg px-4 text-[14px]" style={{ minHeight: 44 }}>Send an email to {selectedPeople().length}</button>}<button onClick={() => setSelected(new Set())} className="px-2 text-[13px]" style={{ color: "var(--mut)", minHeight: 40 }}>Clear</button></>}
        </div>
      )}
      {openList.length > 0 && <div className="flex flex-col gap-3 mb-10">{openList.map((a) => (
        <div key={a.id} className="flex items-center gap-3">
        {selecting && <input type="checkbox" aria-label={`Tick ${a.name}`} checked={selected.has(a.id)} onChange={() => toggleSel(a.id)} style={{ width: 20, height: 20, flexShrink: 0 }} />}
        <button onClick={() => { setOpenId(a.id); window.scrollTo({ top: 0 }); }} className="card rounded-2xl px-5 py-4 w-full text-left flex items-center justify-between gap-4 flex-wrap" style={{ transition: "box-shadow .15s", flex: 1, minWidth: 0 }}>
          <div className="min-w-0" style={{ flex: "1 1 260px" }}>
            <div className="text-[16px]" style={{ fontWeight: 600 }}>{a.name} {studentOf(a) && <span className="f-code text-[10px] tint-badge px-2 py-0.5 rounded-full ml-1">Already a student{cohortNames(cohorts, studentOf(a)) ? `, ${cohortNames(cohorts, studentOf(a))}` : ""}</span>}{couponFromAnswers(a.answers) && <span className="f-code text-[10px] px-2 py-0.5 rounded-full ml-1" style={{ background: couponInfoOf(a)?.valid ? "var(--good-bg)" : "var(--tint)", color: couponInfoOf(a)?.valid ? "var(--good)" : "var(--mut)", fontWeight: 600 }}>Coupon {couponFromAnswers(a.answers)}{couponInfoOf(a)?.corrected && couponInfoOf(a).code ? ` → ${couponInfoOf(a).code}` : ""}{couponInfoOf(a) ? (couponInfoOf(a).valid ? ` · ${couponInfoOf(a).percent}% OFF` : " · NOT VALID") : ""}</span>}{priorLinesOf(a).length > 0 && <span className="f-code text-[10px] px-2 py-0.5 rounded-full ml-1" style={{ background: "var(--warn-bg)", color: "var(--warn)", fontWeight: 600 }}>Reapplied · #{priorLinesOf(a).length + 1}</span>}</div>
            <div className="text-[13px] mt-0.5" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{a.email} · {course(a.courseId)?.title}{a.createdAt && <> · applied {formatDateTime(a.createdAt)}</>}</div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {a.status === "receipt" && a.amountDue != null && <span className="text-[13px]" style={{ fontWeight: 600, color: "var(--good)" }}>{a.discountPercent === 100 ? "Free" : formatLikePrice(course(a.courseId)?.price, Number(a.amountDue))}{a.couponCode ? ` · ${a.couponCode}` : ""}</span>}
            {a.status === "reviewed" && a.openedAt && <span className="f-code text-[10px] px-2.5 py-1 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Opened the page</span>}
            {a.status === "reviewed" && <span className="f-code text-[10px] px-2.5 py-1 rounded-full" style={{ background: "var(--tint)", color: "var(--mut)", fontWeight: 600 }}>{(routeOf(a.answers) === "coupon" || (routeOf(a.answers) !== "payment" && couponInfoOf(a)?.valid && couponInfoOf(a)?.percent === 100)) ? "Confirming their place" : "Awaiting payment"}</span>}
            {a.status === "receipt" && <span className="f-code text-[10px] px-2.5 py-1 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>{a.discountPercent === 100 ? "Free · ready to accept" : "Receipt uploaded"}</span>}
            {a.status === "pending" && <span className="f-code text-[10px] px-2.5 py-1 rounded-full tint-badge" style={{ fontWeight: 600 }}>New</span>}
            <ChevronRight size={18} color="var(--mut2)" />
          </div>
        </button>
        </div>
      ))}</div>}
      {!searching && activeFolder.key === "decided" && unusedList.length > 0 && (
        <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3 flex-wrap text-[14px]" style={{ background: "var(--bad-bg)", border: "1px solid var(--line)" }}>
          <span style={{ color: "var(--bad)" }}><strong>{unusedList.length} accepted {unusedList.length === 1 ? "person hasn't" : "people haven't"} used their access code yet.</strong> They are marked in red below.</span>
          <button onClick={() => showQueue(unusedList.map((a) => codeItem(a, enrolmentOf(a).code)))} className="btn-primary rounded-lg px-4 text-[14px]" style={{ minHeight: 44 }}>Write their access code {unusedList.length === 1 ? "email" : "emails"}</button>
        </div>)}
      {!searching && activeFolder.key === "decided" && resolved.length > 0 && <div className="flex gap-2 flex-wrap mb-4" role="group" aria-label="Show">{[["all", "Everyone", resolved], ["unused", "Code not used", unusedList], ["used", "Code used", resolved.filter((a) => codeState(a) === "used")], ["declined", "Declined", resolved.filter((a) => a.status === "declined")]].filter(([k, , l]) => k === "all" || l.length > 0).map(([k, t, l]) => <button key={k} aria-pressed={decidedShow === k} onClick={() => { setDecidedView(k); setSelected(new Set()); }} className="rounded-full px-4 text-[14px]" style={{ minHeight: 44, fontWeight: 500, background: decidedShow === k ? "var(--fill)" : "var(--tint)", color: decidedShow === k ? "#FAF6EC" : "var(--ink2)" }}>{t} ({l.length})</button>)}</div>}
      {!searching && activeFolder.key === "decided" && resolved.length === 0 && <div className="text-[15px]" style={{ color: "var(--mut2)" }}>{activeFolder.empty}</div>}
      {closedList.length > 0 && <div className="flex flex-col gap-2">{closedList.map((a) => { const st = codeState(a), e = enrolmentOf(a), title = course(a.courseId)?.title || "your course"; return (
        <div key={a.id} className="flex items-center gap-3">
        {selecting && <input type="checkbox" aria-label={`Tick ${String(a.name).trim()}`} checked={selected.has(a.id)} onChange={() => toggleSel(a.id)} style={{ width: 20, height: 20, flexShrink: 0 }} />}
        <div className="flex items-center justify-between gap-x-4 gap-y-2 flex-wrap px-5 py-3 rounded-xl text-[14px]" style={{ flex: 1, minWidth: 0, background: st === "unused" ? "var(--card)" : "var(--tint)", border: `1.5px solid ${st === "unused" ? "var(--bad)" : "transparent"}` }}>
          <div className="min-w-0" style={{ flex: "1 1 230px" }}>
            <div className="flex items-center gap-2 flex-wrap"><span className="text-[15px]" style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{String(a.name).trim()}</span>{(st === "used" || st === "unused") && <CodeTag used={st === "used"} />}{a.status === "declined" && <span className="text-[13px]" style={{ color: "var(--mut)" }}>Declined</span>}{st === "gone" && <span className="text-[13px]" style={{ color: "var(--mut)" }}>{studentOf(a) ? "Accepted, but this course is not in their account" : "Accepted, but not in Students any more"}</span>}{st === "earlier" && <span className="text-[13px]" style={{ color: "var(--mut)" }}>Earlier application</span>}{a.couponCode && <span className="text-[13px] px-3 py-1 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Coupon {a.couponCode} · {a.discountPercent}% off</span>}</div>
            <div className="text-[14px] mt-0.5" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{a.email}</div>
            <div className="text-[14px]" style={{ color: "var(--mut)" }}>{[title, st === "unused" ? acceptedAgo(e) : ""].filter(Boolean).join(". ")}</div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {st === "unused" && <WhatsAppButton phone={applicantPhone(a, course(a.courseId))} name={a.name} label="Remind on WhatsApp" text={reminderText({ name: a.name, course: title, code: e.code, link: window.location.origin })} />}
            {st === "gone" ? <button onClick={() => setMailer({ people: [a], start: "code" })} className="btn-primary text-[14px] px-4 rounded-lg" style={{ fontWeight: 600, minHeight: 44 }}>{studentOf(a) ? "Add the course to their account" : "Accept again"}</button> : a.status === "accepted" && <button onClick={() => { const code = e?.code; if (!code) { resendAccess(a); return; } setAsk({ title: `Send ${String(a.name).trim()} their access code again`, note: `Their code is ${code}.`, run: (byHand) => byHand ? showQueue([codeItem(a, code)]) : resendAccess(a) }); }} className="text-[14px] px-4 rounded-lg" style={{ background: st === "unused" ? "var(--tint)" : "var(--card)", color: "var(--ink2)", fontWeight: 600, minHeight: 44 }}>Send access code</button>}
            {confirmDeleteId === a.id ? (
              <div className="flex items-center gap-2 text-[14px]"><span style={{ color: "var(--bad)" }}>Delete?</span><button onClick={() => confirmRemove(a.id)} style={{ color: "var(--bad)", fontWeight: 600, minHeight: 44, padding: "0 8px" }}>Yes</button><button onClick={() => setConfirmDeleteId(null)} style={{ color: "var(--mut)", minHeight: 44, padding: "0 8px" }}>No</button></div>
            ) : (
              <button aria-label={`Delete ${String(a.name).trim()}'s application`} onClick={() => setConfirmDeleteId(a.id)} style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}><Trash2 size={16} color="var(--bad)" /></button>
            )}
          </div>
        </div>
        </div>
      ); })}</div>}
    </>
  );
}

// Moves people's courses from one cohort to another. Progress, submissions and codes stay as they are.
// `only` = one course of one person; otherwise she picks which course to move for everyone ticked.
function MoveDialog({ students, only = null, from = "all", courses, cohorts, setStudents, onClose, onDone }) {
  const ref = useRef(null); const [to, setTo] = useState(""); const [courseId, setCourseId] = useState("all");
  useEffect(() => { ref.current?.showModal?.(); }, []);
  const title = (id) => courses.find((c) => c.id === id)?.title || "Course";
  const offered = [...new Set(students.flatMap((s) => s.enrollments.map((e) => e.courseId)))];
  // When she is looking at one cohort, only the courses in that cohort move.
  const rows = students.flatMap((s) => s.enrollments.filter((e) => only ? e.id === only : (courseId === "all" || e.courseId === courseId) && (from === "all" || enrolCohort(s, e) === from)).map((e) => ({ s, e, now: enrolCohort(s, e) })));
  const moving = rows.filter((r) => to && r.now !== to); const co = cohorts.find((c) => c.id === to);
  const missing = co ? [...new Set(moving.map((r) => r.e.courseId))].filter((id) => !(co.courseIds || []).includes(id)) : [];
  const shut = co ? [...new Set(moving.filter((r) => r.e.status === "active").map((r) => r.e.courseId))].filter((id) => !missing.includes(id) && !(co.unlockedCourseIds || []).includes(id)) : [];
  const people = new Set(moving.map((r) => r.s.id)).size;
  function go() {
    const by = {}; for (const r of moving) (by[r.s.id] ||= []).push(r.e.id);
    setStudents((prev) => prev.map((s) => by[s.id] ? moveCourses(s, by[s.id], to) : s)); onClose(); onDone?.(people, co.name);
  }
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="modal-in" aria-label="Move to another cohort" style={{ border: 0, padding: 0, margin: "auto", borderRadius: 22, width: "min(94vw, 540px)", maxHeight: "92vh", color: "var(--ink)", background: "var(--card)" }}>
      <div className="p-6 grid gap-4">
        <div className="f-display text-[21px]" style={{ lineHeight: 1.25, overflowWrap: "anywhere" }}>{students.length === 1 ? `Move ${String(students[0].name).trim()} to another cohort` : `Move ${students.length} people to another cohort`}</div>
        {!only && offered.length > 1 && <SelectF label="Which course should move?" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={[{ value: "all", label: "All their courses" }, ...offered.map((id) => ({ value: id, label: title(id) }))]} />}
        <SelectF label="Move to" value={to} onChange={(e) => setTo(e.target.value)} options={[{ value: "", label: "Choose a cohort" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />
        <div className="rounded-xl" style={{ border: "1px solid var(--line)", maxHeight: 240, overflowY: "auto" }}>{rows.map((r) => <div key={r.s.id + r.e.id} className="px-4 py-2.5 text-[14px]" style={{ borderBottom: "1px solid var(--tint)" }}>{students.length > 1 && <span className="block" style={{ fontWeight: 600 }}>{String(r.s.name).trim()}</span>}<span className="block">{title(r.e.courseId)}</span><span className="block text-[13.5px]" style={{ color: "var(--mut)" }}>{!to ? `Now in ${cohortName(cohorts, r.now) || "no cohort"}` : r.now === to ? `Already in ${co.name}` : `${cohortName(cohorts, r.now) || "No cohort"} to ${co.name}`}</span></div>)}{rows.length === 0 && <div className="px-4 py-3 text-[14px]" style={{ color: "var(--mut)" }}>None of them take that course here.</div>}</div>
        {missing.map((id) => <div key={id} className="text-[13.5px]" style={{ color: "var(--warn)" }}>{title(id)} is not one of the courses in {co.name} yet. Add it under Cohorts, or their lessons will be locked.</div>)}
        {shut.map((id) => <div key={id} className="text-[13.5px]" style={{ color: "var(--warn)" }}>{title(id)} is locked for {co.name}, so their lessons close until you unlock it under Cohorts.</div>)}
        <div className="text-[13.5px]" style={{ color: "var(--mut)" }}>Their progress, scores and access codes stay the same.</div>
        <div className="flex gap-3 flex-wrap"><button disabled={moving.length === 0} onClick={go} className="btn-primary rounded-xl px-6 text-[15px]" style={{ minHeight: 48 }}>{moving.length ? `Move ${people === 1 && students.length === 1 ? "them" : `${people} ${people === 1 ? "person" : "people"}`}` : "Move"}</button><button onClick={onClose} className="px-4 text-[15px]" style={{ minHeight: 48, color: "var(--mut)" }}>Cancel</button></div>
      </div>
    </dialog>
  );
}
export function CohortsTab({ cohorts, setCohorts, courses, students, setStudents }) {
  const [showAdd, setShowAdd] = useState(false); const [openId, setOpenId] = useState(null); const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState(""); const [startDate, setStartDate] = useState(""); const [endDate, setEndDate] = useState(""); const [courseIds, setCourseIds] = useState([]);
  const [moving, setMoving] = useState(null); const [find, setFind] = useState(""); const searching = !!find.trim();
  const found = searching ? students.filter((s) => finds(find, [s.name, s.email, s.studentId])) : [];
  const memberRow = (s, e, withCohort) => <div key={s.id + (e?.id || "")} className="flex items-center justify-between gap-3 flex-wrap px-4 py-2 rounded-lg text-[14px]" style={{ background: "var(--panel)" }}><span className="min-w-0"><span style={{ fontWeight: 600 }}>{s.name}</span><span className="block text-[13px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{withCohort && <>{s.email}<br /></>}{courses.find((c) => c.id === e?.courseId)?.title || "No course yet"}{withCohort && <>, in <strong style={{ color: "var(--ink)" }}>{cohortName(cohorts, enrolCohort(s, e)) || "no cohort"}</strong></>}</span></span>{codeNotUsed(e) && <span className="ml-auto"><CodeTag /></span>}{e && <button onClick={() => setMoving({ s, id: e.id })} className="accent-text text-[14px]" style={{ minHeight: 44, textDecoration: "underline", textUnderlineOffset: 4 }}>Move</button>}</div>;
  function toggleCourse(id) { setCourseIds((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]); }
  function add() { if (!name) return; setCohorts((prev) => [...prev, { id: "co" + Date.now(), name, startDate, endDate, status: "active", courseIds, unlockedCourseIds: [] }]); setName(""); setStartDate(""); setEndDate(""); setCourseIds([]); setShowAdd(false); }
  function remove(id) { setCohorts((prev) => prev.filter((c) => c.id !== id)); }
  function startEdit(co) { setEditingId(co.id); setName(co.name); setStartDate(co.startDate); setEndDate(co.endDate); setCourseIds(co.courseIds); }
  function saveEdit() { setCohorts((prev) => prev.map((c) => c.id !== editingId ? c : { ...c, name, startDate, endDate, courseIds })); setEditingId(null); }
  function toggleUnlock(cohortId, courseId) { setCohorts((prev) => prev.map((c) => { if (c.id !== cohortId) return c; const u = c.unlockedCourseIds || []; return { ...c, unlockedCourseIds: u.includes(courseId) ? u.filter((x) => x !== courseId) : [...u, courseId] }; })); }
  return (
    <>
      {moving && <MoveDialog students={[students.find((x) => x.id === moving.s.id) || moving.s]} only={moving.id} courses={courses} cohorts={cohorts} setStudents={setStudents} onClose={() => setMoving(null)} />}
      <SectionHeader eyebrow="Manage" title="Cohorts" action={<button onClick={() => setShowAdd((s) => !s)} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> New cohort</button>} />
      <SearchBox className="mb-4" value={find} onChange={setFind} placeholder="Search a name or email" />
      {searching && <><Found q={find} n={found.length} what={["student", "students"]} where=" in all cohorts" /><div className="flex flex-col gap-2 mb-6">{found.flatMap((s) => s.enrollments.length ? s.enrollments.map((e) => memberRow(s, e, true)) : [memberRow(s, null, true)])}</div></>}
      {showAdd && (
        <div className="card rounded-xl p-6 mb-6 flex flex-col gap-3">
          <Field label="Cohort name" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><Field label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /><Field label="End date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
          <div><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Courses available in this cohort</div><div className="flex flex-wrap gap-2">{courses.map((c) => <button key={c.id} onClick={() => toggleCourse(c.id)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: courseIds.includes(c.id) ? "var(--fill)" : "var(--tint)", color: courseIds.includes(c.id) ? "#FAF6EC" : "var(--mut)" }}>{c.title}</button>)}</div></div>
          <button onClick={add} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] self-start">Create cohort</button>
        </div>
      )}
      <div className="flex flex-col gap-4">{!searching && cohorts.map((co) => {
        const members = students.flatMap((s) => s.enrollments.length === 0 && s.cohortId === co.id ? [{ s, e: null }] : s.enrollments.filter((e) => enrolCohort(s, e) === co.id).map((e) => ({ s, e })));
        const joined = members.filter((m) => !codeNotUsed(m.e)), waiting = members.filter((m) => codeNotUsed(m.e)); const people = new Set(joined.map((m) => m.s.id)).size;
        const isEditing = editingId === co.id;
        return (
          <div key={co.id} className="card rounded-2xl p-6">
            <button className="w-full flex items-center justify-between" onClick={() => setOpenId(openId === co.id ? null : co.id)}>
              <div className="text-left"><div className="f-display text-[19px]" style={{ fontWeight: 600 }}>{co.name}</div><div className="text-[13px] mt-1" style={{ color: "var(--mut)" }}>{people} {people === 1 ? "student" : "students"}{waiting.length > 0 ? ` and ${waiting.length} who ${waiting.length === 1 ? "hasn't" : "haven't"} used their code` : ""} · {co.courseIds.length} {co.courseIds.length === 1 ? "course" : "courses"} · {co.startDate} to {co.endDate}</div></div>
              <div className="flex items-center gap-3"><span className="f-code text-[10px] px-2.5 py-1 rounded-full tint-badge">{sent(co.status)}</span><ChevronDown size={18} color="var(--mut2)" style={{ transform: openId === co.id ? "rotate(180deg)" : "none" }} /></div>
            </button>
            {openId === co.id && !isEditing && (
              <div className="mt-6 pt-6" style={{ borderTop: "1px solid var(--tint)" }}>
                <div className="f-label text-[11px] mb-3" style={{ color: "var(--mut)" }}>Courses — click to lock/unlock lectures</div>
                <div className="flex flex-wrap gap-2 mb-6">{co.courseIds.map((cid) => { const unlocked = (co.unlockedCourseIds || []).includes(cid); return <button key={cid} onClick={() => toggleUnlock(co.id, cid)} className="f-label text-[11px] px-3 py-1.5 rounded-full flex items-center gap-1.5" style={{ background: unlocked ? "var(--fill)" : "var(--tint)", color: unlocked ? "#FAF6EC" : "var(--mut)" }}>{unlocked ? <Eye size={11} /> : <Lock size={11} />} {courses.find((c) => c.id === cid)?.title}</button>; })}</div>
                <div className="f-label text-[11px] mb-3" style={{ color: "var(--mut)" }}>Who is in {co.name}</div>
                <div className="flex flex-col gap-2 mb-4">{joined.map(({ s, e }) => memberRow(s, e, false))}{joined.length === 0 && <div className="text-[13px]" style={{ color: "var(--mut2)" }}>{waiting.length ? "Nobody has used their access code yet." : "No members yet."}</div>}</div>
                {waiting.length > 0 && <><div className="f-label text-[11px] mb-3 mt-6" style={{ color: "var(--mut)" }}>Accepted, but code not used</div><div className="flex flex-col gap-2 mb-4">{waiting.map(({ s, e }) => memberRow(s, e, false))}</div></>}
                <div className="flex items-center gap-4"><button onClick={() => startEdit(co)} className="text-[12px] accent-text flex items-center gap-1.5" style={{ fontWeight: 600 }}><Pencil size={12} /> Edit cohort</button><button onClick={() => remove(co.id)} className="text-[12px]" style={{ color: "var(--bad)" }}>Delete cohort</button></div>
              </div>
            )}
            {isEditing && (
              <div className="mt-6 pt-6 flex flex-col gap-3" style={{ borderTop: "1px solid var(--tint)" }}>
                <Field label="Cohort name" value={name} onChange={(e) => setName(e.target.value)} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><Field label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /><Field label="End date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
                <div><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Courses available in this cohort</div><div className="flex flex-wrap gap-2">{courses.map((c) => <button key={c.id} onClick={() => toggleCourse(c.id)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: courseIds.includes(c.id) ? "var(--fill)" : "var(--tint)", color: courseIds.includes(c.id) ? "#FAF6EC" : "var(--mut)" }}>{c.title}</button>)}</div></div>
                <div className="flex items-center gap-3"><button onClick={saveEdit} className="btn-primary rounded-lg px-5 py-2.5 text-[14px]">Save changes</button><button onClick={() => setEditingId(null)} className="text-[13px]" style={{ color: "var(--mut2)" }}>Cancel</button></div>
              </div>
            )}
          </div>
        );
      })}</div>
    </>
  );
}

// Shared meeting add/edit/remove UI, used both inside a module's editor and the cross-course admin Virtual Meetings tab.
function MeetingsEditor({ meetings, setMeetings, cohorts = [], startCohort = "" }) {
  function addMeeting() { setMeetings((m) => [...m, { id: "mt" + Date.now(), label: `Class ${m.length + 1}`, date: "", link: "", recordingLink: "", recordingFile: null, cohortId: startCohort, createdAt: Date.now() }]); }
  function updateMeeting(i, field, value) { setMeetings((m) => m.map((item, idx) => idx !== i ? item : { ...item, [field]: value })); }
  function updateMeetingDatePart(i, part, value) {
    setMeetings((m) => m.map((item, idx) => {
      if (idx !== i) return item;
      const [d, t] = (item.date || "").split("T");
      const next = part === "date" ? [value, t || ""] : [d || "", value];
      return { ...item, date: next[0] || next[1] ? `${next[0]}T${next[1]}` : "" };
    }));
  }
  function removeMeeting(i) { setMeetings((m) => m.filter((_, idx) => idx !== i)); }
  return (
    <>
      <div className="flex items-center justify-between">
        <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Virtual meetings</div>
        <button onClick={addMeeting} className="text-[13px] accent-text flex items-center gap-1.5" style={{ fontWeight: 600 }}><Plus size={14} /> Add meeting</button>
      </div>
      {meetings.length === 0 && <div className="text-[13px]" style={{ color: "var(--mut2)" }}>No classes scheduled for this module yet.</div>}
      {meetings.map((mt, i) => (
        <div key={mt.id} className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          {cohorts.length > 0 && <div style={{ maxWidth: 320 }}><SelectF label="Which cohort is it for?" value={mt.cohortId || ""} onChange={(e) => updateMeeting(i, "cohortId", e.target.value)} options={[{ value: "", label: "Everyone, in every cohort" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} /></div>}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_0.85fr_0.75fr_1.5fr_auto] gap-3 items-end">
            <Field label="Label" value={mt.label} onChange={(e) => updateMeeting(i, "label", e.target.value)} placeholder="e.g. Tuesday class" />
            <Field label="Date" type="date" value={mt.date ? mt.date.split("T")[0] : ""} onChange={(e) => updateMeetingDatePart(i, "date", e.target.value)} />
            <Field label="Time" type="time" value={mt.date && mt.date.includes("T") ? mt.date.split("T")[1] : ""} onChange={(e) => updateMeetingDatePart(i, "time", e.target.value)} />
            <Field label="Meeting link" value={mt.link} onChange={(e) => updateMeeting(i, "link", e.target.value)} placeholder="https://…" />
            <button onClick={() => removeMeeting(i)} className="mb-2.5"><Trash2 size={16} color="var(--bad)" /></button>
          </div>
          <div className="pt-3" style={{ borderTop: "1px dashed var(--line)" }}>
            <div className="f-label text-[10px] mb-2" style={{ color: "var(--mut2)" }}>Virtual recording (after class, if there is one)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <Field label="Recording link" value={mt.recordingLink || ""} onChange={(e) => updateMeeting(i, "recordingLink", e.target.value)} placeholder="https://…" />
              <FileField label="Or upload a document (minutes, transcript)" value={mt.recordingFile || null} onChange={(v) => updateMeeting(i, "recordingFile", v)} accept=".pdf,.doc,.docx,.txt" />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
// Changed a quick check after some students had already passed it? They keep their
// progress (and every later module stays unlocked) but see the new version and redo it.
function reassignQuickCheck({ studentIds, courseId, moduleId, setStudents }) {
  const at = Date.now();
  setStudents((prev) => prev.map((s) => !studentIds.includes(s.id) ? s : { ...s, enrollments: s.enrollments.map((e) => e.courseId === courseId && e.completedModuleIds.includes(moduleId) ? { ...e, redo: { ...(e.redo || {}), [moduleId]: { at } }, timed: Object.fromEntries(Object.entries(e.timed || {}).filter(([k]) => String(k) !== String(moduleId))) } : e) }));
}
function ReassignPanel({ course, module, students, setStudents }) {
  const [picked, setPicked] = useState([]); const [done, setDone] = useState(""); const touched = useRef(false);
  const rows = (students || []).map((s) => ({ s, e: s.enrollments.find((x) => x.courseId === course.id && x.completedModuleIds.includes(module.id)) })).filter((r) => r.e);
  const eligible = rows.filter((r) => !r.e.redo?.[module.id]);
  const waiting = rows.filter((r) => r.e.redo?.[module.id]);
  // When did each person pass it? (the latest approved/passed record of this module's quick check)
  const passedAt = (e) => { const t = (e.quickChecks || []).filter((q) => q.moduleId === module.id && (q.outcome === "approved" || q.outcome === "passed")).map((q) => q.decidedAt || q.submittedAt || 0); return t.length ? Math.max(...t) : null; };
  const edited = module.checkEditedAt || 0;
  const after = edited ? eligible.filter((r) => { const t = passedAt(r.e); return t && t > edited; }) : [];
  const before = edited ? eligible.filter((r) => !after.includes(r)) : eligible;
  // Start with the people who passed before the change ticked -- they're the ones who need it.
  useEffect(() => { if (!touched.current && before.length) setPicked(before.map((r) => r.s.id)); }, [before.length, edited]);
  if (!setStudents || rows.length === 0) return null;
  const toggle = (id) => { touched.current = true; setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]); };
  async function go() {
    const chosen = rows.filter((r) => picked.includes(r.s.id));
    reassignQuickCheck({ studentIds: picked, courseId: course.id, moduleId: module.id, setStudents });
    let sent = 0;
    for (const { s } of chosen) { if (s.email) { const out = await sendQuickCheckReassignedEmail({ email: s.email, name: s.name, moduleTitle: module.title, courseName: course.title }); if (out?.ok) sent++; } }
    setDone(`Reassigned to ${picked.length} student${picked.length === 1 ? "" : "s"} — ${sent} emailed${sent < picked.length ? ` (${picked.length - sent} couldn't be emailed; they still see it in the app)` : ""}.`);
    setPicked([]); touched.current = true; setTimeout(() => setDone(""), 9000);
  }
  const rowEl = ({ s }, note) => <label key={s.id} className="flex items-center gap-2.5 text-[14px] cursor-pointer rounded-lg px-3 py-2" style={{ background: picked.includes(s.id) ? "color-mix(in srgb, var(--accent) 10%, var(--card))" : "var(--panel)", border: "1px solid var(--line)" }}><input type="checkbox" checked={picked.includes(s.id)} onChange={() => toggle(s.id)} /> <strong>{s.name}</strong> <span className="text-[12px]" style={{ color: "var(--mut2)" }}>· {note}</span></label>;
  return (
    <div className="card rounded-2xl p-7 flex flex-col gap-3 mb-6">
      <div className="f-display text-[18px]" style={{ fontWeight: 600 }}>Reassign this quick check</div>
      <div className="text-[13.5px]" style={{ color: "var(--mut)", lineHeight: 1.6 }}>Changed the quick check after some students had already passed it? Tick the ones who should do the new version. They keep their progress and every later module stays unlocked. <strong>Each person you reassign gets an email and an in-app notice straight away.</strong> Save your changes above first.</div>
      {eligible.length === 0 ? <div className="text-[13px]" style={{ color: "var(--mut2)" }}>Everyone who passed this module has already been reassigned.</div> : (
        <>
          {edited > 0 && <div className="f-label text-[11px]" style={{ color: "var(--warn)" }}>Passed before your changes ({before.length}) — these need the new version</div>}
          <div className="flex flex-col gap-1.5">{before.length === 0 ? <div className="text-[13px]" style={{ color: "var(--mut2)" }}>Nobody passed it before your changes.</div> : before.map((r) => rowEl(r, "passed this module"))}</div>
          {after.length > 0 && <><div className="f-label text-[11px] mt-2" style={{ color: "var(--mut)" }}>Passed after your changes ({after.length}) — they already saw the new version</div><div className="flex flex-col gap-1.5">{after.map((r) => rowEl(r, "passed after your change"))}</div></>}
          <div className="flex items-center gap-4 flex-wrap"><button onClick={() => { touched.current = true; setPicked(picked.length === eligible.length ? [] : eligible.map((r) => r.s.id)); }} className="text-[12.5px]" style={{ color: "var(--accent)", fontWeight: 600 }}>{picked.length === eligible.length ? "Clear all" : `Tick everyone (${eligible.length})`}</button></div>
          {picked.length > 30 && <div className="text-[12.5px]" style={{ color: "var(--warn)" }}>That's {picked.length} emails — the free email plan allows about 100 a day.</div>}
          <div className="flex items-center gap-3 flex-wrap"><button disabled={picked.length === 0} onClick={go} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] disabled:opacity-40">Reassign &amp; email {picked.length || "…"} {picked.length === 1 ? "student" : "students"}</button>{done && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>{done}</span>}</div>
        </>
      )}
      {waiting.length > 0 && <div className="text-[12.5px]" style={{ color: "var(--mut)" }}>Waiting to redo it: {waiting.map((r) => r.s.name).join(", ")}</div>}
    </div>
  );
}
export function ModuleEditor({ course, module, setCourses, onBack, students = [], setStudents, cohorts = [] }) {
  const [title, setTitle] = useState(module.title); const [brief, setBrief] = useState(module.brief || "");
  const [notes, setNotes] = useState(module.notes || ""); const [videoUrl, setVideoUrl] = useState(module.videoUrl || ""); const [slideUrl, setSlideUrl] = useState(module.slideUrl || "");
  const [slideFile, setSlideFile] = useState(module.slideFile || null);
  const [slideDescription, setSlideDescription] = useState(module.slideDescription || "");
  const [summary, setSummary] = useState(module.summary || "");
  const [testType, setTestType] = useState(module.testType); const [passPct, setPassPct] = useState(module.passPct || 70);
  const [proofType, setProofType] = useState(module.proofType || "text");
  const [autoGradeOnly, setAutoGradeOnly] = useState(module.autoGradeOnly || false);
  const [linkType, setLinkType] = useState(module.linkType || "other");
  // Written / file-upload / milestone checks can now ask more than one
  // question, same as multiple-choice already could -- each with its own
  // prompt and (unless the proof is a link) its own marking guide.
  const [questions, setQuestions] = useState(() => normalizeQuestions(module));
  function addCheckQuestion() { setQuestions((qs) => [...qs, { id: "cq" + Date.now(), prompt: "", markingGuide: "" }]); }
  // Any picture/link question means a person (you) has to look at it -- so the auto-grade option only applies when every question is written.
  const allWrittenQs = testType !== "written" || questions.every((q) => (q.kind || "written") === "written");
  function updateCheckQuestion(i, patch) { setQuestions((qs) => qs.map((q, idx) => idx !== i ? q : { ...q, ...patch })); }
  function removeCheckQuestion(i) { setQuestions((qs) => qs.filter((_, idx) => idx !== i)); }
  const [quiz, setQuiz] = useState(module.quiz || []);
  const [meetings, setMeetings] = useState(module.meetings || []);
  // A separate step from the lecture notes and from the Resources/Library
  // tab on purpose -- Fidelia doesn't want videos mixed into the library,
  // and wants every module able to carry its own required watch-list,
  // shown between Summary and Quick Check.
  const [videoIntro, setVideoIntro] = useState(module.videoIntro || "");
  const [videos, setVideos] = useState(module.videos || []);
  // Separate from the single slide deck above -- any number of extra
  // downloads for this module (a template, a checklist, a cheat sheet),
  // each with its own title so students see something meaningful instead
  // of a raw filename, same request she made for task files.
  const [resourceFiles, setResourceFiles] = useState(module.resourceFiles || []);
  function addResourceFile() { setResourceFiles((r) => [...r, { id: "rf" + Date.now(), label: "", file: null }]); }
  function updateResourceFile(i, patch) { setResourceFiles((r) => r.map((item, idx) => idx === i ? { ...item, ...patch } : item)); }
  function removeResourceFile(i) { setResourceFiles((r) => r.filter((_, idx) => idx !== i)); }
  function addQuestion() { setQuiz((q) => [...q, { q: "", options: ["", "", ""], correct: 0 }]); }
  function updateQ(i, field, value) { setQuiz((q) => q.map((item, idx) => idx !== i ? item : { ...item, [field]: value })); }
  function updateOpt(qi, oi, value) { setQuiz((q) => q.map((item, idx) => idx !== qi ? item : { ...item, options: item.options.map((o, oidx) => oidx === oi ? value : o) })); }
  function removeQ(i) { setQuiz((q) => q.filter((_, idx) => idx !== i)); }
  function addVideo() { setVideos((v) => [...v, { id: "v" + Date.now(), label: "", url: "", file: null }]); }
  function updateVideo(i, patch) { setVideos((v) => v.map((item, idx) => idx === i ? { ...item, ...patch } : item)); }
  function removeVideo(i) { setVideos((v) => v.filter((_, idx) => idx !== i)); }
  // Did she change the quick check itself (not just the lesson)? Remembered so we know who passed before the change.
  const checkChanged = JSON.stringify({ t: testType, q: testType === "multiple-choice" ? null : questions, z: quiz }) !== JSON.stringify({ t: module.testType, q: module.testType === "multiple-choice" ? null : normalizeQuestions(module), z: module.quiz || [] });
  function save() { setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, modules: c.modules.map((m) => m.id !== module.id ? m : { ...m, title, brief, notes, summary, videoUrl, slideUrl, slideFile, slideDescription, testType, passPct: Number(passPct), proofType, linkType, questions, quiz, ...(checkChanged && { checkEditedAt: Date.now() }), meetings, videoIntro, videos, resourceFiles: resourceFiles.filter((r) => r.file), autoGradeOnly: autoGradeOnly && allWrittenQs }) })); onBack(); }
  const [confirmDelete, setConfirmDelete] = useState(false);
  function deleteModuleNow() { setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, modules: c.modules.filter((m) => m.id !== module.id) })); onBack(); }
  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[13px]" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to {course.title}</button>
        {confirmDelete ? (
          <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete this module? Student progress on it is lost.</span><button onClick={deleteModuleNow} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes, delete</button><button onClick={() => setConfirmDelete(false)} style={{ color: "var(--mut2)" }}>Cancel</button></div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="btn-soft rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600, color: "var(--bad)" }}><Trash2 size={13} /> Delete module</button>
        )}
      </div>
      <div className="card rounded-2xl p-7 flex flex-col gap-4 mb-6">
        <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Lecture content</div>
        <Field label="Module title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Short brief (shown in course path)</div><RichTextEditor value={brief} onChange={setBrief} minRows={2} /></div>
        <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Lecture notes</div><RichTextEditor value={notes} onChange={setNotes} minRows={12} /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><Field label="Video link (max ~50MB if uploading elsewhere)" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://…" /><Field label="Slide deck link (optional if uploading a file below)" value={slideUrl} onChange={(e) => setSlideUrl(e.target.value)} placeholder="https://…" /></div>
        <FileField label="Or upload a slide deck file (PDF, PPT, etc.)" value={slideFile} onChange={setSlideFile} accept=".pdf,.ppt,.pptx,.key" />
        {(slideUrl || slideFile) && <TextArea label="Description shown to students on the slide-deck step (optional)" value={slideDescription} onChange={(e) => setSlideDescription(e.target.value)} rows={2} placeholder="e.g. Slides from this week's session — the checklist and examples we reviewed together." />}
        <div className="f-label text-[11px] mt-2" style={{ color: "var(--mut)" }}>Additional resources (optional)</div>
        <div className="text-[13px]" style={{ color: "var(--mut)" }}>Any other downloads for this module — a template, a checklist, a cheat sheet — shown alongside the slide deck. As many as you like, each with its own title.</div>
        <div className="flex flex-col gap-3">
          {resourceFiles.map((r, i) => (
            <div key={r.id} className="rounded-xl p-4 flex flex-col gap-2.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
              <div className="flex items-center justify-between"><div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Resource {i + 1}</div><button onClick={() => removeResourceFile(i)}><Trash2 size={14} color="var(--bad)" /></button></div>
              <Field label="Title (shown to students instead of the filename)" value={r.label} onChange={(e) => updateResourceFile(i, { label: e.target.value })} placeholder="e.g. Client Onboarding Checklist" />
              <FileField label="File" value={r.file} onChange={(file) => updateResourceFile(i, { file })} />
            </div>
          ))}
          <button onClick={addResourceFile} className="text-[13px] accent-text flex items-center gap-1.5 self-start" style={{ fontWeight: 600 }}><Plus size={14} /> Add a resource</button>
        </div>
      </div>

      <div className="card rounded-2xl p-7 flex flex-col gap-4 mb-6">
        <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Summary</div>
        <div className="text-[13px]" style={{ color: "var(--mut)" }}>Shown right after the lecture notes, before the quick check — a good spot for key takeaways or a recap.</div>
        <RichTextEditor value={summary} onChange={setSummary} minRows={6} />
      </div>

      <div className="card rounded-2xl p-7 flex flex-col gap-4 mb-6">
        <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Video resource</div>
        <div className="text-[13px]" style={{ color: "var(--mut)" }}>Shown after the summary, before the quick check. Separate from your Resource Library — just for this module. Leave empty to skip this step entirely.</div>
        <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Instructions</div><RichTextEditor value={videoIntro} onChange={setVideoIntro} minRows={4} /></div>
        <div className="flex flex-col gap-3">
          {videos.map((v, i) => (
            <div key={v.id} className="rounded-xl p-4 flex flex-col gap-2.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
              <div className="flex items-center justify-between"><div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Video {i + 1}</div><button onClick={() => removeVideo(i)}><Trash2 size={14} color="var(--bad)" /></button></div>
              <Field label="Label (optional)" value={v.label} onChange={(e) => updateVideo(i, { label: e.target.value })} placeholder="e.g. How to set up your calendar" />
              <Field label="Video link (YouTube, Loom, etc. — optional if uploading a file below)" value={v.url} onChange={(e) => updateVideo(i, { url: e.target.value })} placeholder="https://…" />
              <FileField label="Or upload a video file" value={v.file} onChange={(file) => updateVideo(i, { file })} accept="video/*" />
            </div>
          ))}
          <button onClick={addVideo} className="text-[13px] accent-text flex items-center gap-1.5 self-start" style={{ fontWeight: 600 }}><Plus size={14} /> Add a video</button>
        </div>
      </div>

      <div className="card rounded-2xl p-7 flex flex-col gap-4 mb-6">
        <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Quick check</div>
        <SelectF label="Check type" value={testType} onChange={(e) => setTestType(e.target.value)} options={[{ value: "multiple-choice", label: "Multiple choice (auto-graded)" }, { value: "written", label: "Short written answer (you review)" }, { value: "file-upload", label: "File / assignment upload (you review)" }, { value: "checklist", label: "Self-check (no review needed)" }, { value: "milestone", label: "Milestone project (bigger checkpoint, you review)" }]} />
        {testType === "multiple-choice" && (
          <div>
            <Field label="Pass score to unlock next (%)" type="number" value={passPct} onChange={(e) => setPassPct(e.target.value)} />
            <div className="mt-4 flex flex-col gap-4">{quiz.map((q, qi) => <div key={qi} className="rounded-xl p-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}><div className="flex items-center justify-between mb-2"><div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Question {qi + 1}</div><button onClick={() => removeQ(qi)}><Trash2 size={14} color="var(--bad)" /></button></div><Field label="Question" value={q.q} onChange={(e) => updateQ(qi, "q", e.target.value)} /><div className="mt-3"><Field label="Time limit for this question, in minutes (optional)" type="number" min={0} step={0.5} value={q.timeLimitMin ?? (q.timeLimit ? q.timeLimit / 60 : "")} onChange={(e) => setQuiz((qs) => qs.map((x, i) => i !== qi ? x : { ...x, timeLimitMin: e.target.value, timeLimit: e.target.value !== "" && Number(e.target.value) > 0 ? Math.round(Number(e.target.value) * 60) : null }))} placeholder="Leave empty for no timer" /></div><div className="mt-3 flex flex-col gap-2">{q.options.map((o, oi) => <div key={oi} className="flex items-center gap-2"><input type="radio" checked={q.correct === oi} onChange={() => updateQ(qi, "correct", oi)} /><input className="input-field rounded-lg px-3 py-2 text-[13px]" placeholder={`Option ${oi + 1}`} value={o} onChange={(e) => updateOpt(qi, oi, e.target.value)} /></div>)}</div></div>)}<button onClick={addQuestion} className="text-[13px] accent-text flex items-center gap-1.5 self-start" style={{ fontWeight: 600 }}><Plus size={14} /> Add question</button>{quiz.some((q) => Number(q.timeLimit) > 0) && <div className="rounded-lg px-4 py-3 text-[13px]" style={{ background: "var(--warn-bg)", color: "var(--warn)", lineHeight: 1.6 }}><strong>Timed quick check — total time {fmtMinutes(quiz.reduce((a, q) => a + (Number(q.timeLimit) || 0), 0))}</strong> ({quiz.filter((q) => Number(q.timeLimit) > 0).length} of {quiz.length} questions timed). Students see the questions one at a time and get 3 attempts.</div>}</div>
          </div>
        )}
        {(testType === "written" || testType === "file-upload" || testType === "milestone") && (
          <>
            {(testType === "file-upload" || testType === "milestone") && <SelectF label="Required proof type" value={proofType} onChange={(e) => setProofType(e.target.value)} options={[{ value: "document", label: "Document upload" }, { value: "link", label: "Link" }, { value: "image", label: "Image / screenshot link" }]} />}
            {(testType === "file-upload" || testType === "milestone") && proofType === "link" && <SelectF label="What kind of link is this?" value={linkType} onChange={(e) => setLinkType(e.target.value)} options={LINK_TYPES.map((t) => ({ value: t.key, label: t.label }))} />}
            {/* As many questions as the check needs, each with its own prompt
                and (unless the proof is a link, which needs no marking guide)
                its own marking guide -- same "add another one" pattern as
                multiple choice above, just for this question shape instead. */}
            <div className="flex flex-col gap-4">
              {questions.map((q, qi) => (
                <div key={q.id} className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
                  {questions.length > 1 && <div className="flex items-center justify-between"><div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Question {qi + 1}</div><button onClick={() => removeCheckQuestion(qi)}><Trash2 size={14} color="var(--bad)" /></button></div>}
                  <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{testType === "written" ? "The question students will answer" : testType === "milestone" ? "Milestone project brief (what they need to build and submit)" : "What students need to submit"}</div><RichTextEditor value={q.prompt} onChange={(v) => updateCheckQuestion(qi, { prompt: v })} minRows={5} /></div>
                  <Field label="Time limit for this question, in minutes (optional)" type="number" min={0} step={0.5} value={q.timeLimitMin ?? (q.timeLimit ? q.timeLimit / 60 : "")} onChange={(e) => updateCheckQuestion(qi, { timeLimitMin: e.target.value, timeLimit: e.target.value !== "" && Number(e.target.value) > 0 ? Math.round(Number(e.target.value) * 60) : null })} placeholder="Leave empty for no timer" />
                  {testType === "written" && (
                    <>
                      <SelectF label="How should students answer this one?" value={q.kind || "written"} onChange={(e) => updateCheckQuestion(qi, { kind: e.target.value })} options={[{ value: "written", label: "Type an answer" }, { value: "link", label: "Submit a link" }, { value: "picture", label: "Upload a picture" }]} />
                      {q.kind === "link" && <SelectF label="What kind of link is this?" value={q.linkType || "other"} onChange={(e) => updateCheckQuestion(qi, { linkType: e.target.value })} options={LINK_TYPES.map((t) => ({ value: t.key, label: t.label }))} />}
                      {(q.kind === "link" || q.kind === "picture") && <div className="text-[12px]" style={{ color: "var(--mut)" }}>{q.kind === "picture" ? "Students choose a picture from their phone or computer. It's shrunk automatically and shown to you as a picture." : "No marking guide needed — the link is checked for the right shape."} This one always comes to you for review.</div>}
                    </>
                  )}
                  {proofType !== "link" && (testType !== "written" || !q.kind || q.kind === "written") && <TextArea label="Marking guide — list the key points a good answer should cover, one per idea (used both for your review and for auto-checking matches)" value={q.markingGuide} onChange={(e) => updateCheckQuestion(qi, { markingGuide: e.target.value })} rows={6} />}
                </div>
              ))}
              <button onClick={addCheckQuestion} className="text-[13px] accent-text flex items-center gap-1.5 self-start" style={{ fontWeight: 600 }}><Plus size={14} /> Add another question</button>
              {questions.some((q) => Number(q.timeLimit) > 0) && <div className="rounded-lg px-4 py-3 text-[13px]" style={{ background: "var(--warn-bg)", color: "var(--warn)", lineHeight: 1.6 }}><strong>Timed quick check — total time {fmtMinutes(questions.reduce((n, q) => n + (Number(q.timeLimit) || 0), 0))}</strong> ({questions.filter((q) => Number(q.timeLimit) > 0).length} of {questions.length} question{questions.length === 1 ? "" : "s"} timed). Students see the questions one at a time, get 3 attempts, and if a countdown runs out they start again from question 1. After 3 attempts they can ask you for more — you'll see it in Submissions → Requests.</div>}
            </div>
            {proofType !== "link" && allWrittenQs && (
              <div className="rounded-lg px-4 py-3 flex flex-col gap-3" style={{ background: "var(--panel)" }}>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer" style={{ fontWeight: 600 }}>
                  <input type="checkbox" checked={autoGradeOnly} onChange={(e) => setAutoGradeOnly(e.target.checked)} />
                  Auto-grade using the marking guide — never needs my review
                </label>
                {autoGradeOnly ? (
                  <>
                    <div className="text-[12px]" style={{ color: "var(--mut)" }}>The system scores each answer against your marking guide above (0–100%) and unlocks the next module on its own once a student clears the pass score below. Below that score, they just see what they scored and can revise their answer and try again — it never comes to you.</div>
                    <Field label="Pass score to unlock next (%)" type="number" value={passPct} onChange={(e) => setPassPct(e.target.value)} />
                  </>
                ) : (
                  <div className="text-[12px]" style={{ color: "var(--mut)" }}>A strong match ({AUTO_APPROVE_THRESHOLD}%+) still unlocks the next module right away — anything under that comes to you for review, same as now.</div>
                )}
              </div>
            )}
            {proofType === "link" && (testType === "file-upload" || testType === "milestone") && <div className="text-[13px] rounded-lg px-4 py-3" style={{ background: "var(--panel)", color: "var(--mut)" }}>No marking guide for a link — the system already checks it's the right kind of link ({LINK_TYPES.find((t) => t.key === linkType)?.label}). Every submission goes to you for review.</div>}
          </>
        )}
      </div>

      <ReassignPanel course={course} module={module} students={students} setStudents={setStudents} />

      <div className="card rounded-2xl p-7 flex flex-col gap-4 mb-6">
        <MeetingsEditor meetings={meetings} setMeetings={setMeetings} cohorts={cohorts.filter((c) => (c.courseIds || []).includes(course.id) || meetings.some((m) => m.cohortId === c.id))} startCohort={likelyCohort(cohorts, [course.id])?.id || ""} />
      </div>

      <button onClick={save} className="btn-primary rounded-lg px-6 py-3 text-[14px] self-start">Save module</button>
    </div>
  );
}
// Two shareable links per course: one opens the course page (with its Apply button),
// the other opens the application form for that course straight away.
function CourseLinks({ course }) {
  const [copied, setCopied] = useState("");
  const link = (kind) => `${window.location.origin}/?${kind}=${encodeURIComponent(course.id)}`;
  function copy(kind) { copyText(link(kind)).then((ok) => { if (!ok) return; setCopied(kind); setTimeout(() => setCopied(""), 2000); }); }
  return (
    <div className="mt-3 flex items-center gap-2 flex-wrap">
      <button onClick={() => copy("course")} className="btn-soft rounded-full px-4 py-2 text-[12.5px]" style={{ fontWeight: 600 }}>{copied === "course" ? "Course link copied ✓" : "Copy course link"}</button>
      <button onClick={() => copy("apply")} className="btn-soft rounded-full px-4 py-2 text-[12.5px]" style={{ fontWeight: 600 }}>{copied === "apply" ? "Apply link copied ✓" : "Copy apply link"}</button>
      <span className="text-[12px]" style={{ color: "var(--mut2)" }}>{course.status === "live" ? "Course link = the course page with its Apply button. Apply link = straight to the application form." : "Publish the course first — the links only work for published courses."}</span>
    </div>
  );
}
export function CourseManager({ course, testimonials, setCourses, onBack, students = [], setStudents, tasks = [], taskStore, cohorts = [] }) {
  const capstone = courseCapstone(tasks, course.id); const [capOpen, setCapOpen] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editingQuestions, setEditingQuestions] = useState(false);
  const [openModuleId, setOpenModuleId] = useState(null);
  const [addingModule, setAddingModule] = useState(false); const [newModTitle, setNewModTitle] = useState("");
  const [confirmDeleteModId, setConfirmDeleteModId] = useState(null);
  const [title, setTitle] = useState(course.title); const [tagline, setTagline] = useState(course.tagline || ""); const [audience, setAudience] = useState(course.audience); const [description, setDescription] = useState(course.description); const [durationWeeks, setDurationWeeks] = useState(course.durationWeeks); const [level, setLevel] = useState(course.level); const [image, setImage] = useState(course.image);
  const [questions, setQuestions] = useState(course.applicationQuestions || []); const [newQ, setNewQ] = useState("");
  const [outcomes, setOutcomes] = useState(course.outcomes || []); const [newOutcome, setNewOutcome] = useState("");
  const [testimonialIds, setTestimonialIds] = useState(course.testimonialIds || []);
  // Free text, not a number -- she types the fee however she wants it shown
  // ("₦50,000", "$200"), not something this app converts or calculates.
  const [price, setPrice] = useState(course.price || ""); const [showPrice, setShowPrice] = useState(course.showPrice ?? false);
  const [couponCourse, setCouponCourse] = useState(!!course.couponCourse);
  function saveDetails() { setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, title, tagline, audience, description, durationWeeks: Number(durationWeeks), level, image, testimonialIds, outcomes, price, showPrice, couponCourse })); setEditingDetails(false); }
  function saveQuestions() { setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, applicationQuestions: questions })); setEditingQuestions(false); }
  function addModule() { if (!newModTitle) return; setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, modules: [...c.modules, { id: Date.now(), title: newModTitle, brief: "", notes: "", videoUrl: "", slideUrl: "", testType: "checklist" }] })); setNewModTitle(""); setAddingModule(false); }
  function moveModule(index, dir) {
    setCourses((prev) => prev.map((c) => {
      if (c.id !== course.id) return c;
      const modules = [...c.modules];
      const target = index + dir;
      if (target < 0 || target >= modules.length) return c;
      [modules[index], modules[target]] = [modules[target], modules[index]];
      return { ...c, modules };
    }));
  }
  function togglePublish() { setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, status: c.status === "live" ? "draft" : "live" })); }
  function deleteModule(id) { setCourses((prev) => prev.map((c) => c.id !== course.id ? c : { ...c, modules: c.modules.filter((m) => m.id !== id) })); setConfirmDeleteModId(null); }
  function deleteCourseNow() { setCourses((prev) => prev.filter((c) => c.id !== course.id)); onBack(); }
  function toggleTestimonial(id) { setTestimonialIds((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]); }
  const openModule = openModuleId ? course.modules.find((m) => m.id === openModuleId) : null;
  if (openModule) return <ModuleEditor cohorts={cohorts} course={course} module={openModule} setCourses={setCourses} students={students} setStudents={setStudents} onBack={() => setOpenModuleId(null)} />;
  if (capOpen) return <CapstoneEditor course={course} task={capstone} taskStore={taskStore} students={students} cohorts={cohorts} onBack={() => { setCapOpen(false); window.scrollTo(0, 0); }} />;
  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to courses</button>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div><h1 className="f-display text-[30px]" style={{ fontWeight: 600 }}>{course.title}</h1><CourseLinks course={course} /></div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={togglePublish} className="f-label text-[11px] px-4 py-2 rounded-full tint-badge">{course.status === "live" ? "Published" : "Unpublished"}</button>
          {confirmingDelete ? (
            <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete this course?</span><button onClick={deleteCourseNow} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes, delete</button><button onClick={() => setConfirmingDelete(false)} style={{ color: "var(--mut2)" }}>Cancel</button></div>
          ) : (
            <button onClick={() => setConfirmingDelete(true)} title="Delete this course" className="btn-soft rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600, color: "var(--bad)" }}><Trash2 size={13} /> Delete course</button>
          )}
          <button onClick={() => setEditingDetails((s) => !s)} className="btn-soft rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Pencil size={13} /> Edit details</button><button onClick={() => setEditingQuestions((s) => !s)} className="btn-soft rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Pencil size={13} /> Application questions</button>
        </div>
      </div>
      {editingDetails && (
        <div className="card rounded-2xl p-7 mb-8 flex flex-col gap-4">
          <ImgField label="Course image" value={image} onChange={setImage} />
          <Field label="Course title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Field label="Tagline (short)" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          <Field label="Who it's for" value={audience} onChange={(e) => setAudience(e.target.value)} />
          <TextArea label="Full description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><SelectF label="Level" value={level} onChange={(e) => setLevel(e.target.value)} options={[{ value: "Beginner", label: "Beginner" }, { value: "Intermediate", label: "Intermediate" }, { value: "Advanced", label: "Advanced" }]} /><Field label="Duration (weeks)" type="number" value={durationWeeks} onChange={(e) => setDurationWeeks(e.target.value)} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <Field label="Training fee (shown as typed — e.g. ₦50,000)" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="₦50,000" />
            <label className="flex items-center gap-2.5 text-[13.5px] rounded-lg p-3 mb-0.5" style={{ background: "var(--panel)", border: "1px solid var(--line)", cursor: "pointer" }}>
              <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
              <span>Show this fee on the public course page</span>
            </label>
          </div>
          <label className="flex items-start gap-2.5 text-[13.5px] rounded-lg p-3" style={{ background: "var(--warn-bg)", border: "1px solid var(--line)", cursor: "pointer" }}>
            <input type="checkbox" className="mt-1" checked={couponCourse} onChange={(e) => setCouponCourse(e.target.checked)} />
            <span><strong>This is a coupon-based course</strong><span className="block text-[12.5px]" style={{ color: "var(--warn)", fontWeight: 400 }}>Students are asked for a coupon code instead of being shown a fee or your account details. The "reviewed" and "access code" emails use their own coupon wording (edit them under Branding → Email templates). A partial coupon still shows the amount and payment details.</span></span>
          </label>
          <div>
            <div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>What you'll learn (shown as bullet points on the course page)</div>
            <div className="flex flex-col gap-2">{outcomes.map((o, i) => <div key={i} className="flex items-center gap-2"><input className="input-field rounded-lg px-3.5 py-2 text-[14px]" value={o} onChange={(e) => setOutcomes((prev) => prev.map((x, idx) => idx === i ? e.target.value : x))} /><button onClick={() => setOutcomes((prev) => prev.filter((_, idx) => idx !== i))}><X size={16} color="var(--mut2)" /></button></div>)}</div>
            <div className="flex items-center gap-2 mt-2"><input className="input-field rounded-lg px-3.5 py-2 text-[14px]" placeholder="New bullet point…" value={newOutcome} onChange={(e) => setNewOutcome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newOutcome) { setOutcomes((prev) => [...prev, newOutcome]); setNewOutcome(""); } }} /><button onClick={() => { if (newOutcome) { setOutcomes((prev) => [...prev, newOutcome]); setNewOutcome(""); } }} className="btn-soft rounded-lg px-4 py-2 text-[13px] shrink-0">Add</button></div>
          </div>
          <div><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Associated testimonials</div><div className="flex flex-wrap gap-2">{testimonials.map((t) => <button key={t.id} onClick={() => toggleTestimonial(t.id)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: testimonialIds.includes(t.id) ? "var(--fill)" : "var(--tint)", color: testimonialIds.includes(t.id) ? "#FAF6EC" : "var(--mut)" }}>{t.name}</button>)}</div></div>
          <button onClick={saveDetails} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] self-start">Save details</button>
        </div>
      )}
      {editingQuestions && (
        <div className="card rounded-2xl p-7 mb-8 flex flex-col gap-3">
          <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Application questions for this course</div>
          {questions.map((q, i) => <div key={i} className="flex items-center gap-2"><input className="input-field rounded-lg px-3.5 py-2 text-[14px]" value={q} onChange={(e) => setQuestions((prev) => prev.map((x, idx) => idx === i ? e.target.value : x))} /><button onClick={() => setQuestions((prev) => prev.filter((_, idx) => idx !== i))}><X size={16} color="var(--mut2)" /></button></div>)}
          <div className="flex items-center gap-2"><input className="input-field rounded-lg px-3.5 py-2 text-[14px]" placeholder="New question…" value={newQ} onChange={(e) => setNewQ(e.target.value)} /><button onClick={() => { if (newQ) { setQuestions((prev) => [...prev, newQ]); setNewQ(""); } }} className="btn-soft rounded-lg px-4 py-2 text-[13px] shrink-0">Add</button></div>
          <button onClick={saveQuestions} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] self-start mt-2">Save questions</button>
        </div>
      )}
      <div className="f-label text-[12px] mb-4" style={{ color: "var(--mut)" }}>Modules</div>
      <div className="grid md:grid-cols-2 gap-4 mb-6">{course.modules.map((m, i) => (
        <div key={m.id} className="card card-pop rounded-2xl p-5 text-left book-tab relative">
          <div className="flex items-center gap-1 absolute top-3 right-3">
            <button onClick={(e) => { e.stopPropagation(); moveModule(i, -1); }} disabled={i === 0} className="rounded-full flex items-center justify-center" style={{ width: 24, height: 24, background: "var(--tint)", opacity: i === 0 ? 0.4 : 1 }}><ChevronRight size={12} color="var(--mut)" style={{ transform: "rotate(-90deg)" }} /></button>
            <button onClick={(e) => { e.stopPropagation(); moveModule(i, 1); }} disabled={i === course.modules.length - 1} className="rounded-full flex items-center justify-center" style={{ width: 24, height: 24, background: "var(--tint)", opacity: i === course.modules.length - 1 ? 0.4 : 1 }}><ChevronRight size={12} color="var(--mut)" style={{ transform: "rotate(90deg)" }} /></button>
            <button onClick={(e) => { e.stopPropagation(); setConfirmDeleteModId(m.id); }} title="Delete this module" className="rounded-full flex items-center justify-center" style={{ width: 24, height: 24, background: "var(--tint)" }}><Trash2 size={12} color="var(--bad)" /></button>
          </div>
          {confirmDeleteModId === m.id ? (
            <div className="pr-14">
              <div className="f-code text-[11px] mb-1 accent-text">{m.testType === "milestone" ? "Milestone" : "Module"} {String(i + 1).padStart(2, "0")}</div>
              <div className="text-[16px] mb-3" style={{ fontWeight: 600 }}>{m.title}</div>
              <div className="text-[13px] mb-3" style={{ color: "var(--bad)" }}>Delete this module? Students' progress on it and any submissions will be lost.</div>
              <div className="flex items-center gap-3 text-[13px]"><button onClick={(e) => { e.stopPropagation(); deleteModule(m.id); }} style={{ color: "var(--bad)", fontWeight: 600 }}>YES, DELETE</button><button onClick={(e) => { e.stopPropagation(); setConfirmDeleteModId(null); }} style={{ color: "var(--mut2)" }}>Cancel</button></div>
            </div>
          ) : (
            <button onClick={() => setOpenModuleId(m.id)} className="text-left w-full">
              <div className="f-code text-[11px] mb-1 accent-text">{m.testType === "milestone" ? "Milestone" : "Module"} {String(i + 1).padStart(2, "0")}</div>
              <div className="text-[16px] mb-1 pr-16" style={{ fontWeight: 600 }}>{m.title}</div>
              {m.brief ? <RichText html={m.brief} className="rich-content text-[13px] mb-3 line-clamp-3" style={{ color: "var(--mut)" }} /> : <div className="text-[13px] mb-3" style={{ color: "var(--mut)" }}>No brief yet.</div>}
              <div className="flex items-center gap-1.5 text-[12px] accent-text" style={{ fontWeight: 600 }}><Pencil size={12} /> Edit module</div>
            </button>
          )}
        </div>
      ))}</div>
      {capstone && <CapstoneLine course={course} task={capstone} cohorts={cohorts} students={students} onOpen={() => { setCapOpen(true); window.scrollTo(0, 0); }} />}
      {addingModule ? <div className="flex items-center gap-3"><input className="input-field rounded-lg px-3.5 py-2" placeholder="New module title" value={newModTitle} onChange={(e) => setNewModTitle(e.target.value)} /><button onClick={addModule} className="btn-primary rounded-lg px-4 py-2 text-[13px] shrink-0">Add</button><button onClick={() => setAddingModule(false)}><X size={16} color="var(--mut2)" /></button></div> : <div className="flex items-center gap-3 flex-wrap"><button onClick={() => setAddingModule(true)} className="btn-soft rounded-full px-5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600, minHeight: 46 }}><Plus size={16} /> Add module</button>{!capstone && taskStore && <button onClick={() => { setCapOpen(true); window.scrollTo(0, 0); }} className="btn-primary rounded-full px-5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600, minHeight: 46 }}><Plus size={16} /> Add capstone</button>}{!capstone && taskStore && <span className="text-[14px]" style={{ color: "var(--mut)" }}>Certificates for this course stay locked until it has a capstone.</span>}</div>}
    </div>
  );
}
export function AddCourseForm({ onAdd, onClose }) {
  const [title, setTitle] = useState(""); const [tagline, setTagline] = useState(""); const [audience, setAudience] = useState(""); const [description, setDescription] = useState(""); const [durationWeeks, setDurationWeeks] = useState(4); const [level, setLevel] = useState("Beginner"); const [image, setImage] = useState(null);
  return (
    <div className="card rounded-xl p-6 mb-6 flex flex-col gap-3">
      <ImgField label="Course image" value={image} onChange={setImage} />
      <Field label="Course title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Field label="Tagline (short)" value={tagline} onChange={(e) => setTagline(e.target.value)} />
      <Field label="Who it's for" value={audience} onChange={(e) => setAudience(e.target.value)} />
      <TextArea label="Full description" value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><SelectF label="Level" value={level} onChange={(e) => setLevel(e.target.value)} options={[{ value: "Beginner", label: "Beginner" }, { value: "Intermediate", label: "Intermediate" }, { value: "Advanced", label: "Advanced" }]} /><Field label="Duration (weeks)" type="number" value={durationWeeks} onChange={(e) => setDurationWeeks(e.target.value)} /></div>
      <div className="flex gap-3 mt-1"><button onClick={() => { if (title) { onAdd({ title, tagline, audience, description, durationWeeks: Number(durationWeeks), level, image, outcomes: [], applicationQuestions: ["Tell us why you want to join this course."], testimonialIds: [] }); onClose(); } }} className="btn-primary rounded-lg px-5 py-2.5 text-[14px]">Create course</button><button onClick={onClose} className="text-[14px]" style={{ color: "var(--mut2)" }}>Cancel</button></div>
    </div>
  );
}
// "Other" is a sentinel moduleId (never a real one -- module ids are
// Date.now() numbers) meaning "not tied to any module": the meeting lives
// on the course itself (course.generalMeetings), not inside a module, and
// carries its own assignedStudentIds instead of being visible to everyone
// enrolled in the course.
function flattenMeetings(courses) {
  const list = [];
  for (const c of courses) {
    for (const m of c.modules) for (const mt of (m.meetings || [])) list.push({ ...mt, courseId: c.id, moduleId: m.id });
    for (const mt of (c.generalMeetings || [])) list.push({ ...mt, courseId: c.id, moduleId: "other" });
  }
  return list;
}
export function AdminMeetingsTab({ courses, setCourses, cohorts, students }) {
  const [find, setFind] = useState("");
  const coursesWithModules = courses.filter((c) => c.modules.length > 0);
  const [cohortId, setCohortId] = useState("all");
  const [courseFilterId, setCourseFilterId] = useState("all");
  const activeCohort = cohortId === "all" ? null : cohorts.find((c) => c.id === cohortId);
  const filterCourses = activeCohort ? coursesWithModules.filter((c) => activeCohort.courseIds.includes(c.id)) : coursesWithModules;

  // One flat, editable list of every meeting across every course/module — no cohort/course/module
  // selection required just to see or add one. The filters below only narrow the view.
  const [draft, setDraft] = useState(() => flattenMeetings(courses));
  // Courses load asynchronously -- if this tab is opened before that fetch
  // resolves, the useState initializer above locks draft to empty forever
  // (it only ever runs once), and every meeting that arrives afterward
  // stays invisible even though it's really there. This catches it up the
  // first time real data shows up, without touching draft once it's
  // actually holding something (never overwrites an in-progress edit).
  useEffect(() => {
    if (draft.length > 0) return;
    const list = flattenMeetings(courses);
    if (list.length > 0) setDraft(list);
  }, [courses]);
  const [savedIds, setSavedIds] = useState(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  // Every meeting used to render fully expanded all the time -- fine with
  // one or two, unreadable with a real list of them. Collapsed to a single
  // summary row (title + when) by default, same as the student side
  // already does, with the full editor behind a click.
  const [expandedId, setExpandedId] = useState(null);

  function updateMeeting(id, field, value) { setDraft((d) => d.map((mt) => mt.id !== id ? mt : { ...mt, [field]: value })); }
  function updateMeetingCourse(id, newCourseId) {
    const course = courses.find((c) => c.id === newCourseId);
    setDraft((d) => d.map((mt) => mt.id !== id ? mt : { ...mt, courseId: newCourseId, moduleId: course?.modules[0]?.id }));
  }
  // Picking a cohort first, then a course within it, is what actually
  // scopes who sees the meeting -- "" means not cohort-specific (visible
  // to everyone enrolled, the same as every meeting before this existed),
  // which stays an option for something like a general orientation call
  // that isn't really tied to one cohort's own schedule.
  function updateMeetingCohort(id, newCohortId) {
    const cohort = cohorts.find((c) => c.id === newCohortId);
    const firstCourse = cohort ? courses.find((c) => cohort.courseIds.includes(c.id) && c.modules.length > 0) : null;
    setDraft((d) => d.map((mt) => {
      if (mt.id !== id) return mt;
      if (!firstCourse) return { ...mt, cohortId: newCohortId };
      return { ...mt, cohortId: newCohortId, courseId: firstCourse.id, moduleId: firstCourse.modules[0]?.id };
    }));
  }
  function updateMeetingDatePart(id, part, value) {
    setDraft((d) => d.map((mt) => {
      if (mt.id !== id) return mt;
      const [dd, tt] = (mt.date || "").split("T");
      const next = part === "date" ? [value, tt || ""] : [dd || "", value];
      return { ...mt, date: next[0] || next[1] ? `${next[0]}T${next[1]}` : "" };
    }));
  }
  function addMeeting() {
    const defaultCourse = (courseFilterId !== "all" ? courses.find((c) => c.id === courseFilterId) : filterCourses[0]) || coursesWithModules[0];
    if (!defaultCourse) return;
    const newId = "mt" + Date.now();
    // Starts scoped to whichever cohort is already picked in the filter bar
    // above, if any -- the common case is adding a meeting while already
    // looking at one cohort's courses.
    setDraft((d) => [...d, { id: newId, label: `Class ${d.length + 1}`, date: "", link: "", recordingLink: "", recordingFile: null, assignedStudentIds: [], createdAt: Date.now(), cohortId: cohortId !== "all" ? cohortId : "", courseId: defaultCourse.id, moduleId: defaultCourse.modules[0]?.id }]);
    setExpandedId(newId);
  }
  // Delete is immediate — it drops the meeting from wherever it currently lives, no separate save needed.
  // Only the course that actually contains this meeting gets a new object
  // reference here -- every other course is returned completely unchanged
  // (same reference). setCourses (syncCourses in App.jsx) decides what to
  // save by comparing references, so returning a "new" object for every
  // course in the roster -- even ones nothing happened to -- fired a
  // needless save for every single one of them alongside the real one.
  // With enough courses, that's a burst of simultaneous requests instead
  // of one, and if any of the unrelated ones failed or got rate-limited,
  // the real deletion could look like it silently didn't save, even
  // though it went out fine.
  function removeMeeting(id) {
    setDraft((d) => d.filter((mt) => mt.id !== id));
    setCourses((prev) => prev.map((c) => {
      const hasItModule = c.modules.some((m) => (m.meetings || []).some((x) => x.id === id));
      const hasItGeneral = (c.generalMeetings || []).some((x) => x.id === id);
      if (!hasItModule && !hasItGeneral) return c;
      return {
        ...c,
        modules: c.modules.map((m) => (m.meetings || []).some((x) => x.id === id) ? { ...m, meetings: m.meetings.filter((x) => x.id !== id) } : m),
        generalMeetings: (c.generalMeetings || []).filter((x) => x.id !== id),
      };
    }));
  }
  // Saving one row removes it from wherever it's currently stored and (re)inserts it at its
  // chosen course/module — this is what lets a row's own module picker move it on save.
  // "other" is the sentinel for "not tied to a module" -- that destination
  // is course.generalMeetings instead of any module's own meetings array.
  // Same "only touch what actually changed" fix as removeMeeting above.
  function saveMeeting(id) {
    const mt = draft.find((x) => x.id === id);
    if (!mt) return;
    const { courseId, moduleId, ...meetingFields } = mt;
    const isGeneral = moduleId === "other";
    setCourses((prev) => prev.map((c) => {
      const hadItModule = c.modules.some((m) => (m.meetings || []).some((x) => x.id === id));
      const hadItGeneral = (c.generalMeetings || []).some((x) => x.id === id);
      const isDestination = c.id === courseId;
      if (!hadItModule && !hadItGeneral && !isDestination) return c;
      return {
        ...c,
        modules: c.modules.map((m) => {
          const withoutThis = (m.meetings || []).filter((x) => x.id !== id);
          if (isDestination && !isGeneral && m.id === moduleId) return { ...m, meetings: [...withoutThis, meetingFields] };
          return withoutThis.length === (m.meetings || []).length ? m : { ...m, meetings: withoutThis };
        }),
        generalMeetings: isDestination && isGeneral ? [...(c.generalMeetings || []).filter((x) => x.id !== id), meetingFields] : (c.generalMeetings || []).filter((x) => x.id !== id),
      };
    }));
    setSavedIds((s) => new Set(s).add(id));
    setTimeout(() => setSavedIds((s) => { const n = new Set(s); n.delete(id); return n; }), 2000);
  }

  const visible = draft.filter((mt) => {
    if (cohortId !== "all" && !filterCourses.some((c) => c.id === mt.courseId)) return false;
    if (courseFilterId !== "all" && mt.courseId !== courseFilterId) return false;
    return true;
  });

  return (
    <>
      <SectionHeader eyebrow="Manage" title="Virtual Meetings" action={<button onClick={addMeeting} disabled={coursesWithModules.length === 0} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> Add meeting</button>} />
      <div className="flex items-center gap-2 mb-5 flex-wrap">
        <span className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>Filter</span>
        <SelectF value={cohortId} onChange={(e) => { setCohortId(e.target.value); setCourseFilterId("all"); }} options={[{ value: "all", label: "All cohorts" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />
        <SelectF value={courseFilterId} onChange={(e) => setCourseFilterId(e.target.value)} options={[{ value: "all", label: "All courses" }, ...filterCourses.map((c) => ({ value: c.id, label: c.title }))]} />
      </div>
      {coursesWithModules.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>Add a course with at least one module before scheduling meetings.</div>}
      {coursesWithModules.length > 0 && visible.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>No virtual meetings match this filter yet — click "Add meeting" to schedule one.</div>}
      <div className="flex flex-col gap-4">
        {visible.map((mt) => {
          const course = courses.find((c) => c.id === mt.courseId);
          const expanded = expandedId === mt.id;
          return (
            <div key={mt.id} className="card rounded-2xl overflow-hidden">
              <button onClick={() => setExpandedId(expanded ? null : mt.id)} className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left">
                <div>
                  <div className="text-[14px]" style={{ fontWeight: 600 }}>{mt.label || "Untitled meeting"}</div>
                  <div className="text-[12px] mt-0.5" style={{ color: "var(--mut)" }}>
                    {course?.title || "No course yet"}
                    {mt.cohortId ? ` · ${cohorts.find((c) => c.id === mt.cohortId)?.name || "Unknown cohort"}` : " · All cohorts"}
                    {mt.date ? ` · ${new Date(mt.date).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : " · Date to be confirmed"}
                  </div>
                </div>
                <ChevronDown size={18} color="var(--mut2)" style={{ transform: expanded ? "rotate(180deg)" : "none", flexShrink: 0 }} />
              </button>
              {expanded && (
                <div className="px-5 pb-5 flex flex-col gap-3" style={{ borderTop: "1px dashed var(--line)" }}>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
                    <SelectF label="Cohort" value={mt.cohortId || ""} onChange={(e) => updateMeetingCohort(mt.id, e.target.value)} options={[{ value: "", label: "All cohorts" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />
                    <SelectF label="Course" value={mt.courseId} onChange={(e) => updateMeetingCourse(mt.id, e.target.value)} options={(mt.cohortId ? coursesWithModules.filter((c) => cohorts.find((co) => co.id === mt.cohortId)?.courseIds.includes(c.id)) : coursesWithModules).map((c) => ({ value: c.id, label: c.title }))} />
                    <SelectF label="Which module is this?" value={mt.moduleId} onChange={(e) => updateMeeting(mt.id, "moduleId", e.target.value === "other" ? "other" : Number(e.target.value))} options={[...(course?.modules || []).map((m, i) => ({ value: m.id, label: `Module ${i + 1} — ${m.title}` })), { value: "other", label: "Other — not part of a module" }]} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_0.85fr_0.75fr_1.5fr_auto] gap-3 items-end">
                    <Field label={mt.moduleId === "other" ? "Meeting title" : "Label"} value={mt.label} onChange={(e) => updateMeeting(mt.id, "label", e.target.value)} placeholder={mt.moduleId === "other" ? "e.g. Onboarding call" : "e.g. Tuesday class"} />
                    <Field label="Date" type="date" value={mt.date ? mt.date.split("T")[0] : ""} onChange={(e) => updateMeetingDatePart(mt.id, "date", e.target.value)} />
                    <Field label="Time" type="time" value={mt.date && mt.date.includes("T") ? mt.date.split("T")[1] : ""} onChange={(e) => updateMeetingDatePart(mt.id, "time", e.target.value)} />
                    <Field label="Meeting link" value={mt.link} onChange={(e) => updateMeeting(mt.id, "link", e.target.value)} placeholder="https://…" />
                    {confirmDeleteId === mt.id ? (
                      <div className="flex items-center gap-2 mb-2.5 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete?</span><button onClick={() => { removeMeeting(mt.id); setConfirmDeleteId(null); }} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes</button><button onClick={() => setConfirmDeleteId(null)} style={{ color: "var(--mut2)" }}>Cancel</button></div>
                    ) : (
                      <button onClick={() => setConfirmDeleteId(mt.id)} title="Delete this meeting" className="mb-2.5 flex items-center gap-1.5 text-[12px]" style={{ color: "var(--bad)" }}><Trash2 size={16} /> Delete</button>
                    )}
                  </div>
                  {mt.moduleId === "other" && (() => {
                    // Scoped to this meeting's own cohort now, not the admin's
                    // transient filter above -- "All cohorts" shows everyone
                    // enrolled in the course; picking one in the Cohort field
                    // above narrows the tag list to just its students, so a
                    // typo-prone list of 80 names doesn't have to be scrolled
                    // through to tag two people in one cohort.
                    const taggable = students.filter((s) => s.enrollments.some((e) => e.courseId === mt.courseId) && (!mt.cohortId || inCohort(s, mt.cohortId, mt.courseId)));
                    return (
                      <div className="pt-3" style={{ borderTop: "1px dashed var(--line)" }}>
                        <div className="f-label text-[10px] mb-2" style={{ color: "var(--mut2)" }}>Tag people (they'll be notified and see this under their own Virtual Meetings){mt.cohortId && ` — showing ${cohorts.find((c) => c.id === mt.cohortId)?.name || "this cohort"} only`}</div>
                        <div className="flex flex-wrap gap-2">
                          {taggable.length > 8 && <SearchBox className="mb-1" value={find} onChange={setFind} />}
                          {taggable.filter((s) => finds(find, [s.name, s.email])).map((s) => {
                            const tagged = (mt.assignedStudentIds || []).includes(s.id);
                            return <button key={s.id} type="button" onClick={() => updateMeeting(mt.id, "assignedStudentIds", tagged ? (mt.assignedStudentIds || []).filter((x) => x !== s.id) : [...(mt.assignedStudentIds || []), s.id])} className="f-code text-[11px] px-3 py-1.5 rounded-full" style={{ background: tagged ? "var(--fill)" : "var(--tint)", color: tagged ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{s.name}</button>;
                          })}
                          {taggable.length === 0 && <span className="text-[13px]" style={{ color: "var(--mut2)" }}>No students enrolled in this course {mt.cohortId ? "in this cohort " : ""}yet.</span>}
                        </div>
                      </div>
                    );
                  })()}
                  <div className="pt-3" style={{ borderTop: "1px dashed var(--line)" }}>
                    <div className="f-label text-[10px] mb-2" style={{ color: "var(--mut2)" }}>Virtual recording (after class, if there is one)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <Field label="Recording link" value={mt.recordingLink || ""} onChange={(e) => updateMeeting(mt.id, "recordingLink", e.target.value)} placeholder="https://…" />
                      <FileField label="Or upload a document (minutes, transcript)" value={mt.recordingFile || null} onChange={(v) => updateMeeting(mt.id, "recordingFile", v)} accept=".pdf,.doc,.docx,.txt" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-1"><button onClick={() => saveMeeting(mt.id)} className="btn-primary rounded-lg px-5 py-2 text-[13px] self-start">Save</button>{savedIds.has(mt.id) && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>Saved.</span>}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
// Same drag-to-place idea as CertificateTemplateEditor, extended with a
// fifth draggable element -- the photo frame -- which needs a size as well
// as a position, so it gets two range sliders (width/height) alongside the
// drag. One shared template for the whole Room, not one per course: Name,
// Student ID and Cohort belong to the student either way, and Programme is
// supplied by whichever course's own tab the student opens this from.
function IdCardTemplateEditor({ template, onSave, onClose }) {
  const [file, setFile] = useState(template?.file || null);
  const [photoBox, setPhotoBox] = useState(template?.photoBox || { xPct: 27, yPct: 48, widthPct: 32, heightPct: 55 });
  const [namePos, setNamePos] = useState(template?.namePos || { xPct: 62, yPct: 42 });
  const [idPos, setIdPos] = useState(template?.idPos || { xPct: 62, yPct: 50 });
  const [programmePos, setProgrammePos] = useState(template?.programmePos || { xPct: 62, yPct: 58 });
  const [cohortPos, setCohortPos] = useState(template?.cohortPos || { xPct: 62, yPct: 66 });
  const [fontSizePct, setFontSizePct] = useState(template?.fontSizePct || 3);
  const boxRef = useRef(null);
  const draggingRef = useRef(null);
  const setters = { photo: setPhotoBox, name: setNamePos, id: setIdPos, programme: setProgrammePos, cohort: setCohortPos };
  async function onFilePick(e) { const f = e.target.files?.[0]; if (!f) return; setFile({ name: f.name, dataUrl: await prepareImage(f, { maxDim: 2100, quality: 0.9 }) }); }
  function posFromEvent(e) {
    const rect = boxRef.current.getBoundingClientRect();
    return { xPct: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)), yPct: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)) };
  }
  function onDrag(e) {
    const key = draggingRef.current;
    if (!key) return;
    const p = posFromEvent(e);
    if (key === "photo") setPhotoBox((b) => ({ ...b, ...p }));
    else setters[key]((prev) => ({ ...prev, ...p }));
  }
  const markers = [
    { key: "name", label: "Name", pos: namePos, sample: "Jane Doe" },
    { key: "id", label: "Student ID", pos: idPos, sample: "FJ/2026/001" },
    { key: "programme", label: "Programme", pos: programmePos, sample: "Virtual Assistant Mastery" },
    { key: "cohort", label: "Cohort", pos: cohortPos, sample: "Blueprint Cohort" },
  ];
  return (
    <div className="card rounded-2xl p-6 mb-4">
      <div className="flex items-center justify-between mb-4"><div className="text-[15px]" style={{ fontWeight: 600 }}>Student ID card template</div><button onClick={onClose}><X size={16} color="var(--mut2)" /></button></div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer inline-flex items-center gap-1.5" style={{ fontWeight: 600 }}><UploadCloud size={14} /> {file ? "Replace template image" : "Upload template image"}<input type="file" accept="image/*" onChange={onFilePick} style={{ display: "none" }} /></label>
        {file && <button onClick={() => setFile(null)} className="rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600, color: "var(--bad)", border: "1px solid var(--line)" }}><Trash2 size={14} /> Delete image</button>}
      </div>
      {file && (
        <>
          <div className="text-[12px] mb-2" style={{ color: "var(--mut)" }}>Drag the photo frame and each field to where it should sit. The dashed box is the photo frame — a student's photo gets cropped to fill it.</div>
          <div
            ref={boxRef}
            onPointerMove={onDrag}
            onPointerUp={() => { draggingRef.current = null; }}
            onPointerLeave={() => { draggingRef.current = null; }}
            className="relative rounded-xl overflow-hidden mb-4"
            style={{ border: "1px solid var(--line)", touchAction: "none", containerType: "inline-size" }}
          >
            <img src={file.dataUrl} alt="" style={{ display: "block", width: "100%" }} draggable={false} />
            <div
              onPointerDown={(e) => { e.preventDefault(); draggingRef.current = "photo"; setPhotoBox((b) => ({ ...b, ...posFromEvent(e) })); }}
              style={{ position: "absolute", left: `${photoBox.xPct}%`, top: `${photoBox.yPct}%`, width: `${photoBox.widthPct}%`, height: `${photoBox.heightPct}%`, transform: "translate(-50%,-50%)", border: "2px dashed var(--accent)", background: "color-mix(in srgb, var(--accent) 12%, transparent)", cursor: "grab", display: "flex", alignItems: "center", justifyContent: "center" }}
            ><span className="f-code text-[10px]" style={{ color: "var(--accent)", fontWeight: 600 }}>Photo</span></div>
            {markers.map((m) => (
              <div
                key={m.key}
                onPointerDown={(e) => { e.preventDefault(); draggingRef.current = m.key; setters[m.key]((prev) => ({ ...prev, ...posFromEvent(e) })); }}
                style={{ position: "absolute", left: `${m.pos.xPct}%`, top: `${m.pos.yPct}%`, transform: "translate(0,-50%)", fontFamily: "Georgia, serif", fontWeight: 600, fontSize: `${fontSizePct}cqw`, color: "#1B2A4A", cursor: "grab", whiteSpace: "nowrap", padding: "2px 6px" }}
              >{m.sample}</div>
            ))}
          </div>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Text size</div><input type="range" min={1.5} max={6} step={0.25} value={fontSizePct} onChange={(e) => setFontSizePct(Number(e.target.value))} style={{ width: "100%" }} /></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Photo frame width</div><input type="range" min={10} max={70} step={1} value={photoBox.widthPct} onChange={(e) => setPhotoBox((b) => ({ ...b, widthPct: Number(e.target.value) }))} style={{ width: "100%" }} /></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Photo frame height</div><input type="range" min={10} max={90} step={1} value={photoBox.heightPct} onChange={(e) => setPhotoBox((b) => ({ ...b, heightPct: Number(e.target.value) }))} style={{ width: "100%" }} /></label>
        </>
      )}
      <div className="flex items-center gap-4">
        <button disabled={!file} onClick={() => onSave({ file, photoBox, namePos, idPos, programmePos, cohortPos, fontSizePct })} className="btn-primary rounded-lg px-5 py-2.5 text-[13px] disabled:opacity-40">Save template</button>
        {template && <button onClick={() => onSave(null)} className="text-[13px]" style={{ color: "var(--bad)" }}>Remove template</button>}
      </div>
    </div>
  );
}
export function CoursesTab({ courses, setCourses, testimonials, students = [], setStudents, tasks, taskStore, cohorts }) {
  const [showAdd, setShowAdd] = useState(false); const [openCourseId, setOpenCourseId] = useState(null);
  function addCourse(data) { setCourses((prev) => [...prev, { id: "c" + Date.now(), status: "draft", modules: [], ...data }]); }
  const openCourse = openCourseId ? courses.find((c) => c.id === openCourseId) : null;
  if (openCourse) return <CourseManager tasks={tasks} taskStore={taskStore} cohorts={cohorts} course={openCourse} testimonials={testimonials} setCourses={setCourses} students={students} setStudents={setStudents} onBack={() => setOpenCourseId(null)} />;
  return (
    <>
      <SectionHeader eyebrow="Manage" title="Courses" action={<button onClick={() => setShowAdd((s) => !s)} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> Add course</button>} />
      {showAdd && <AddCourseForm onAdd={addCourse} onClose={() => setShowAdd(false)} />}
      <div className="flex flex-col gap-4">{courses.map((c) => <button key={c.id} onClick={() => setOpenCourseId(c.id)} className="card card-pop rounded-2xl p-6 w-full text-left flex items-center gap-4 flex-wrap sm:flex-nowrap"><div className="rounded-xl overflow-hidden shrink-0" style={{ width: 64, height: 64, background: c.image ? "var(--panel)" : "color-mix(in srgb, var(--accent) 20%, var(--card))" }}>{c.image ? <img src={c.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div className="w-full h-full flex items-center justify-center"><GraduationCap size={22} color="var(--accent)" /></div>}</div><div className="min-w-0" style={{ flex: "1 1 150px" }}><div className="f-display text-[19px]" style={{ fontWeight: 600 }}>{c.title}</div><div className="text-[13px] mt-1" style={{ color: "var(--mut)" }}>{c.modules.length} modules · {c.durationWeeks} weeks · {c.level}</div></div><span className="f-label text-[10px] px-3 py-1.5 rounded-full shrink-0 tint-badge">{c.status === "live" ? "Published" : "Unpublished"}</span><ChevronRight size={18} color="var(--mut2)" /></button>)}</div>
    </>
  );
}


// A remark from Fidelia on a quick check -- can be written (or changed) at any
// point, including on one that passed by itself. Saved on that attempt's record.
function saveQuickCheckRemark({ student, enrollmentId, q, remark, setStudents }) {
  const r = (remark || "").trim(), at = Date.now();
  const apply = (x) => { const { remark: _old, remarkAt: _oldAt, ...rest } = x; return r ? { ...rest, remark: r, remarkAt: at } : rest; };
  setStudents((prev) => prev.map((s) => s.id !== student.id ? s : { ...s, enrollments: s.enrollments.map((e) => {
    if (e.id !== enrollmentId) return e;
    const log = e.quickChecks || [];
    const { id, moduleId, proofs, submittedAt, score, outcome, decidedAt } = q;
    if (log.some((x) => x.id === id)) return { ...e, quickChecks: log.map((x) => x.id === id ? apply(x) : x) };
    return { ...e, quickChecks: [...log, apply({ id, moduleId, proofs, submittedAt, score, outcome, decidedAt })] };
  }) }));
}
function decideQuickCheck({ student, enrollmentId, approve, courses, setStudents, remark }) {
  const enrollment = student.enrollments.find((e) => e.id === enrollmentId);
  const course = courses.find((c) => c.id === enrollment?.courseId);
  const module = course?.modules.find((m) => m.id === enrollment?.pendingReview?.moduleId);
  setStudents((prev) => prev.map((s) => s.id !== student.id ? s : {
    ...s,
    enrollments: s.enrollments.map((e) => {
      if (e.id !== enrollmentId || !e.pendingReview) return e;
      const moduleId = e.pendingReview.moduleId;
      const pr = e.pendingReview, outcome = approve ? "approved" : "sent back", decidedAt = Date.now();
      const r = (remark || "").trim(), withRemark = r ? { remark: r, remarkAt: decidedAt } : {};
      // Keep the answers: mark this attempt's record decided (or create
      // it, for one submitted before records were kept) rather than
      // letting clearing pendingReview erase them.
      const log = e.quickChecks || [];
      const found = log.some((q) => q.moduleId === moduleId && q.submittedAt === pr.submittedAt);
      const quickChecks = found
        ? log.map((q) => q.moduleId === moduleId && q.submittedAt === pr.submittedAt ? { ...q, outcome, decidedAt, ...withRemark } : q)
        : [...log, { id: "qc" + pr.submittedAt, moduleId, proofs: pr.proofs || [pr.proof], submittedAt: pr.submittedAt, score: pr.autoScore, outcome, decidedAt, ...withRemark }];
      return {
        ...e,
        quickChecks,
        pendingReview: null,
        // Sent back on a module they had already passed (a redo): ask them to do it again.
        ...(!approve && e.completedModuleIds.includes(moduleId) && { redo: { ...(e.redo || {}), [moduleId]: { at: decidedAt } } }),
        // A timed quick check that was sent back starts with fresh attempts.
        ...(!approve && e.timed?.[moduleId] && { timed: Object.fromEntries(Object.entries(e.timed).filter(([k]) => String(k) !== String(moduleId))) }),
        completedModuleIds: approve ? [...new Set([...e.completedModuleIds, moduleId])] : e.completedModuleIds,
      };
    }),
  }));
  if (module) sendQuickCheckDecisionEmail({ email: student.email, name: student.name, moduleTitle: module.title, courseName: course?.title, approved: approve });
}

// A row. With `onToggle`/`open` it expands in place (the per-student list);
// with `onOpen` it's a plain button that opens the full page (the inbox), so
// reading one submission never pushes the rest of the list down.
function SubmissionRow({ it, open, onToggle, onOpen, showStudent }) {
  const head = (
    <>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap"><SubmissionBadges it={it} />{showStudent && <span className="text-[14px]" style={{ fontWeight: 600 }}>{it.student.name}</span>}{!showStudent && <span className="text-[14px]" style={{ fontWeight: 600 }}>{it.title}</span>}</div>
        {showStudent && <div className="text-[13.5px] mt-1" style={{ color: "var(--ink2)" }}>{it.title}</div>}
        <div className="text-[11.5px] mt-0.5" style={{ color: "var(--mut2)" }}>{it.course}{it.at ? ` · ${formatDateTime(it.at)}` : ""}{it.folder == null && it.kind === "quick" ? " · earlier attempt" : ""}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="f-code text-[10px]" style={{ color: submissionStatusColor(it.status), fontWeight: 600 }}>{sent((it.label || ""))}</span>
        {it.score != null && <span className="f-code text-[11px]" style={{ fontWeight: 600 }}>{it.score}%</span>}
        {onOpen ? <ChevronRight size={15} color="var(--mut2)" /> : <ChevronDown size={15} color="var(--mut2)" style={{ transform: open ? "rotate(180deg)" : "none" }} />}
      </div>
    </>
  );
  return (
    <div className="rounded-lg" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
      <button onClick={onOpen || onToggle} className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 flex-wrap">{head}</button>
      {open && !onOpen && <div className="px-4 pb-4 pt-3 flex flex-col gap-3" style={{ borderTop: "1px dashed var(--line)" }}><SubmissionBody it={it} /></div>}
    </div>
  );
}
// Everything one student has handed in, newest first. Read-only: grading
// happens in the Submissions inbox, the Tasks tab, or "Awaiting your review".
function StudentSubmissions({ student, tasks, courses }) {
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);
  const items = buildSubmissionItems(student, tasks, courses);
  const shown = items.filter((i) => filter === "all" || i.kind === filter);
  const chip = (key, label) => <button key={key} onClick={() => setFilter(key)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: filter === key ? "var(--fill)" : "var(--tint)", color: filter === key ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{label}</button>;
  return (
    <div className="pt-5 mb-5" style={{ borderTop: "1px solid var(--tint)" }}>
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Submissions · {items.length}</div>
        <div className="flex gap-2">{chip("all", "All")}{chip("task", "Tasks")}{chip("quick", "Quick checks")}</div>
      </div>
      {shown.length === 0 && <div className="text-[13px]" style={{ color: "var(--mut2)" }}>Nothing submitted yet.</div>}
      <div className="flex flex-col gap-2">{shown.map((it) => <SubmissionRow key={it.id} it={it} open={openId === it.id} onToggle={() => setOpenId(openId === it.id ? null : it.id)} />)}</div>
    </div>
  );
}
// The inbox: every student's submissions in one place, sorted into folders by
// where they stand. Nothing here is stored -- the folder is worked out from
// the submission's status each time, so grading or a resubmission moves a row
// from one folder to another on its own. Clicking a row opens that one
// submission as its own page (with a Back button) rather than dropping down
// inside the list.
export function SubmissionsTab({ setTasks, taskStore, students, setStudents, tasks, courses, cohorts = [], onOpenTask }) {
  const [folder, setFolder] = useState("awaiting");
  const [openId, setOpenId] = useState(null);
  const [q, setQ] = useState("");
  // "all" = everyone, "none" = students who aren't in any cohort, else a cohort id.
  const [cohortId, setCohortId] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const [kind, setKind] = useState("all");
  const [remarkDraft, setRemarkDraft] = useState(""); const [remarkSaved, setRemarkSaved] = useState(false);
  // A cohort only offers its own courses; anyone in no cohort could be in
  // any course, so "no cohort" and "all" list them all.
  const activeCohort = cohorts.find((c) => c.id === cohortId);
  const courseOptions = activeCohort ? courses.filter((c) => (activeCohort.courseIds || []).includes(c.id)) : courses;
  const courseValid = courseId === "all" || courseOptions.some((c) => c.id === courseId);
  const effectiveCourse = courseValid ? courseId : "all";
  const everything = students.flatMap((s) => buildSubmissionItems(s, tasks, courses));
  const all = students
    .flatMap((s) => buildSubmissionItems(s, tasks, courses).filter((i) => cohortId === "all" || (cohortId === "none" ? !courseCohort(s, i.courseId) : courseCohort(s, i.courseId) === cohortId)))
    .filter((i) => effectiveCourse === "all" || i.courseId === effectiveCourse)
    .filter((i) => kind === "all" || i.kind === kind)
    .sort((a, b) => b.at - a.at);
  const inFolder = (f) => f === "requests" ? requests : all.filter((i) => f === "all" || i.folder === f);
  // Students who used all their attempts on a timed quick check and asked for more.
  const requests = students
    .flatMap((s) => s.enrollments.filter((e) => cohortId === "all" || (cohortId === "none" ? !enrolCohort(s, e) : enrolCohort(s, e) === cohortId)).flatMap((e) => Object.entries(e.timed || {}).filter(([, t]) => t.requestedAt).map(([mid, t]) => { const crs = courses.find((c) => c.id === e.courseId); return { id: `req-${e.id}-${mid}`, s, e, mid, t, course: crs, mod: crs?.modules.find((m) => String(m.id) === String(mid)) }; })))
    .filter((r) => effectiveCourse === "all" || r.course?.id === effectiveCourse)
    .sort((a, b) => b.t.requestedAt - a.t.requestedAt);
  function answerRequest(r, approve) {
    const at = Date.now();
    setStudents((prev) => prev.map((s) => s.id !== r.s.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id !== r.e.id ? e : { ...e, timed: { ...(e.timed || {}), [r.mid]: approve ? { ...e.timed[r.mid], bonus: (e.timed[r.mid].bonus || 0) + EXTRA_ATTEMPTS, requestedAt: null, lastEnd: null, approvedAt: at } : { ...e.timed[r.mid], requestedAt: null, declinedAt: at } } }) }));
    if (approve && r.s.email) sendAttemptsApprovedEmail({ email: r.s.email, name: r.s.name, moduleTitle: r.mod?.title || "your quick check", courseName: r.course?.title });
  }
  const folders = [{ key: "awaiting", label: "Awaiting review" }, { key: "rework", label: "Needs rework" }, { key: "approved", label: "Approved" }, { key: "requests", label: "Requests" }, { key: "all", label: "All" }];
  const needle = q.trim().toLowerCase();
  // Searching looks in every folder, not only the open one.
  const shown = (needle && folder !== "requests" ? all : inFolder(folder)).filter((i) => finds(q, [(i.student || i.s).name, (i.student || i.s).email, i.title || i.mod?.title]));
  const empty = { requests: "No requests for more attempts.", awaiting: "Nothing waiting for you — you're all caught up.", rework: "Nothing is out with a student for rework.", approved: "Nothing approved yet.", all: "No submissions yet." };

  const open = openId ? everything.find((i) => i.id === openId) : null;
  useEffect(() => { setRemarkDraft(open?.q?.remark || ""); setRemarkSaved(false); }, [openId]);
  if (open) {
    const inCohortNamed = cohortName(cohorts, courseCohort(open.student, open.courseId));
    const decide = (approve) => { decideQuickCheck({ student: open.student, enrollmentId: open.enrollmentId, approve, courses, setStudents, remark: remarkDraft }); setOpenId(null); };
    const saveRemark = () => { saveQuickCheckRemark({ student: open.student, enrollmentId: open.enrollmentId, q: open.q, remark: remarkDraft, setStudents }); setRemarkSaved(true); setTimeout(() => setRemarkSaved(false), 2500); };
    return (
      <div className="max-w-[760px]">
        <button onClick={() => setOpenId(null)} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to submissions</button>
        <div className="card rounded-2xl p-7">
          <div className="flex items-center gap-2 flex-wrap mb-2"><SubmissionBadges it={open} /></div>
          <div className="f-display text-[24px]" style={{ fontWeight: 600 }}>{open.student.name}</div>
          <div className="text-[15px] mt-1" style={{ fontWeight: 600 }}>{open.title}</div>
          <div className="text-[12.5px] mt-1 mb-5" style={{ color: "var(--mut)" }}>{[open.course, inCohortNamed, open.at ? formatDateTime(open.at) : null].filter(Boolean).join(" · ")}</div>
          <div className="flex items-center gap-2 mb-5"><span className="f-code text-[11px] px-2.5 py-1 rounded-full" style={{ background: "var(--tint)", color: submissionStatusColor(open.status), fontWeight: 600 }}>{sent((open.label || ""))}</span>{open.score != null && <span className="f-code text-[12px]" style={{ fontWeight: 600 }}>{open.score}%</span>}{open.autoCheck != null && <span className="text-[12px]" style={{ color: "var(--mut2)" }}>Auto-check: {open.autoCheck}% keyword match — a guide for you, not a grade</span>}{open.folder == null && open.kind === "quick" && <span className="text-[12px]" style={{ color: "var(--mut2)" }}>earlier attempt</span>}</div>
          {!open.task?.isCapstone && <div className="flex flex-col gap-3 mb-6"><SubmissionBody it={open} /></div>}
          {open.kind === "quick" && (
            <div className="mb-6">
              <div className="f-label text-[11px] mb-1.5" style={{ color: "var(--mut)" }}>Remark for {(open.student.name || "").split(" ")[0]} (optional — they'll see it in their Submissions)</div>
              <textarea className="input-field rounded-lg px-3 py-2 text-[13px] w-full" rows={3} placeholder={open.awaiting ? "Add a remark with your decision…" : "Leave a remark on this one…"} value={remarkDraft} onChange={(e) => setRemarkDraft(e.target.value)} />
              {!open.awaiting && <div className="flex items-center gap-3 mt-2"><button disabled={remarkDraft.trim() === (open.q.remark || "")} onClick={saveRemark} className="btn-soft rounded-lg px-5 py-2 text-[13px] disabled:opacity-40">Save remark</button>{remarkSaved && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>Saved ✓</span>}</div>}
            </div>
          )}
          {open.kind === "quick" && open.awaiting && (
            <div className="flex items-center gap-3 pt-5" style={{ borderTop: "1px solid var(--tint)" }}><button onClick={() => decide(true)} className="btn-primary rounded-lg px-5 py-2.5 text-[13px]">Approve — unlock next module</button><button onClick={() => decide(false)} className="text-[13px]" style={{ color: "var(--bad)" }}>Send back</button></div>
          )}
          {open.kind === "task" && (
            open.task.isCapstone ? <CapstoneGrader key={`${open.id}-${open.sub.round || 0}`} task={open.task} student={open.student} course={courses.find((c) => c.id === open.courseId)} taskStore={taskStore} setStudents={setStudents} onDone={() => setOpenId(null)} />
            : <div className="pt-5" style={{ borderTop: "1px solid var(--tint)" }}><button onClick={() => onOpenTask(open.task.id)} className="btn-soft rounded-lg px-5 py-2.5 text-[13px]" style={{ fontWeight: 600 }}>{open.folder === "awaiting" ? "Open task to grade" : "Open task to review or change the grade"}</button></div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <SectionHeader eyebrow="Review" title="Submissions" action={<DownloadButton title="Download submissions" file="submissions" scopes={[...(folder === "requests" ? [] : [{ label: folders.find((f) => f.key === folder)?.label || "Shown now", rows: shown }]), ...(folder === "all" ? [] : [{ label: "All submissions", rows: all }])]}
        columns={[{ key: "name", label: "Name", get: (i) => String(i.student?.name || "").trim() }, { key: "email", label: "Email", get: (i) => i.student?.email }, { key: "title", label: "Task or quick check", get: (i) => i.title }, { key: "course", label: "Course", get: (i) => i.course || "" }, { key: "kind", label: "Type", get: (i) => i.kind === "task" ? "Task" : "Quick check" }, { key: "status", label: "Status", get: (i) => sent(i.label) }, { key: "score", label: "Score", get: (i) => i.score ?? "" }, { key: "date", label: "Date", get: (i) => i.at ? new Date(i.at).toISOString().slice(0, 10) : "" }]}
        presets={[{ label: "Name and score", keys: ["name", "title", "score"] }, { label: "Name and status", keys: ["name", "title", "status"] }, { label: "Everything", keys: ["name", "email", "title", "course", "kind", "status", "score", "date"] }]} />} />
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <span className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>Show</span>
        <SelectF value={kind} onChange={(e) => setKind(e.target.value)} options={[{ value: "all", label: "Tasks & quick checks" }, { value: "task", label: "Tasks only" }, { value: "quick", label: "Quick checks only" }]} />
        <SelectF value={cohortId} onChange={(e) => { setCohortId(e.target.value); setCourseId("all"); }} options={[{ value: "all", label: "All cohorts" }, ...cohorts.map((c) => ({ value: c.id, label: c.name })), { value: "none", label: "No cohort" }]} />
        <SelectF value={effectiveCourse} onChange={(e) => setCourseId(e.target.value)} options={[{ value: "all", label: "All courses" }, ...courseOptions.map((c) => ({ value: c.id, label: c.title }))]} />
      </div>
      <div className="flex items-center gap-2 flex-wrap mb-5">
        {folders.map((f) => { const n = inFolder(f.key).length; const on = folder === f.key; return <button key={f.key} onClick={() => setFolder(f.key)} className="f-label text-[12px] px-4 py-2 rounded-full flex items-center gap-2" style={{ background: on ? "var(--fill)" : "var(--tint)", color: on ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{f.label}<span className="f-code text-[10px] rounded-full px-1.5" style={{ background: on ? "rgba(250,246,236,.25)" : "var(--line)" }}>{n}</span></button>; })}
        <SearchBox value={q} onChange={setQ} placeholder="Search a name, email or title" />
      </div>
      {shown.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>{needle ? "No matches." : empty[folder]}</div>}
      {folder === "requests"
        ? <div className="flex flex-col gap-3">{shown.map((r) => (
            <div key={r.id} className="card rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
              <div className="min-w-0" style={{ flex: "1 1 260px" }}>
                <div className="text-[16px]" style={{ fontWeight: 600 }}>{r.s.name}</div>
                <div className="text-[13.5px] mt-0.5" style={{ color: "var(--ink2)" }}>Asked for more attempts on <strong>{r.mod?.title || "a quick check"}</strong> · {r.course?.title}</div>
                <div className="text-[12px] mt-1" style={{ color: "var(--mut2)" }}>{formatDateTime(r.t.requestedAt)} · used {r.t.used || 0} attempts</div>
              </div>
              <div className="flex items-center gap-3 shrink-0"><button onClick={() => answerRequest(r, true)} className="btn-primary rounded-lg px-5 py-2.5 text-[13.5px]">Approve — {EXTRA_ATTEMPTS} more attempts</button><button onClick={() => answerRequest(r, false)} className="text-[13px]" style={{ color: "var(--bad)" }}>Decline</button></div>
            </div>
          ))}</div>
        : <div className="flex flex-col gap-2">{shown.map((it) => <SubmissionRow key={it.id} it={it} showStudent onOpen={() => setOpenId(it.id)} />)}</div>}
    </>
  );
}
export function StudentDetail({ applied = [], onOpenApplicant, phone, student, applicant, setStudents, courses, cohorts, tasks, onClose, onDelete }) {
  const [status, setStatus] = useState(student.accountStatus); const [moving, setMoving] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [manageAccessId, setManageAccessId] = useState(null);
  // A student's name has no edit control anywhere else in the app --
  // deliberately, since it should only ever be changed here, by the
  // signed-in admin. The database's own rules enforce that too (a
  // student's own session can't change it, no matter what's sent), so
  // this is the one legitimate place a correction belongs.
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(student.name);
  function saveName() { const v = nameDraft.trim(); if (!v) return; setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, name: v } : s)); setEditingName(false); }
  function saveStatus(v) { setStatus(v); setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, accountStatus: v } : s)); }
  function reissue(enrollmentId) { const code = genCode(); setStudents((prev) => prev.map((s) => s.id !== student.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id === enrollmentId ? { ...e, code } : e) })); }
  function toggleAccess(enrollmentId, tabId) {
    setStudents((prev) => prev.map((s) => s.id !== student.id ? s : {
      ...s,
      enrollments: s.enrollments.map((e) => {
        if (e.id !== enrollmentId) return e;
        const current = e.restrictedTabs || [];
        const next = current.includes(tabId) ? current.filter((t) => t !== tabId) : [...current, tabId];
        return { ...e, restrictedTabs: next };
      }),
    }));
  }
  function decideReview(enrollmentId, approve) { decideQuickCheck({ student, enrollmentId, approve, courses, setStudents }); }
  const pendingReviews = student.enrollments.filter((e) => e.pendingReview);
  return (
    <div>
      <button onClick={onClose} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to roster</button>
      <div className="card rounded-2xl p-7 mb-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <div className="rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ width: 52, height: 52, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>{student.photo ? <img src={student.photo.dataUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <UserCircle size={24} color="var(--accent)" />}</div>
          <div>
            {editingName ? (
              <div className="flex items-center gap-2">
                <input className="input-field rounded-lg px-3 py-1.5 text-[18px]" style={{ fontWeight: 600 }} value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} autoFocus />
                <button onClick={saveName} className="btn-primary rounded-full px-3 py-1.5 text-[12px]">Save</button>
                <button onClick={() => { setNameDraft(student.name); setEditingName(false); }} className="text-[12px]" style={{ color: "var(--mut2)" }}>Cancel</button>
              </div>
            ) : (
              <div className="flex items-center gap-2"><div className="f-display text-[21px]" style={{ fontWeight: 600 }}>{student.name}</div><button onClick={() => setEditingName(true)}><Pencil size={13} color="var(--mut2)" /></button></div>
            )}
            <div className="text-[14px]" style={{ color: "var(--mut)" }}>{student.email}</div>
            <div className="mt-3 flex flex-wrap gap-3"><EmailButton email={student.email} name={student.name} /><WhatsAppButton phone={phone} name={student.name} /></div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {confirmingDelete ? (
            <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Delete this student?</span><button onClick={onDelete} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes, delete</button><button onClick={() => setConfirmingDelete(false)} style={{ color: "var(--mut2)" }}>Cancel</button></div>
          ) : (
            <button onClick={() => setConfirmingDelete(true)} className="flex items-center gap-1.5 text-[12px]" style={{ color: "var(--bad)" }}><Trash2 size={14} /> Delete student</button>
          )}
        </div>
      </div>
      {(student.bio || student.socialLinks?.length > 0) && (
        <div className="rounded-lg px-4 py-3 mb-5" style={{ background: "var(--panel)" }}>
          {student.bio && <div className="text-[13.5px] mb-2" style={{ color: "var(--ink2)" }}>{student.bio}</div>}
          {student.socialLinks?.length > 0 && <div className="flex flex-wrap gap-2">{student.socialLinks.filter((l) => l.url).map((l) => <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="f-code text-[11px] px-2.5 py-1 rounded-full tint-badge">{SOCIAL_PLATFORMS.find((p) => p.value === l.platform)?.label || l.platform}</a>)}</div>}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
        <div><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Student ID</div><div className="text-[14px] f-code">{student.studentId}</div></div>
        <div><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>{cohortIdsOf(student).length > 1 ? "Cohorts" : "Cohort"}</div><div className="text-[14px]">{cohortNames(cohorts, student) || "None yet"}</div></div>
      </div>
      <div className="mb-5"><SelectF label="Account status" value={status} onChange={(e) => saveStatus(e.target.value)} options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }, { value: "suspended", label: "Suspended" }]} /></div>
      {pendingReviews.length > 0 && (
        <div className="mb-5 pb-5" style={{ borderBottom: "1px solid var(--tint)" }}>
          <div className="f-label text-[11px] mb-3" style={{ color: "var(--bad)" }}>Awaiting your review</div>
          <div className="flex flex-col gap-3">{pendingReviews.map((e) => {
            const course = courses.find((c) => c.id === e.courseId);
            const module = course?.modules.find((m) => m.id === e.pendingReview.moduleId);
            return (
              <div key={e.id} className="rounded-xl p-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
                <div className="flex items-center justify-between mb-1"><div className="text-[13px]" style={{ fontWeight: 600 }}>{course?.title} — {module?.title}</div>{typeof e.pendingReview.autoScore === "number" && <span className="f-code text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--tint)", color: "var(--mut)" }}>Auto-check: {e.pendingReview.autoScore}% match</span>}</div>
                {module && normalizeQuestions(module).map((q, qi) => (
                  <div key={q.id || qi} className="mb-3">
                    {q.prompt && <RichText html={q.prompt} className="rich-content text-[12px] mb-1.5" style={{ color: "var(--mut)" }} />}
                    <AnswerValue module={module} q={q} value={(e.pendingReview.proofs || [e.pendingReview.proof])[qi]} />
                  </div>
                ))}
                <div className="flex items-center gap-2"><button onClick={() => decideReview(e.id, true)} className="btn-primary rounded-lg px-4 py-2 text-[12px]">Approve — unlock next module</button><button onClick={() => decideReview(e.id, false)} className="text-[12px]" style={{ color: "var(--bad)" }}>Send back</button></div>
              </div>
            );
          })}</div>
        </div>
      )}
      <div className="f-label text-[11px] mb-3" style={{ color: "var(--mut)" }}>Their courses, and the cohort for each one</div>
      {moving && <MoveDialog students={[student]} only={moving} courses={courses} cohorts={cohorts} setStudents={setStudents} onClose={() => setMoving(null)} />}
      <div className="flex flex-col gap-2 mb-5">{student.enrollments.map((e) => {
        const studentCohort = cohorts.find((c) => c.id === enrolCohort(student, e));
        const endedDaysAgo = studentCohort?.endDate ? Math.floor((Date.now() - new Date(studentCohort.endDate).getTime()) / 86400000) : null;
        const restricted = new Set(e.restrictedTabs || []);
        const course = courses.find((c) => c.id === e.courseId);
        const elig = course ? courseEligibility(tasks, course, e, student.id) : null;
        return (
          <div key={e.id} className="rounded-lg px-4 py-3" style={{ background: "var(--panel)" }}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-[14px]" style={{ fontWeight: 600 }}>{course?.title}</div>
                  {elig && (elig.eligible
                    ? <span className="f-code text-[9px] px-2 py-0.5 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Graduated</span>
                    : <span className="f-code text-[9px] px-2 py-0.5 rounded-full" style={{ background: "var(--tint)", color: "var(--ink2)", fontWeight: 600 }}>Still in training</span>)}
                </div>
                <div className="flex items-center gap-2 flex-wrap my-1.5"><span className="tint-badge rounded-full px-3 py-1 text-[13px]" style={{ fontWeight: 600 }}>{studentCohort?.name || "No cohort"}</span><button onClick={() => setMoving(e.id)} className="accent-text text-[14px]" style={{ minHeight: 40, textDecoration: "underline", textUnderlineOffset: 4 }}>Move to another cohort</button></div>
                <div className="f-code text-[10px]" style={{ color: "var(--mut)" }}>{codeNotUsed(e) ? <CodeTag /> : sent(e.status)} · {e.completedModuleIds.length}/{course?.modules.length || 8} modules{restricted.size > 0 ? ` · ${restricted.size} area${restricted.size === 1 ? "" : "s"} restricted` : ""}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="f-code text-[13px]">{e.code}</span>
                <button onClick={() => reissue(e.id)} className="f-label text-[10px] accent-text">Reissue</button>
                <button onClick={() => setManageAccessId(manageAccessId === e.id ? null : e.id)} className="f-label text-[10px] accent-text">{manageAccessId === e.id ? "Hide" : "Manage access"}</button>
              </div>
            </div>
            {manageAccessId === e.id && (
              <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--line)" }}>
                {endedDaysAgo != null && endedDaysAgo > 0 && (
                  <div className="text-[12px] rounded-lg px-3 py-2 mb-3" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>{studentCohort.name} ended {endedDaysAgo === 1 ? "1 day" : `${endedDaysAgo} days`} ago.</div>
                )}
                {STUDENT_ACCESS_TABS.map((group) => (
                  <div key={group.group}>
                    <div className="f-label text-[10px] mt-2 mb-1" style={{ color: "var(--mut2)" }}>{sent(group.group)}</div>
                    {group.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-1.5" style={{ borderBottom: "1px solid var(--tint)" }}>
                        <div><div className="text-[13px]">{item.label}</div>{item.sub && <div className="text-[11px]" style={{ color: "var(--mut2)" }}>{item.sub}</div>}</div>
                        <button onClick={() => toggleAccess(e.id, item.id)} className="rounded-full shrink-0" style={{ width: 36, height: 21, background: !restricted.has(item.id) ? "var(--good-fill)" : "var(--line)", position: "relative", transition: "background .15s" }}>
                          <span style={{ position: "absolute", top: 2, left: !restricted.has(item.id) ? 17 : 2, width: 17, height: 17, borderRadius: "50%", background: "var(--card)", transition: "left .15s" }} />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}</div>
      {applied.map((a) => { const ok = a.status === "accepted"; return <div key={a.id} className="rounded-xl px-5 py-4 mb-5 flex items-center justify-between gap-4 flex-wrap text-[15px]" style={{ background: "var(--warn-bg)" }}>
        <span className="min-w-0" style={{ flex: "1 1 260px" }}><strong style={{ fontWeight: 600 }}>{courses.find((c) => c.id === a.courseId)?.title || "Another course"}</strong> {ok ? "was accepted, but it is not in this account, so they can't see it." : a.status === "receipt" ? "is waiting for you to check their receipt and accept them." : a.status === "reviewed" ? "is not in this account yet. You reviewed them, and they haven't finished confirming their place." : "is not in this account yet. You haven't accepted this application."}</span>
        {onOpenApplicant && <button onClick={() => onOpenApplicant(a.id)} className="btn-primary rounded-full px-5 text-[15px]" style={{ minHeight: 46 }}>{ok ? "Add it to this account" : "Open the application"}</button>}</div>; })}
      <StudentSubmissions student={student} tasks={tasks} courses={courses} />
      {applicant && <div className="pt-5" style={{ borderTop: "1px solid var(--tint)" }}><div className="f-label text-[11px] mb-3" style={{ color: "var(--mut)" }}>Latest application answers</div>{applicant.answers.map((ans, i) => <div key={i} className="mb-2 text-[13px]">{ans}</div>)}</div>}
      </div>
    </div>
  );
}
export function StudentsTab({ onOpenApplicant, onJoin, startSelected = null, students, setStudents, onRemove, applicants, courses, cohorts, tasks }) {
  const [selected, setSelected] = useState(startSelected);
  const [scope, setScope] = useState(ALL); const { view, cohortId: cohortFilter, courseId: courseFilter } = scope;
  const [selecting, setSelecting] = useState(false);
  const [ticked, setTicked] = useState(() => new Set()); const [moving, setMoving] = useState(false); const [movedNote, setMovedNote] = useState("");
  const toggleTick = (id) => setTicked((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const titleOf = (id) => courses.find((c) => c.id === id)?.title || "";
  const pctOf = (e) => { const n = courses.find((c) => c.id === e.courseId)?.modules.length || 0; return n ? Math.min(100, Math.round(((e.completedModuleIds || []).length / n) * 100)) : 0; };
  const studentColumns = [
    { key: "id", label: "Student ID", get: (s) => s.studentId }, { key: "name", label: "Name", get: (s) => String(s.name || "").trim() }, { key: "email", label: "Email", get: (s) => s.email },
    { key: "phone", label: "Phone", get: (s) => showPhone(studentPhone(s, applicants, courses)) }, { key: "cohort", label: "Cohort", get: (s) => cohortNames(cohorts, s) },
    { key: "courses", label: "Courses", get: (s) => s.enrollments.map((e) => titleOf(e.courseId)).filter(Boolean).join("; ") },
    { key: "progress", label: "Progress", get: (s) => s.enrollments.length === 1 ? `${pctOf(s.enrollments[0])}%` : s.enrollments.map((e) => `${titleOf(e.courseId)}: ${pctOf(e)}%`).join("; ") },
    { key: "score", label: "Average task score", get: (s) => { const v = tasks.map((t) => t.submissions?.[s.id]).filter((x) => x && x.score != null).map((x) => Number(x.score)); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : ""; } },
    { key: "graduated", label: "Graduated", get: (s) => isGraduated(s) ? "Yes" : "No" }, { key: "used", label: "Used access code", get: (s) => !s.enrollments.length ? "" : s.enrollments.length === 1 ? (codeNotUsed(s.enrollments[0]) ? "No" : "Yes") : s.enrollments.map((e) => `${titleOf(e.courseId)}: ${codeNotUsed(e) ? "No" : "Yes"}`).join("; ") }, { key: "status", label: "Account", get: (s) => s.accountStatus },
  ];
  const studentPresets = [{ label: "Name and email", keys: ["name", "email"] }, { label: "Name and phone", keys: ["name", "phone"] }, { label: "Name and score", keys: ["name", "score"] }, { label: "Name and progress", keys: ["name", "progress"] }, { label: "Everything", keys: studentColumns.map((c) => c.key) }];
  // Graduated means at least one of their enrollments has cleared the
  // same courseEligibility check the Gradebook and Certificates tab use
  // (100% course progress, a passing capstone, and not held back) -- one
  // shared definition of "graduated" everywhere it shows up.
  function isGraduated(s, co = "all", cr = "all") { return s.enrollments.some((e) => { if ((cr !== "all" && e.courseId !== cr) || (co !== "all" && enrolCohort(s, e) !== co)) return false; const c = courses.find((x) => x.id === e.courseId); return c && courseEligibility(tasks, c, e, s.id).eligible; }); }
  // Only people who have used their access code are listed as students. Everyone else waits under "Code not used".
  const peopleIn = ({ view: v, cohortId: co, courseId: cr }) => students.filter((s) => v === "unused" ? waitingIn(s, co, cr) : v === "graduated" ? isGraduated(s, co, cr) : learningIn(s, co, cr) || (!s.enrollments.length && cr === "all" && (co === "all" || s.cohortId === co)));
  const coursesIn = (co) => co === "all" ? courses : courses.filter((c) => (cohorts.find((x) => x.id === co)?.courseIds || []).includes(c.id) || students.some((s) => inCohort(s, co, c.id)));
  const [find, setFind] = useState(""); const searching = !!find.trim();
  // Searching looks through every student, whatever cohort or filter is chosen.
  const scopedStudents = searching ? students.filter((s) => finds(find, [s.name, s.email, s.studentId], studentPhone(s, applicants, courses))) : peopleIn(scope);
  const tickedHere = scopedStudents.filter((s) => ticked.has(s.id)); const waitingHere = view === "students" ? peopleIn({ ...scope, view: "unused" }).length : 0;
  const place = [cohorts.find((c) => c.id === cohortFilter)?.name, titleOf(courseFilter)].filter(Boolean).join(", ");
  const selectedStudent = students.find((s) => s.id === selected);
  const selectedApplicant = selectedStudent ? applicants.filter((a) => a.email === selectedStudent.email).slice(-1)[0] : null;
  // A clean page swap -- not an inline panel the roster table stays
  // sitting under -- same pattern CourseManager/ModuleEditor already use.
  // Courses they applied for that never reached this account (the newest application for each).
  const applied = selectedStudent ? Object.values(Object.fromEntries(applicants.filter((a) => a.status !== "declined" && (a.studentRef === selectedStudent.id || String(a.email || "").trim().toLowerCase() === String(selectedStudent.email || "").trim().toLowerCase()) && !selectedStudent.enrollments.some((e) => e.courseId === a.courseId)).sort((x, y) => String(x.createdAt || "").localeCompare(String(y.createdAt || ""))).map((a) => [a.courseId, a]))) : [];
  if (selectedStudent) return <StudentDetail applied={applied} onOpenApplicant={onOpenApplicant} phone={studentPhone(selectedStudent, applicants, courses)} student={selectedStudent} applicant={selectedApplicant} setStudents={setStudents} courses={courses} cohorts={cohorts} tasks={tasks} onClose={() => setSelected(null)} onDelete={() => { onRemove(selectedStudent.id); setSelected(null); }} />;
  return (
    <>
      <SectionHeader eyebrow="Roster" title="Students" action={<div className="flex items-center gap-2 flex-wrap"><button onClick={() => { setSelecting((v) => !v); setTicked(new Set()); }} className="btn-soft rounded-full px-5 py-2.5 text-[14px]" style={{ fontWeight: 600 }}>{selecting ? "Done" : "Select"}</button><DownloadButton title="Download students" file="students" columns={studentColumns} presets={studentPresets} scopes={[...(tickedHere.length ? [{ label: "People I selected", rows: tickedHere }] : []), { label: searching ? "Search results" : "Shown now", rows: scopedStudents }, { label: "All students, code used or not", rows: students }]} /></div>} />
      <SearchBox className="mb-4" value={find} onChange={setFind} placeholder="Search a name or email" />
      {searching ? <Found q={find} n={scopedStudents.length} what={["student", "students"]} where=" in all cohorts" /> : <>
        <StudentFilter value={scope} onChange={(v) => { setScope(v); setTicked(new Set()); }} cohorts={cohorts} coursesIn={coursesIn} count={(v) => peopleIn(v).length} />
        <p role="status" className="text-[15px] mb-4" style={{ color: "var(--mut)" }}>{scopedStudents.length} {view === "unused" ? `${scopedStudents.length === 1 ? "person hasn't" : "people haven't"} used their access code` : `${view === "graduated" ? "graduated " : ""}${scopedStudents.length === 1 ? "student" : "students"}`}{place ? ` in ${place}` : ""}.{waitingHere > 0 ? ` ${waitingHere} more ${waitingHere === 1 ? "hasn't" : "haven't"} used their access code, so ${waitingHere === 1 ? "they are" : "they are all"} under "Code not used".` : ""}</p></>}
      {onJoin && <JoinRecords students={students} courses={courses} cohorts={cohorts} onJoin={onJoin} />}
      {movedNote && <div role="status" className="rounded-xl px-5 py-3 mb-4 text-[14px]" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>{movedNote}</div>}
      {moving && <MoveDialog students={tickedHere} from={cohortFilter} courses={courses} cohorts={cohorts} setStudents={setStudents} onClose={() => setMoving(false)} onDone={(n, name) => { setMovedNote(`Moved ${n} ${n === 1 ? "person" : "people"} to ${name}.`); setTicked(new Set()); setSelecting(false); }} />}
      {selecting && scopedStudents.length > 0 && <div className="modal-in rounded-xl px-4 py-3 mb-4 flex items-center gap-3 flex-wrap text-[13.5px]" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
        <span style={{ fontWeight: 600 }}>{tickedHere.length ? `${tickedHere.length} selected` : "Choose students below"}</span>
        <button onClick={() => setTicked(new Set(scopedStudents.map((s) => s.id)))} className="btn-soft rounded-lg px-4 text-[13px]" style={{ minHeight: 40 }}>Select everyone here</button>
        {tickedHere.length > 0 && <button onClick={() => setMoving(true)} className="btn-primary rounded-lg px-4 text-[14px]" style={{ minHeight: 44 }}>Move to a cohort</button>}
        <EmailMany people={tickedHere} />
        {ticked.size > 0 && <button onClick={() => setTicked(new Set())} className="px-2 text-[13px]" style={{ color: "var(--mut)", minHeight: 40 }}>Clear</button>}
      </div>}
      <div className="card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="md:min-w-[860px]">
            <div className="rst-head grid grid-cols-6 gap-x-5 pr-6 py-3 f-label text-[11px]" style={{ background: "var(--tint)", color: "var(--mut)", paddingLeft: selecting ? 60 : 24 }}><div>Student ID</div><div>Name</div><div>Cohort</div><div>Status</div><div>Courses</div><div>Progress</div></div>
            {scopedStudents.map((s) => { const graduated = isGraduated(s); return <div key={s.id} className="flex items-center" style={{ borderTop: "1px solid var(--tint)" }}>{selecting && <input type="checkbox" aria-label={`Tick ${s.name}`} checked={ticked.has(s.id)} onChange={() => toggleTick(s.id)} style={{ width: 20, height: 20, flexShrink: 0, marginLeft: 20 }} />}<button onClick={() => setSelected(s.id)} className="rst-row w-full grid grid-cols-6 gap-x-5 pr-6 py-4 items-center text-[14px] text-left" style={{ paddingLeft: selecting ? 20 : 24, minWidth: 0 }}><div className="f-code text-[11px]" style={{ color: "var(--mut)" }}>{s.studentId}</div><div className="min-w-0"><div style={{ fontWeight: 600 }}>{s.name}</div><div className="text-[13px]" style={{ color: "var(--mut)", overflowWrap: "anywhere" }}>{s.email}</div></div><div style={{ color: "var(--ink2)" }}>{cohortNames(cohorts, s) || "—"}</div><span className={`rst-st ${s.accountStatus === "active" ? "ok" : ""} f-code text-[10px] px-2.5 py-1 rounded-full self-start tint-badge`}>{sent(s.accountStatus)}</span><div style={{ color: "var(--ink2)" }}>{s.enrollments.map((e) => <div key={e.id} className="mb-1">{titleOf(e.courseId)}{codeNotUsed(e) && <div className="mt-1"><CodeTag /></div>}</div>)}</div>{graduated ? <span className="f-code text-[10px] px-2.5 py-1 rounded-full self-start" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Graduated</span> : <span className="f-code text-[10px] px-2.5 py-1 rounded-full self-start" style={{ background: "var(--tint)", color: "var(--ink2)", fontWeight: 600 }}>Still in training</span>}</button></div>; })}
            {scopedStudents.length === 0 && !searching && <div className="px-6 py-8 text-[13px]" style={{ color: "var(--mut2)" }}>No students match this filter yet.</div>}
          </div>
        </div>
      </div>
    </>
  );
}

export function TaskForm({ students, courses, cohorts, initial, onSave, onClose }) {
  const [find, setFind] = useState("");
  const [title, setTitle] = useState(initial?.title || ""); const [description, setDescription] = useState(initial?.description || ""); const [tools, setTools] = useState(initial?.tools || ""); const [dueInDays, setDueInDays] = useState(initial?.dueInDays || 7); const [proofType, setProofType] = useState(initial?.proofType || "link");
  const [courseId, setCourseId] = useState(initial?.courseId || courses[0]?.id); const [assigned, setAssigned] = useState(initial?.assigned || []);
  // cohortId "all" keeps the original behavior exactly -- pick people by
  // hand for this course. Any real cohort switches to auto-assign: every
  // enrolled student in that course+cohort, no picking names one by one.
  const [cohortId, setCohortId] = useState(initial?.cohortId || "all");
  const [deadlineAt, setDeadlineAt] = useState(initial?.deadlineAt || "");
  // Empty means "old style" -- one proof field (proofType below), same as
  // every task before this. Adding a row switches to requiring each of
  // these specific links instead.
  const [requiredLinks, setRequiredLinks] = useState(initial?.requiredLinks || []);
  const [isCapstone, setIsCapstone] = useState(initial?.isCapstone || false);
  // What SHE gives them to complete the task (a template, a brief, a
  // sample) -- separate from requiredLinks/proofType above, which is what
  // THEY submit back. Any number of files, each optional.
  const [files, setFiles] = useState(initial?.files || []);
  function toggle(id) { setAssigned((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]); }
  function addFileRow() { setFiles((prev) => [...prev, { id: "f" + Date.now(), file: null }]); }
  function updateFileRow(i, patch) { setFiles((prev) => prev.map((f, idx) => idx === i ? { ...f, ...patch } : f)); }
  function removeFileRow(i) { setFiles((prev) => prev.filter((_, idx) => idx !== i)); }
  const eligible = students.filter((s) => s.enrollments.some((e) => e.courseId === courseId));
  const cohortEligible = cohortId === "all" ? eligible : eligible.filter((s) => inCohort(s, cohortId, courseId));
  // A cohort-assigned task re-syncs to whoever's currently in that cohort
  // every time it's saved, including a save that only touched something
  // unrelated like the deadline -- so anyone who already submitted is kept
  // regardless of today's cohort membership, instead of a routine edit
  // silently unassigning (and hiding) a task someone already has work in.
  const alreadySubmitted = Object.keys(initial?.submissions || {});
  const effectiveAssigned = cohortId === "all" ? assigned : [...new Set([...cohortEligible.map((s) => s.id), ...alreadySubmitted])];
  function addLinkRow() {
    const used = new Set(requiredLinks.map((r) => r.type));
    const next = LINK_TYPES.find((t) => !used.has(t.key)) || LINK_TYPES[0];
    setRequiredLinks((prev) => [...prev, { type: next.key, label: next.label }]);
  }
  function updateLinkRow(i, patch) { setRequiredLinks((prev) => prev.map((r, idx) => idx === i ? { ...r, ...patch } : r)); }
  function removeLinkRow(i) { setRequiredLinks((prev) => prev.filter((_, idx) => idx !== i)); }
  return (
    <div className="card rounded-xl p-6 mb-6 flex flex-col gap-3">
      <Field label="Task title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Full description / instructions</div><RichTextEditor value={description} onChange={setDescription} minRows={4} /></div>
      <Field label="Tools needed (optional)" value={tools} onChange={(e) => setTools(e.target.value)} placeholder="e.g. Calendly, a laptop" />

      <div>
        <div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Files for students (optional)</div>
        <div className="text-[12px] mb-2" style={{ color: "var(--mut2)" }}>Anything they need to do this task — a template, a brief, a sample. They can view and download it; separate from what they submit back to you below.</div>
        {files.length > 0 && (
          <div className="flex flex-col gap-2 mb-2">
            {files.map((f, i) => (
              <div key={f.id} className="flex items-center gap-2 rounded-lg p-2.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
                <div className="flex-1"><FileField value={f.file} onChange={(file) => updateFileRow(i, { file })} /></div>
                <button onClick={() => removeFileRow(i)}><X size={15} color="var(--mut2)" /></button>
              </div>
            ))}
          </div>
        )}
        <button onClick={addFileRow} className="text-[13px] accent-text flex items-center gap-1.5" style={{ fontWeight: 600 }}><Plus size={14} /> Add a file</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SelectF label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={courses.map((c) => ({ value: c.id, label: c.title }))} />
        <SelectF label="Cohort" value={cohortId} onChange={(e) => setCohortId(e.target.value)} options={[{ value: "all", label: "Pick students myself" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Due in (days) — shown until a real deadline is set below" type="number" value={dueInDays} onChange={(e) => setDueInDays(e.target.value)} />
        <Field label="Hard deadline (optional — locks submission after this moment)" type="datetime-local" value={deadlineAt} onChange={(e) => setDeadlineAt(e.target.value)} />
      </div>

      {cohortId === "all" ? (
        <div><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Assign to</div>{eligible.length > 8 && <SearchBox className="mb-3" value={find} onChange={setFind} />}<div className="flex flex-wrap gap-2">{eligible.filter((s) => finds(find, [s.name, s.email])).map((s) => <button key={s.id} onClick={() => toggle(s.id)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: assigned.includes(s.id) ? "var(--fill)" : "var(--tint)", color: assigned.includes(s.id) ? "#FAF6EC" : "var(--mut)" }}>{s.name}</button>)}</div></div>
      ) : (
        <div className="rounded-xl p-4" style={{ background: "var(--tint)" }}>
          <div className="text-[13.5px] mb-2" style={{ color: "var(--accent)", fontWeight: 600 }}>This assigns to all {cohortEligible.length} student{cohortEligible.length === 1 ? "" : "s"} in {cohorts.find((c) => c.id === cohortId)?.name} taking {courses.find((c) => c.id === courseId)?.title}.</div>
          <div className="flex flex-wrap gap-1.5">{cohortEligible.map((s) => <span key={s.id} className="f-code text-[11px] px-2.5 py-1 rounded-full" style={{ background: "var(--panel)", color: "var(--mut)" }}>{s.name}</span>)}</div>
        </div>
      )}

      <div>
        <div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>What they need to submit</div>
        {requiredLinks.length === 0 ? (
          <SelectF label="Required proof type" value={proofType} onChange={(e) => setProofType(e.target.value)} options={[{ value: "link", label: "Link" }, { value: "image", label: "Image / screenshot" }, { value: "document", label: "Document" }, { value: "text", label: "Written text" }]} />
        ) : (
          <div className="flex flex-col gap-2 mb-2">
            {requiredLinks.map((r, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg p-2.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
                <select className="input-field rounded-lg px-2.5 py-2 text-[13px]" style={{ maxWidth: 150 }} value={r.type} onChange={(e) => { const t = LINK_TYPES.find((x) => x.key === e.target.value); updateLinkRow(i, { type: e.target.value, label: t.label }); }}>
                  {LINK_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
                <input className="input-field rounded-lg px-3 py-2 text-[13px] flex-1" placeholder="Label shown to student (optional)" value={r.label} onChange={(e) => updateLinkRow(i, { label: e.target.value })} />
                <button onClick={() => removeLinkRow(i)}><X size={15} color="var(--mut2)" /></button>
              </div>
            ))}
          </div>
        )}
        <button onClick={addLinkRow} className="text-[13px] accent-text flex items-center gap-1.5" style={{ fontWeight: 600 }}><Plus size={14} /> Require a specific link (Google Doc, Canva, Trello…)</button>
        {requiredLinks.length > 0 && <div className="text-[12px] mt-1.5" style={{ color: "var(--mut2)" }}>Each link is checked as the student types it — it has to actually look like the right kind of link before they can submit.</div>}
      </div>

      <label className="flex items-center gap-2.5 text-[13.5px] rounded-lg p-3" style={{ background: "var(--panel)", border: "1px solid var(--line)", cursor: "pointer" }}>
        <input type="checkbox" checked={isCapstone} onChange={(e) => setIsCapstone(e.target.checked)} />
        <span>This is the <strong>capstone</strong> for {courses.find((c) => c.id === courseId)?.title || "this course"} — counts toward certificate eligibility in the Gradebook. Only one task per course can be the capstone.</span>
      </label>

      <div className="flex gap-3 mt-1"><button onClick={() => { if (title) onSave({ title, description, tools, courseId, cohortId, dueInDays: Number(dueInDays), deadlineAt: deadlineAt || null, proofType, requiredLinks, isCapstone, files: files.filter((f) => f.file), assigned: effectiveAssigned }); }} className="btn-primary rounded-lg px-5 py-2.5 text-[14px]">Save task</button><button onClick={onClose} className="text-[14px]" style={{ color: "var(--mut2)" }}>Cancel</button></div>
    </div>
  );
}
export function SubmissionDetail({ sid, student, sub, task, onGrade, onGradeLinks, onClose }) {
  const [score, setScore] = useState(sub?.score || 100);
  const [noteFeedback, setNoteFeedback] = useState(sub?.comment || "");
  const links = sub?.links || {};
  const hasLinks = task?.requiredLinks?.length > 0;
  const maxShare = hasLinks ? linkShare(task.requiredLinks.length) : 0;
  // Every link is always a working draft, graded before or not -- seeded
  // from whatever's already saved so re-opening this screen always starts
  // from the truth, never from a blank slate. Nothing is ever locked: she
  // asked specifically to be able to go back and rescore work she'd
  // already approved, not just add a note to it.
  const [drafts, setDrafts] = useState(() => {
    const d = {};
    task?.requiredLinks?.forEach((_, i) => {
      const g = sub?.linkGrades?.[i];
      d[i] = g ? { decision: g.decision, score: g.score ?? linkShare(task.requiredLinks.length), feedback: g.feedback || "" } : { decision: null, score: linkShare(task.requiredLinks.length), feedback: "" };
    });
    return d;
  });
  function setDraft(i, patch) { setDrafts((p) => ({ ...p, [i]: { ...p[i], ...patch } })); }
  const allDecided = hasLinks && Object.values(drafts).every((d) => d.decision != null);
  // Separate from each link's own feedback -- a closing note on the whole
  // submission rather than any one piece of it ("Great work overall, keep
  // this pace up for the next one").
  const [comment, setComment] = useState(sub?.comment || "");
  function saveLinks(notify) {
    const linkGrades = {};
    Object.entries(drafts).forEach(([i, d]) => { linkGrades[i] = { decision: d.decision, score: d.decision === "approved" ? Math.min(maxShare, Math.max(0, Number(d.score) || 0)) : null, feedback: d.feedback || "" }; });
    onGradeLinks(sid, linkGrades, comment, notify);
  }
  return <div className="card modal-in rounded-2xl p-6 mb-4">
    <div className="flex items-center justify-between mb-3"><div className="text-[15px]" style={{ fontWeight: 600 }}>{student?.name}'s submission</div><button onClick={onClose}><X size={16} color="var(--mut2)" /></button></div>
    {hasLinks ? (
      <div className="flex flex-col gap-3 mb-2">
        {task.requiredLinks.map((r, i) => {
          const url = links[i];
          const everNotified = sub.linkGrades?.[i]?.decision != null && sub.notifiedRound === sub.round;
          const draft = drafts[i];
          return (
            <div key={i} className="rounded-xl p-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-[13.5px]" style={{ fontWeight: 600 }}>{r.label || r.type}</div>
                  {url ? <a href={url} target="_blank" rel="noreferrer" className="text-[12.5px] accent-text break-all">{url} ↗</a> : <span className="text-[12.5px]" style={{ color: "var(--mut2)" }}>Not submitted</span>}
                </div>
                {everNotified && <span className="f-code text-[10px] px-2.5 py-1 rounded-full shrink-0" style={{ background: "var(--tint)", color: "var(--mut)" }}>{draft.decision === "approved" ? "✓ already notified" : "waiting on student"}</span>}
              </div>
              <div className="mt-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={() => setDraft(i, { decision: "approved" })} className="f-label text-[11px] px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: draft.decision === "approved" ? "var(--good-fill)" : "var(--card)", color: draft.decision === "approved" ? "#fff" : "var(--ink2)", border: "1px solid var(--line)" }}><Check size={12} /> Approve</button>
                  <button onClick={() => setDraft(i, { decision: "resubmit" })} className="f-label text-[11px] px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: draft.decision === "resubmit" ? "var(--warn)" : "var(--card)", color: draft.decision === "resubmit" ? "#fff" : "var(--ink2)", border: "1px solid var(--line)" }}><RotateCcw size={12} /> Resubmit</button>
                  {draft.decision === "approved" && <div className="flex items-center gap-1.5 ml-auto"><input type="number" min={0} max={maxShare} className="input-field rounded-lg px-2.5 py-1.5 text-[13px]" style={{ width: 70 }} value={draft.score} onChange={(e) => setDraft(i, { score: Math.min(maxShare, Math.max(0, Number(e.target.value) || 0)) })} /><span className="text-[12px]" style={{ color: "var(--mut)" }}>/ {maxShare}% max</span></div>}
                </div>
                {draft.decision && <textarea className="input-field rounded-lg px-3 py-2 text-[13px] w-full mt-2" rows={draft.decision === "resubmit" ? 3 : 2} placeholder={draft.decision === "resubmit" ? "Why is this going back to them?" : "Feedback on this one (optional)"} value={draft.feedback} onChange={(e) => setDraft(i, { feedback: e.target.value })} />}
              </div>
            </div>
          );
        })}
        <label className="block mt-1"><div className="f-label text-[11px] mb-1.5" style={{ color: "var(--mut)" }}>Overall comment (optional — shown to {student?.name?.split(" ")[0]} with their result)</div><textarea className="input-field rounded-lg px-3 py-2 text-[13px] w-full" rows={2} placeholder="e.g. Great work overall — keep this pace up for the next one." value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        <div className="flex items-center gap-3 mt-1">
          <button disabled={!allDecided} onClick={() => saveLinks(false)} className="btn-soft rounded-lg px-5 py-2.5 text-[13px] disabled:opacity-40">Save</button>
          <button disabled={!allDecided} onClick={() => saveLinks(true)} className="btn-primary rounded-lg px-5 py-2.5 text-[13px] disabled:opacity-40">Save &amp; notify {student?.name?.split(" ")[0]}</button>
        </div>
        <div className="text-[12px]" style={{ color: "var(--mut2)" }}>{!allDecided ? "Decide on every link before saving." : "Save keeps this between you and the gradebook — nothing goes to them until you notify."}</div>
      </div>
    ) : (
      <>
        {(sub.history || []).map((h, i) => <div key={i} className="rounded-lg px-3 py-2.5 mb-2 text-[13px]" style={{ background: "var(--tint)", color: "var(--mut)", overflowWrap: "anywhere" }}><div className="f-label text-[10px] mb-1">Earlier answer</div>{h.note}{h.feedback && <div className="mt-1.5" style={{ color: "var(--warn)" }}>You said: {h.feedback}</div>}</div>)}
        <div className="text-[14px] mb-4 whitespace-pre-wrap" style={{ overflowWrap: "anywhere", color: "var(--ink2)" }}>{sub.note}</div>
        <label className="block mb-3"><div className="f-label text-[11px] mb-1.5" style={{ color: "var(--mut)" }}>Note to {student?.name?.split(" ")[0]} (optional when approving; say what to fix when sending back)</div><textarea className="input-field rounded-lg px-3 py-2 text-[13px] w-full" rows={2} value={noteFeedback} onChange={(e) => setNoteFeedback(e.target.value)} /></label>
        <div className="flex items-end gap-3 flex-wrap"><Field label="Score (%)" type="number" value={score} onChange={(e) => setScore(e.target.value)} /><button onClick={() => onGrade(sid, "approved", Number(score), noteFeedback)} className="btn-primary rounded-lg px-5 py-2.5 text-[13px] shrink-0 mb-[2px]">Mark reviewed</button><button onClick={() => onGrade(sid, "waiting on student", null, noteFeedback)} className="rounded-lg px-5 py-2.5 text-[13px] shrink-0 mb-[2px]" style={{ color: "var(--warn)", border: "1px solid var(--line)", fontWeight: 600 }}>Send back</button></div>
      </>
    )}
  </div>;
}
// Scoring a capstone: every link on one page, then what happens to the certificate, then one button that saves
// and tells the student. "Finish later" keeps her marks without the student seeing anything.
function CapstoneGrader({ task, student, course, taskStore, setStudents, onDone }) {
  const sub = task.submissions[student.id]; const links = task.requiredLinks || []; const byLink = links.length > 0 && !!sub.links; const share = byLink ? linkShare(links.length) : 100; const first = String(student.name || "").trim().split(/\s+/)[0] || "them";
  const seat = student.enrollments.find((e) => e.courseId === task.courseId); const left = (course?.modules || []).filter((m) => !(seat?.completedModuleIds || []).includes(m.id)).length;
  const [marks, setMarks] = useState(() => sub.draft?.marks || Object.fromEntries(links.map((_, i) => { const g = sub.linkGrades?.[i]; return [i, { decision: g?.decision || null, score: g?.score ?? share, feedback: g?.feedback || "" }]; })));
  const [score, setScore] = useState(sub.draft?.score ?? sub.score ?? 100); const [comment, setComment] = useState(sub.draft?.comment ?? sub.comment ?? ""); const [cert, setCert] = useState(seat?.certificateHeld ? "hold" : ""); const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const mark = (i, x) => { setMarks((m) => ({ ...m, [i]: { ...m[i], ...x } })); setErr(""); };
  const list = links.map((_, i) => marks[i] || { decision: null, score: share, feedback: "" }); const clean = (i) => ({ ...(sub.linkGrades?.[i]?.late ? { late: true } : {}), decision: list[i].decision, score: list[i].decision === "approved" ? Math.min(share, Math.max(0, Number(list[i].score) || 0)) : null, feedback: list[i].feedback || "" });
  const grades = Object.fromEntries(links.map((_, i) => [i, clean(i)])); const open = list.filter((d) => d.decision == null).length; const back = list.some((d) => d.decision === "resubmit");
  const total = byLink ? sumLinkScores(task, { ...sub, linkGrades: grades }) : Math.max(0, Math.min(100, Number(score) || 0)); const pass = (!byLink || (!open && !back)) && total >= PASS;
  async function write(make, note) { setBusy(note); setErr(""); try { const t = await taskStore.change(task.id, (now) => { const was = now.submissions?.[student.id]; return was ? { ...now, submissions: { ...now.submissions, [student.id]: make(was) } } : now; }); if (!t) throw new Error("gone"); return true; } catch (e) { console.error("capstone score", e); setBusy(""); setErr("That didn't save. Check your internet and press it again."); return false; } }
  const later = async () => { if (await write((was) => ({ ...was, draft: { marks, score, comment } }), "Keeping your marks…")) onDone(); };
  async function finish(approved) {
    if (pass && approved && !cert) { setErr("Choose what should happen to the certificate."); return; }
    const ok = await write((was) => { const { draft, ...x } = was; const round = (was.round || 0) + 1; return { ...x, ...(byLink ? { linkGrades: grades } : {}), status: approved ? "approved" : "waiting on student", score: approved || byLink ? total : null, comment, round, notifiedRound: round, lastActivityAt: Date.now() }; }, "Saving…");
    if (!ok) return;
    if (approved && cert) setStudents((prev) => prev.map((s) => s.id !== student.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id !== seat?.id ? e : { ...e, certificateHeld: cert === "hold" }) }));
    sendTaskDecisionEmail({ email: student.email, name: student.name, taskTitle: `Capstone: ${task.title}`, courseName: course?.title, approved, loginUrl: window.location.origin });
    onDone();
  }
  const tab = (on, bg) => ({ minHeight: 44, background: on ? bg : "var(--tint)", color: on ? "#fff" : "var(--ink)", fontWeight: 500 });
  return (
    <div className="cap">
      {(sub.history || []).map((h, i) => <div key={i} className="cap-note mb-3"><div className="hint">Earlier answer</div><div className="whitespace-pre-wrap">{h.note}</div>{h.feedback && <div className="mt-2" style={{ color: "var(--warn)" }}>You said: {h.feedback}</div>}</div>)}
      {byLink && open > 1 && <button className="cap-b q" onClick={() => { setMarks((m) => Object.fromEntries(links.map((_, i) => [i, m[i]?.decision ? m[i] : { score: share, feedback: "", ...m[i], decision: "approved" }]))); setErr(""); }}>Approve {open === links.length ? "every link" : `the other ${open} links`}</button>}
      {byLink ? partsOf(task).filter((p) => p.links.length).map((p) => <section className="sec" key={p.id || "first"}><h2>{p.title}</h2>
        {p.links.map((l) => { const i = l.i, d = list[i], url = sub.links?.[i]; return <div key={i} className="grid gap-2 pb-4"><div><b style={{ fontWeight: 500 }}>{l.label || l.type}</b><br />{url ? <a href={/^https?:/i.test(url) ? url : `https://${url}`} target="_blank" rel="noreferrer" className="accent-text text-[15px]" style={{ overflowWrap: "anywhere", textDecoration: "underline", textUnderlineOffset: 4 }}>{url}</a> : <span className="hint">{sub.linkGrades?.[i]?.late ? "Added after they passed" : "Not handed in"}</span>}</div>
          <div className="flex items-center gap-2 flex-wrap"><button aria-pressed={d.decision === "approved"} onClick={() => mark(i, { decision: "approved" })} className="rounded-full px-4 text-[15px]" style={tab(d.decision === "approved", "var(--good-fill)")}>Approve</button><button aria-pressed={d.decision === "resubmit"} onClick={() => mark(i, { decision: "resubmit" })} className="rounded-full px-4 text-[15px]" style={tab(d.decision === "resubmit", "var(--bad-fill)")}>Send back</button>
            {d.decision === "approved" && <label className="flex items-center gap-2 text-[15px]"><input type="number" aria-label={`Score for ${l.label}`} min={0} max={share} step="0.1" className="input-field rounded-xl px-3" style={{ width: 92 }} value={d.score} onChange={(e) => mark(i, { score: e.target.value })} /> out of {share}</label>}</div>
          {d.decision && <textarea aria-label={`Note about ${l.label}`} className="input-field rounded-xl px-3.5 py-2.5" rows={2} placeholder={d.decision === "resubmit" ? `What should ${first} fix?` : "A note about this one (optional)"} value={d.feedback} onChange={(e) => mark(i, { feedback: e.target.value })} />}</div>; })}</section>)
        : <section className="sec"><h2>Their answer</h2><div className="whitespace-pre-wrap text-[16px]" style={{ overflowWrap: "anywhere" }}>{sub.note || "No written answer."}</div><label className="grid gap-1.5" style={{ maxWidth: 160 }}><span className="lab">Score (%)</span><input type="number" min={0} max={100} className="input-field rounded-xl px-3.5" value={score} onChange={(e) => { setScore(e.target.value); setErr(""); }} /></label></section>}
      <section className="sec"><label className="grid gap-1.5"><span className="lab">Your comment to {first} (optional)</span><textarea className="input-field rounded-xl px-3.5 py-2.5" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} /></label></section>
      <section className="sec">
        {byLink && open > 0 ? <p>Approve or send back {open === 1 ? "the last link" : `${open} more links`} to finish.</p>
          : byLink && back ? <p>{first} will be asked to fix what you sent back. The rest stays approved.</p>
          : <><p className="text-[26px]" style={{ fontWeight: 500, lineHeight: 1.2 }}>{total}%, {pass ? <span style={{ color: "var(--good)" }}>passed</span> : <span style={{ color: "var(--bad)" }}>not passed yet</span>}</p>
            {!pass && <p>They need {PASS}%. {byLink ? "Raise a score, or send back a link you want them to improve." : "Send it back so they can try again."}</p>}
            {pass && <fieldset className="grid gap-1" style={{ border: 0, padding: 0, margin: 0 }}><legend className="lab mb-1">What should happen to the certificate?</legend>{[["give", left ? `Give it to ${first}. It opens when they finish ${left === 1 ? "their last module" : `their last ${left} modules`}.` : `Give it to ${first} now`], ["hold", "Hold it back for now. You can release it later under Certificates."]].map(([k, t]) => <label key={k} className="cap-ck"><input type="radio" name="cap-cert" checked={cert === k} onChange={() => { setCert(k); setErr(""); }} /> {t}</label>)}</fieldset>}</>}
        {err && <p role="alert" style={{ color: "var(--bad)", fontWeight: 500 }}>{err}</p>}
        <div className="flex items-center gap-4 flex-wrap">
          {pass ? <button className="cap-b" disabled={!!busy} onClick={() => finish(true)}>{busy || `Save and tell ${first}`}</button> : <button className="cap-b" disabled={!!busy || (byLink && (open > 0 || !back))} onClick={() => finish(false)}>{busy || `Send it back to ${first}`}</button>}
          <button className="cap-l" disabled={!!busy} onClick={later}>Finish later</button></div>
      </section>
    </div>);
}
// Only one task per course can be the capstone -- picking a new one for a
// course un-ticks whichever task held that spot before, same way a radio
// button works, instead of letting eligibility silently depend on whichever
// capstone task happens to come first in the list.
// A one-line "closes <date>" (or "due in N days" for a task with no fixed
// deadline) for the task-assigned email -- deliberately not the task's full
// instructions, which stay in the app for them to open, not in their inbox.
function formatTaskDeadline(data) {
  if (data.deadlineAt) {
    const d = new Date(data.deadlineAt);
    if (!isNaN(d)) return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }
  if (data.dueInDays) return `in ${data.dueInDays} day${Number(data.dueInDays) === 1 ? "" : "s"}`;
  return null;
}
function applyCapstoneExclusivity(prev, taskId, courseId, isCapstone) {
  if (!isCapstone) return prev;
  // The replaced one is remembered as a former capstone (not just un-ticked)
  // so students who passed it don't silently lose that pass -- see
  // capstoneStatus in data.js.
  return prev.map((t) => (t.id !== taskId && t.courseId === courseId && t.isCapstone) ? { ...t, isCapstone: false, formerCapstone: true } : t);
}
const SUBMISSION_FILTERS = [
  { key: "all", label: "All" },
  { key: "needs review", label: "Needs review" },
  { key: "waiting on student", label: "Waiting on student" },
  { key: "approved", label: "Approved" },
  { key: "not submitted", label: "Not submitted" },
];
export function TaskDetail({ setStudents, taskStore, task, setTasks, students, courses, cohorts, onClose, onDelete }) {
  const [editing, setEditing] = useState(false); const [viewingSub, setViewingSub] = useState(null);
  const [filter, setFilter] = useState("all"); const [removing, setRemoving] = useState(false);
  // For a written (no-links) task: approve with a score, or send it back
  // with a note. The round goes up each time so the student's bell treats
  // every decision as new, and notifiedRound matches because this button
  // always notifies.
  function grade(sid, status, score, feedback) {
    setTasks((prev) => prev.map((t) => { if (t.id !== task.id) return t; const prevSub = t.submissions[sid]; const round = (prevSub.round || 0) + 1; return { ...t, submissions: { ...t.submissions, [sid]: { ...prevSub, status, score, comment: feedback ?? prevSub.comment, round, notifiedRound: round, lastActivityAt: Date.now() } } }; }));
    setViewingSub(null);
    const s = students.find((x) => x.id === sid);
    const course = courses.find((c) => c.id === task.courseId);
    if (s) sendTaskDecisionEmail({ email: s.email, name: s.name, taskTitle: task.title, courseName: course?.title, approved: status === "approved" });
  }
  // Every link stays editable forever, approved or not -- decision, score
  // and feedback can all be revised at any time, any number of times.
  // Status and score always fall out of whatever's currently saved (that's
  // the one place deriveSubmissionStatus/sumLinkScores are trusted to
  // agree with what the admin just clicked), so her own view of where
  // things stand is always accurate even on a plain save. The round still
  // bumps on every save, same as before, so ids stay fresh -- but the
  // student-facing notification is gated separately, on notifiedRound:
  // only "Save & notify" moves it up to match the round that was just
  // saved. A plain "Save" updates everything the same way, it just leaves
  // notifiedRound where it was, so nothing fires until she's ready.
  function gradeLinks(sid, linkGrades, comment, notify) {
    const prevSub = task.submissions[sid];
    const nextSub = { ...prevSub, linkGrades, comment, round: (prevSub.round || 0) + 1, lastActivityAt: Date.now() };
    nextSub.status = deriveSubmissionStatus(task, nextSub);
    nextSub.score = sumLinkScores(task, nextSub);
    if (notify) nextSub.notifiedRound = nextSub.round;
    setTasks((prev) => prev.map((t) => t.id !== task.id ? t : { ...t, submissions: { ...t.submissions, [sid]: nextSub } }));
    setViewingSub(null);
    if (notify) {
      const s = students.find((x) => x.id === sid);
      const course = courses.find((c) => c.id === task.courseId);
      if (s) sendTaskDecisionEmail({ email: s.email, name: s.name, taskTitle: task.title, courseName: course?.title, approved: nextSub.status === "approved" });
    }
  }
  // Only a student newly added to `assigned` by this edit gets emailed --
  // re-saving the same roster (e.g. just changing the deadline) must never
  // re-notify everyone already on the task.
  function save(data) {
    const course = courses.find((c) => c.id === data.courseId);
    const newlyAssigned = (data.assigned || []).filter((sid) => !task.assigned.includes(sid));
    // Moving the deadline makes every previous reminder stale -- without
    // this, someone already reminded for the old date never gets reminded
    // again even once the new date re-enters the reminder window.
    const deadlineMoved = data.deadlineAt !== task.deadlineAt;
    setTasks((prev) => applyCapstoneExclusivity(prev, task.id, data.courseId, data.isCapstone).map((t) => t.id !== task.id ? t : { ...t, ...data, remindedIds: deadlineMoved ? [] : t.remindedIds, ...(t.isCapstone && !data.isCapstone ? { formerCapstone: true } : {}) }));
    setEditing(false);
    newlyAssigned.forEach((sid) => {
      const s = students.find((x) => x.id === sid);
      if (s) sendTaskAssignedEmail({ email: s.email, name: s.name, taskTitle: data.title, courseName: course?.title, deadlineText: formatTaskDeadline(data) });
    });
  }
  const itsCourse = courses.find((c) => c.id === task.courseId);
  if (editing && task.isCapstone && itsCourse) return <CapstoneEditor course={itsCourse} task={task} taskStore={taskStore} students={students} cohorts={cohorts} onBack={() => setEditing(false)} />;
  if (editing) return <TaskForm students={students} courses={courses} cohorts={cohorts} initial={task} onSave={save} onClose={() => setEditing(false)} />;
  const rows = [...new Set([...(task.assigned || []), ...students.filter((s) => onTask(task, s)).map((s) => s.id)])].map((sid) => {
    const s = students.find((x) => x.id === sid);
    const sub = task.submissions[sid];
    const status = !sub ? "not submitted" : task.isCapstone ? (sub.status === "in review" ? "needs review" : sub.status) : (task.requiredLinks?.length > 0 ? deriveSubmissionStatus(task, sub) : sub.status === "approved" ? "approved" : "needs review");
    return { sid, s, sub, status };
  });
  const visibleRows = filter === "all" ? rows : rows.filter((r) => r.status === filter);
  return (
    <div className="card rounded-2xl p-7 mb-6">
      <div className="flex items-center justify-between mb-2"><button onClick={onClose} className="flex items-center gap-1.5 text-[13px]" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to tasks</button><div className="flex gap-3"><button onClick={() => setEditing(true)} className="flex items-center gap-1.5 text-[13px] accent-text" style={{ fontWeight: 600 }}><Pencil size={13} /> Edit</button><button onClick={() => setRemoving(true)} className="flex items-center gap-1.5 text-[13px]" style={{ color: "var(--bad)" }}><Trash2 size={13} /> Delete</button></div></div>
      {removing && <div role="alertdialog" aria-label="Delete this task" className="rounded-xl px-4 py-3 my-3 flex items-center justify-between gap-3 flex-wrap text-[15px]" style={{ background: "var(--bad-bg)" }}><span>Delete this task for good?{Object.keys(task.submissions || {}).length > 0 ? ` The work and scores of ${Object.keys(task.submissions).length} ${Object.keys(task.submissions).length === 1 ? "student" : "students"} go with it.` : ""}</span><span className="flex gap-3"><button onClick={() => onDelete(task.id)} style={{ color: "var(--bad)", fontWeight: 600, minHeight: 44 }}>Yes, delete</button><button onClick={() => setRemoving(false)} style={{ minHeight: 44 }}>Keep it</button></span></div>}
      <div className="f-display text-[22px] mt-3 mb-1" style={{ fontWeight: 600 }}>{task.title}</div>
      <RichText html={task.description} className="rich-content text-[15px] mb-2" style={{ color: "var(--ink2)" }} />
      {task.tools && <div className="text-[14px] mb-2" style={{ color: "var(--mut)" }}><strong>Tools:</strong> {task.tools}</div>}
      {task.files?.length > 0 && <div className="mb-4"><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Files for students</div><TaskFileList files={task.files} /></div>}
      <div className="text-[14px] mb-1" style={{ color: "var(--mut)" }}><strong>Required proof:</strong> {task.requiredLinks?.length > 0 ? task.requiredLinks.map((r) => r.label || r.type).join(", ") : task.proofType}</div>
      {task.isCapstone && <div className="text-[12px] mb-1"><span className="f-code px-2 py-0.5 rounded-full tint-badge">Capstone</span></div>}
      {task.deadlineAt && <div className="text-[14px] mb-6" style={{ color: "var(--mut)" }}><strong>Closes:</strong> {new Date(task.deadlineAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</div>}
      <div className="f-label text-[12px] mb-3" style={{ color: "var(--mut)" }}>Submissions</div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">{SUBMISSION_FILTERS.map((f) => <button key={f.key} onClick={() => setFilter(f.key)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: filter === f.key ? "var(--fill)" : "var(--tint)", color: filter === f.key ? "#FAF6EC" : "var(--mut)" }}>{f.label}</button>)}</div>
      <div className="flex flex-col gap-3">{visibleRows.map(({ sid, s, sub, status }) => (
        <div key={sid}>
          <div className="rounded-xl p-4 flex items-center justify-between" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}><div><span className="text-[14px]" style={{ fontWeight: 600 }}>{s?.name}</span>{sub && <span className="f-code text-[10px] tint-badge px-2 py-1 rounded-full ml-2">{sent(status)}{sub.score != null ? ` · ${sub.score}%` : ""}</span>}{sub?.lastActivityAt && <span className="text-[11.5px] ml-2" style={{ color: "var(--mut2)" }}>{formatDateTime(sub.lastActivityAt)}</span>}</div>{sub ? <button onClick={() => setViewingSub(viewingSub === sid ? null : sid)} className="f-label text-[11px] accent-text flex items-center gap-1"><Eye size={12} /> View</button> : <span className="f-code text-[10px]" style={{ color: "var(--line2)" }}>Not submitted</span>}</div>
          {viewingSub === sid && sub && s && task.isCapstone ? <div className="px-1 pt-2"><CapstoneGrader key={`${sid}-${sub.round || 0}`} task={task} student={s} course={itsCourse} taskStore={taskStore} setStudents={setStudents} onDone={() => setViewingSub(null)} /></div> : viewingSub === sid && <SubmissionDetail sid={sid} student={s} sub={sub} task={task} onGrade={grade} onGradeLinks={gradeLinks} onClose={() => setViewingSub(null)} />}
        </div>
      ))}</div>
    </div>
  );
}
export function TasksTab({ setStudents, taskStore, tasks, setTasks, students, courses, cohorts, openTaskId }) {
  const [showAdd, setShowAdd] = useState(false); const [selected, setSelected] = useState(openTaskId || null);
  function addTask(data) {
    const id = "t" + Date.now();
    const course = courses.find((c) => c.id === data.courseId);
    setTasks((prev) => [...applyCapstoneExclusivity(prev, id, data.courseId, data.isCapstone), { id, submissions: {}, ...data }]);
    setShowAdd(false);
    (data.assigned || []).forEach((sid) => {
      const s = students.find((x) => x.id === sid);
      if (s) sendTaskAssignedEmail({ email: s.email, name: s.name, taskTitle: data.title, courseName: course?.title, deadlineText: formatTaskDeadline(data) });
    });
  }
  function deleteTask(id) { setTasks((prev) => prev.filter((t) => t.id !== id)); setSelected(null); }
  const selectedTask = tasks.find((t) => t.id === selected);
  return (
    <>
      <SectionHeader eyebrow="Assign & review" title="Tasks" action={<button onClick={() => setShowAdd((s) => !s)} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> New task</button>} />
      {showAdd && <TaskForm students={students} courses={courses} cohorts={cohorts} onSave={addTask} onClose={() => setShowAdd(false)} />}
      {selectedTask ? <TaskDetail setStudents={setStudents} taskStore={taskStore} task={selectedTask} setTasks={setTasks} students={students} courses={courses} cohorts={cohorts} onClose={() => setSelected(null)} onDelete={deleteTask} /> : <div className="flex flex-col gap-4">{tasks.map((t) => <button key={t.id} onClick={() => setSelected(t.id)} className="card card-pop rounded-xl p-5 text-left"><div className="flex items-center justify-between mb-1.5"><div className="text-[16px] flex items-center gap-2" style={{ fontWeight: 600 }}>{t.title}{t.isCapstone && <span className="f-code text-[10px] px-2 py-0.5 rounded-full tint-badge">Capstone</span>}</div><span className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>{t.isCapstone ? new Set([...(t.assigned || []), ...students.filter((s) => onTask(t, s)).map((s) => s.id)]).size : t.assigned.length} assigned</span></div><RichText html={t.description} className="rich-content text-[14px] line-clamp-2" style={{ color: "var(--mut)" }} /></button>)}</div>}
    </>
  );
}

export function ResourceForm({ courses, folders = [], cohorts = [], initial, onSave, onClose }) {
  // "category" only ever existed as this form's own way of asking "should
  // this be public" -- it was never actually saved (only isPublic was), so
  // reopening an existing resource to edit anything else about it always
  // reset this dropdown to "Module resource" regardless of its real status,
  // and saving from there would silently un-publish a resource that was
  // meant to stay public.
  const [category, setCategory] = useState(initial ? (initial.isPublic ? "free" : "module") : "module");
  // Folder used to be free text, which meant retyping an existing folder's
  // name exactly (including case) was the only way to drop a resource into
  // it -- one typo quietly created a second, near-identical folder instead.
  // Picking from the real list of folders that already exist removes that,
  // with "+ New folder" as the one deliberate way to start a new one.
  const folderIsExisting = initial?.folder && folders.includes(initial.folder);
  const [folderChoice, setFolderChoice] = useState(initial?.folder ? (folderIsExisting ? initial.folder : "__new__") : (folders[0] || "__new__"));
  const [newFolderName, setNewFolderName] = useState(initial?.folder && !folderIsExisting ? initial.folder : "");
  const [title, setTitle] = useState(initial?.title || ""); const [description, setDescription] = useState(initial?.description || ""); const [type, setType] = useState(initial?.type || "Doc"); const [url, setUrl] = useState(initial?.url || ""); const [file, setFile] = useState(initial?.file || null); const [kind, setKind] = useState(initial?.kind || "link"); const [visibility, setVisibility] = useState(initial?.visibility || "course"); const [courseId, setCourseId] = useState(initial?.courseId || courses[0]?.id);
  // Cohort does two different jobs depending on "Visible to" above. When
  // visibility is "course" or "all" it's just a filter, to make a long
  // course list shorter while picking one -- not saved anywhere. When
  // visibility is "cohort" it IS what gets saved (cohortId), and "All
  // cohorts" isn't a valid choice there -- a resource can't be visible to
  // "all courses in [no cohort in particular]".
  const [cohortId, setCohortId] = useState(initial?.cohortId || "all");
  const activeCohort = cohortId === "all" ? null : cohorts.find((c) => c.id === cohortId);
  const filterCourses = activeCohort ? courses.filter((c) => activeCohort.courseIds.includes(c.id)) : courses;
  useEffect(() => {
    if (!filterCourses.some((c) => c.id === courseId)) setCourseId(filterCourses[0]?.id);
  }, [cohortId]);
  function changeVisibility(v) {
    setVisibility(v);
    if (v === "cohort" && cohortId === "all") setCohortId(cohorts[0]?.id || "all");
  }
  const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  const isPublic = category === "free";
  const folder = folderChoice === "__new__" ? newFolderName.trim() : folderChoice;
  const needsRealCohort = category === "module" && visibility === "cohort";
  const canSave = folder && title && (kind === "link" ? url : file) && (!needsRealCohort || cohortId !== "all");
  async function submit() {
    // Silently doing nothing when a required field was empty (no error, no
    // "saving" state) looked exactly like a successful save that just
    // didn't stick -- there was nothing here to tell you otherwise.
    if (!canSave) {
      setError(!folder ? "Folder name is required." : !title ? "Resource title is required." : needsRealCohort && cohortId === "all" ? "Pick which cohort this is for." : kind === "page" ? "Please upload the HTML file." : kind === "file" ? "Please upload a file." : "Please add a link.");
      return;
    }
    setSaving(true); setError("");
    const err = await onSave({
      courseId: category === "free" || visibility === "cohort" ? null : courseId,
      cohortId: needsRealCohort ? cohortId : null,
      folder, title, description, type, url, file, kind,
      visibility: category === "free" ? "all" : visibility,
      isPublic,
    });
    setSaving(false);
    if (err) setError(err); else onClose();
  }
  return (
    <div className="card rounded-xl p-6 mb-6 flex flex-col gap-3">
      <SelectF label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: "module", label: "Module resource (for enrolled students)" }, { value: "free", label: "Free download (public)" }]} />
      {category === "module" && <SelectF label="Visible to" value={visibility} onChange={(e) => changeVisibility(e.target.value)} options={[{ value: "course", label: "Just this course" }, { value: "cohort", label: "All courses in this cohort" }, { value: "all", label: "All courses" }]} />}
      {category === "module" && cohorts.length > 0 && <SelectF label={needsRealCohort ? "Cohort" : "Cohort (just to narrow the course list below)"} value={cohortId} onChange={(e) => setCohortId(e.target.value)} options={[...(needsRealCohort ? [] : [{ value: "all", label: "All cohorts" }]), ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />}
      {category === "module" && visibility !== "cohort" && <SelectF label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={filterCourses.map((c) => ({ value: c.id, label: c.title }))} />}
      <SelectF label="Folder" value={folderChoice} onChange={(e) => setFolderChoice(e.target.value)} options={[...folders.map((f) => ({ value: f, label: f })), { value: "__new__", label: "+ New folder…" }]} />
      {folderChoice === "__new__" && <Field label="New folder name" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="e.g. Prompts" />}
      <Field label="Resource title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextArea label="Full description (what it's for, who it's for, how it helps) — shown when someone clicks View" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
      <SelectF label="Output" value={kind} onChange={(e) => { setKind(e.target.value); if (e.target.value === "page") setType("Page"); else if (type === "Page") setType("Doc"); }} options={[{ value: "link", label: "Link — Download opens the link" }, { value: "file", label: "Uploaded file — Download serves the file" }, { value: "page", label: "Interactive page — upload an HTML file; it opens as a web page" }]} />
      {kind === "link" ? <Field label="Link" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /> : kind === "page" ? <><FileField label="HTML file (one .html file with everything inside it)" value={file} onChange={setFile} accept=".html,.htm" /><div className="text-[12px]" style={{ color: "var(--mut2)", marginTop: -4 }}>Anyone who clicks this resource sees your page open full-screen, working just like a website. Images and styling need to be inside the file (or loaded from the web).</div></> : <FileField label="File (PDF, slides, image, document)" value={file} onChange={setFile} />}
      <SelectF label="Format" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: "Doc", label: "Doc" }, { value: "Sheet", label: "Sheet" }, { value: "Slides", label: "Slides" }, { value: "Link", label: "Link" }, { value: "Page", label: "Interactive page" }]} />
      {error && <div className="text-[13px]" style={{ color: "var(--bad)" }}>{error}</div>}
      <div className="flex gap-3"><button disabled={saving} onClick={submit} className="btn-primary rounded-lg px-5 py-2.5 text-[14px]">{saving ? "Saving…" : "Save resource"}</button><button onClick={onClose} className="text-[14px]" style={{ color: "var(--mut2)" }}>Cancel</button></div>
    </div>
  );
}
export function LibraryTab({ resources, onAdd, onEdit, onRemove, courses, cohorts = [] }) {
  const [showAdd, setShowAdd] = useState(false); const [editingId, setEditingId] = useState(null); const [copiedId, setCopiedId] = useState(null);
  // Which folder the filter row is showing -- "all" renders every folder's
  // own section one after another, picking one jumps straight to just that
  // folder instead of scrolling past the rest. Unlike the public resources
  // page, this stays grouped by folder even under "all": this is the
  // management view, so seeing each folder as its own clearly bordered
  // section (with its own delete control) matters more here than a dense
  // grid does.
  const [activeFolder, setActiveFolder] = useState("all");
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState(null);
  const folders = [...new Set(resources.map((r) => r.folder))];
  const visibleFolders = activeFolder === "all" ? folders : folders.filter((f) => f === activeFolder);
  function copyLink(id) {
    copyText(`${window.location.origin}/?r=${id}`).then((ok) => { if (!ok) return; setCopiedId(id); setTimeout(() => setCopiedId(null), 2000); });
  }
  function copyLibraryLink() {
    copyText(`${window.location.origin}/?library=1`).then((ok) => { if (!ok) return; setCopiedId("library"); setTimeout(() => setCopiedId(null), 2000); });
  }
  // A folder is just a label on each resource, not its own row anywhere --
  // "deleting" one means removing every resource still carrying that label.
  function deleteFolder(f) {
    resources.filter((r) => r.folder === f).forEach((r) => onRemove(r.id));
    if (activeFolder === f) setActiveFolder("all");
  }
  return (
    <>
      <SectionHeader eyebrow="Manage" title="Resource library" action={<div className="flex items-center gap-2"><button onClick={copyLibraryLink} className="btn-soft rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Send size={14} /> {copiedId === "library" ? "Copied!" : "Copy library link"}</button><button onClick={() => setShowAdd((s) => !s)} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> Add resource</button></div>} />
      {showAdd && <ResourceForm courses={courses} folders={folders} cohorts={cohorts} onSave={onAdd} onClose={() => setShowAdd(false)} />}
      {folders.length > 0 && (
        <div className="flex items-center gap-2 mb-6 flex-wrap">
          <button onClick={() => setActiveFolder("all")} className="f-label text-[11px] px-4 py-2 rounded-full" style={{ background: activeFolder === "all" ? "var(--fill)" : "var(--tint)", color: activeFolder === "all" ? "#FAF6EC" : "var(--mut)" }}>All ({resources.length})</button>
          {folders.map((f) => (
            <button key={f} onClick={() => setActiveFolder(f)} className="f-label text-[11px] px-4 py-2 rounded-full flex items-center gap-1.5" style={{ background: activeFolder === f ? "var(--fill)" : "var(--tint)", color: activeFolder === f ? "#FAF6EC" : "var(--mut)" }}><Folder size={11} /> {sent(f)} ({resources.filter((r) => r.folder === f).length})</button>
          ))}
        </div>
      )}
      {resources.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>Add a resource below to start your first folder.</div>}
      {visibleFolders.map((f) => (
        <div key={f} className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2"><Folder size={14} color="var(--accent)" /><span className="f-label text-[12px]" style={{ color: "var(--mut)" }}>{sent(f)}</span></div>
            {confirmDeleteFolder === f ? (
              <div className="flex items-center gap-2 text-[12px]">
                <span style={{ color: "var(--bad)" }}>Delete this folder{resources.filter((r) => r.folder === f).length > 0 ? ` and its ${resources.filter((r) => r.folder === f).length} resource${resources.filter((r) => r.folder === f).length === 1 ? "" : "s"}` : ""}?</span>
                <button onClick={() => { deleteFolder(f); setConfirmDeleteFolder(null); }} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes</button>
                <button onClick={() => setConfirmDeleteFolder(null)} style={{ color: "var(--mut2)" }}>Cancel</button>
              </div>
            ) : (
              <button onClick={() => setConfirmDeleteFolder(f)} title="Delete this folder" style={{ color: "var(--mut2)" }}><X size={15} /></button>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {resources.filter((r) => r.folder === f).map((r) => (
              <div key={r.id}>
                <div className="card rounded-lg px-5 py-3 flex items-center justify-between text-[14px]">
                  <span className="flex items-center gap-2">{r.title} {r.isPublic && <span className="f-code text-[9px] tint-badge px-2 py-0.5 rounded-full">Public</span>}{r.visibility === "all" && !r.isPublic && <span className="f-code text-[9px] tint-badge px-2 py-0.5 rounded-full">All courses</span>}{r.visibility === "cohort" && !r.isPublic && <span className="f-code text-[9px] tint-badge px-2 py-0.5 rounded-full">{(cohorts.find((c) => c.id === r.cohortId)?.name || "Cohort")}</span>}</span>
                  <div className="flex items-center gap-3">
                    {r.isPublic && <button onClick={() => copyLink(r.id)} className="f-label text-[10px] accent-text flex items-center gap-1"><Send size={11} /> {copiedId === r.id ? "COPIED!" : "Copy link"}</button>}
                    <button onClick={() => setEditingId(editingId === r.id ? null : r.id)} className="f-label text-[10px] accent-text flex items-center gap-1"><Pencil size={11} /> Edit</button>
                    <button onClick={() => onRemove(r.id)}><Trash2 size={14} color="var(--bad)" /></button>
                  </div>
                </div>
                {editingId === r.id && <ResourceForm courses={courses} folders={folders} cohorts={cohorts} initial={r} onSave={(data) => onEdit(r.id, data)} onClose={() => setEditingId(null)} />}
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
// Drag-to-place the name on the admin's own certificate image, once per
// course -- not once per student. "Jane Doe" previews at the saved size
// and spot using the same xPct/yPct/fontSizePct that renderCertificate
// later draws onto the real PNG, so what's dragged here is exactly what
// students get, never an approximation of it.
function CertificateTemplateEditor({ course, onSave, onClose }) {
  const existing = course.certificateTemplate;
  const [file, setFile] = useState(existing?.file || null);
  const [namePos, setNamePos] = useState(existing?.namePos || { xPct: 50, yPct: 55 });
  const [fontSizePct, setFontSizePct] = useState(existing?.fontSizePct || 6);
  const [includeDate, setIncludeDate] = useState(existing?.includeDate ?? true);
  const [datePos, setDatePos] = useState(existing?.datePos || { xPct: 50, yPct: 75 });
  const [dateFontSizePct, setDateFontSizePct] = useState(existing?.dateFontSizePct || 2.5);
  const boxRef = useRef(null);
  // Which tag is being dragged right now -- "name", "date", or null. Set
  // on the tag itself (pointerdown), tracked while the pointer moves
  // anywhere over the preview, cleared on release -- so dragging the
  // name never accidentally grabs the date tag sitting near it.
  const draggingRef = useRef(null);
  async function onFilePick(e) { const f = e.target.files?.[0]; if (!f) return; setFile({ name: f.name, dataUrl: await prepareImage(f, { maxDim: 2100, quality: 0.9 }) }); }
  function posFromEvent(e) {
    const rect = boxRef.current.getBoundingClientRect();
    return { xPct: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)), yPct: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)) };
  }
  return (
    <div className="card rounded-2xl p-6 mb-4">
      <div className="flex items-center justify-between mb-4"><div className="text-[15px]" style={{ fontWeight: 600 }}>Certificate template — {course.title}</div><button onClick={onClose}><X size={16} color="var(--mut2)" /></button></div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer inline-flex items-center gap-1.5" style={{ fontWeight: 600 }}><UploadCloud size={14} /> {file ? "Replace template image" : "Upload template image"}<input type="file" accept="image/*" onChange={onFilePick} style={{ display: "none" }} /></label>
        {file && <button onClick={() => { setFile(null); setNamePos({ xPct: 50, yPct: 55 }); setFontSizePct(6); setDatePos({ xPct: 50, yPct: 75 }); }} className="rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600, color: "var(--bad)", border: "1px solid var(--line)" }}><Trash2 size={14} /> Delete image</button>}
      </div>
      {file && (
        <>
          <div className="text-[12px] mb-2" style={{ color: "var(--mut)" }}>Drag the name{includeDate ? " and the date" : ""} to where each should sit on the certificate.</div>
          <div
            ref={boxRef}
            onPointerMove={(e) => { if (draggingRef.current === "name") setNamePos(posFromEvent(e)); else if (draggingRef.current === "date") setDatePos(posFromEvent(e)); }}
            onPointerUp={() => { draggingRef.current = null; }}
            onPointerLeave={() => { draggingRef.current = null; }}
            className="relative rounded-xl overflow-hidden mb-4"
            style={{ border: "1px solid var(--line)", touchAction: "none", containerType: "inline-size" }}
          >
            <img src={file.dataUrl} alt="" style={{ display: "block", width: "100%" }} draggable={false} />
            <div
              onPointerDown={(e) => { e.preventDefault(); draggingRef.current = "name"; setNamePos(posFromEvent(e)); }}
              style={{ position: "absolute", left: `${namePos.xPct}%`, top: `${namePos.yPct}%`, transform: "translate(-50%,-50%)", fontFamily: "Georgia, serif", fontWeight: 600, fontSize: `${fontSizePct}cqw`, color: "#2A2620", cursor: "grab", whiteSpace: "nowrap", padding: "2px 6px" }}
            >Jane Doe</div>
            {includeDate && (
              <div
                onPointerDown={(e) => { e.preventDefault(); draggingRef.current = "date"; setDatePos(posFromEvent(e)); }}
                style={{ position: "absolute", left: `${datePos.xPct}%`, top: `${datePos.yPct}%`, transform: "translate(-50%,-50%)", fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: `${dateFontSizePct}cqw`, color: "#2A2620", cursor: "grab", whiteSpace: "nowrap", padding: "2px 6px" }}
              >{formatIssueDate(new Date().toISOString())}</div>
            )}
          </div>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Name size</div><input type="range" min={2} max={14} step={0.5} value={fontSizePct} onChange={(e) => setFontSizePct(Number(e.target.value))} style={{ width: "100%" }} /></label>
          <label className="flex items-center gap-2 mb-3 text-[13px] cursor-pointer" style={{ fontWeight: 600 }}><input type="checkbox" checked={includeDate} onChange={(e) => setIncludeDate(e.target.checked)} /> Also show the date it was issued</label>
          {includeDate && <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Date size</div><input type="range" min={1} max={6} step={0.25} value={dateFontSizePct} onChange={(e) => setDateFontSizePct(Number(e.target.value))} style={{ width: "100%" }} /></label>}
        </>
      )}
      <div className="flex items-center gap-4">
        <button disabled={!file} onClick={() => onSave({ file, namePos, fontSizePct, includeDate, datePos, dateFontSizePct })} className="btn-primary rounded-lg px-5 py-2.5 text-[13px] disabled:opacity-40">Save template</button>
        {existing && <button onClick={() => onSave(null)} className="text-[13px]" style={{ color: "var(--bad)" }}>Remove template — back to manual upload</button>}
      </div>
    </div>
  );
}
export function CertificatesTab({ students, setStudents, courses, setCourses, tasks }) {
  const [find, setFind] = useState("");
  const [editingCourseId, setEditingCourseId] = useState(null);
  function upload(sid, eid, e) { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => setStudents((prev) => prev.map((s) => s.id !== sid ? s : { ...s, enrollments: s.enrollments.map((en) => en.id === eid ? { ...en, certificateFile: r.result } : en) })); r.readAsDataURL(f); }
  function toggle(sid, eid) { setStudents((prev) => prev.map((s) => s.id !== sid ? s : { ...s, enrollments: s.enrollments.map((en) => en.id === eid ? { ...en, certificateReady: !en.certificateReady } : en) })); }
  function toggleHold(sid, eid) { setStudents((prev) => prev.map((s) => s.id !== sid ? s : { ...s, enrollments: s.enrollments.map((en) => en.id === eid ? { ...en, certificateHeld: !en.certificateHeld } : en) })); }
  function saveCertName(sid, eid, name) { setStudents((prev) => prev.map((s) => s.id !== sid ? s : { ...s, enrollments: s.enrollments.map((en) => en.id === eid ? { ...en, certificateName: name } : en) })); }
  function saveTemplate(courseId, template) { setCourses((prev) => prev.map((c) => c.id !== courseId ? c : { ...c, certificateTemplate: template })); setEditingCourseId(null); }
  const editingCourse = courses.find((c) => c.id === editingCourseId);
  return (
    <>
      <SectionHeader eyebrow="Issue" title="Certificates" />
      <div className="f-label text-[12px] mb-3" style={{ color: "var(--mut)" }}>Course templates</div>
      <div className="flex flex-col gap-3 mb-8">{courses.map((c) => (
        <div key={c.id} className="card rounded-xl p-5 flex items-center justify-between flex-wrap gap-3">
          <div><div className="text-[15px]" style={{ fontWeight: 600 }}>{c.title}</div><div className="text-[13px] mt-1" style={{ color: "var(--mut)" }}>{c.certificateTemplate ? "Template set — eligible students are issued their certificate automatically." : "No template yet — certificates for this course are uploaded one at a time below."}</div></div>
          <button onClick={() => setEditingCourseId(c.id)} className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600 }}>{c.certificateTemplate ? "Edit template" : "Set up template"}</button>
        </div>
      ))}</div>
      {editingCourse && <CertificateTemplateEditor course={editingCourse} onSave={(t) => saveTemplate(editingCourse.id, t)} onClose={() => setEditingCourseId(null)} />}
      <div className="f-label text-[12px] mb-3" style={{ color: "var(--mut)" }}>Students</div>
      <SearchBox className="mb-4" value={find} onChange={setFind} placeholder="Search a name or email" />
      {find.trim() && <Found q={find} n={students.filter((s) => s.enrollments.some((e) => e.status === "active") && finds(find, [s.name, s.email, s.studentId])).length} what={["student", "students"]} />}
      <div className="flex flex-col gap-3">{students.filter((s) => finds(find, [s.name, s.email, s.studentId])).flatMap((s) => s.enrollments.filter((e) => e.status === "active").map((e) => ({ s, e }))).map(({ s, e }) => {
        const course = courses.find((c) => c.id === e.courseId);
        const hasTemplate = !!course?.certificateTemplate;
        const elig = hasTemplate ? courseEligibility(tasks, course, e, s.id) : null;
        return (
          <div key={e.id} className="card rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div><div className="text-[16px]" style={{ fontWeight: 600 }}>{s.name}</div><div className="text-[13px] mt-1" style={{ color: "var(--mut)" }}>{course?.title} · {e.completedModuleIds.length}/{course?.modules.length || 8} modules</div></div>
              {hasTemplate ? (
                elig.held
                  ? <span className="f-code text-[11px] px-3 py-1.5 rounded-full" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}>On hold</span>
                  : elig.eligible
                    ? <span className="f-code text-[11px] px-3 py-1.5 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)" }}>Auto-issued — eligible</span>
                    : <span className="f-code text-[11px] px-3 py-1.5 rounded-full" style={{ background: "var(--tint)", color: "var(--mut)" }}>Not yet. {elig.coursePct}% of the course, {elig.capstone.hasCapstone ? `capstone ${elig.capstone.label.toLowerCase()}` : "no capstone added yet"}</span>
              ) : (
                <div className="flex items-center gap-2"><label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer flex items-center gap-1.5" style={{ fontWeight: 600 }}><UploadCloud size={14} /> {e.certificateFile ? "Replace file" : "Upload certificate"}<input type="file" onChange={(ev) => upload(s.id, e.id, ev)} style={{ display: "none" }} /></label><button disabled={!e.certificateFile} onClick={() => toggle(s.id, e.id)} className={e.certificateReady ? "btn-soft" : "btn-primary"} style={{ borderRadius: 999, padding: "9px 18px", fontSize: 13, fontWeight: 600, opacity: !e.certificateFile ? 0.4 : 1 }}>{e.certificateReady ? "Ready — Revoke" : "Mark ready & assign"}</button></div>
              )}
            </div>
            {hasTemplate && (
              <div className="flex items-center gap-4 flex-wrap pt-3" style={{ borderTop: "1px solid var(--line)" }}>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer shrink-0" style={{ fontWeight: 600 }}>
                  <input type="checkbox" checked={!!e.certificateHeld} onChange={() => toggleHold(s.id, e.id)} />
                  Hold this certificate back
                </label>
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <span className="f-label text-[11px] shrink-0" style={{ color: "var(--mut2)" }}>Name on certificate</span>
                  <input className="input-field rounded-lg px-3 py-1.5 text-[13px] flex-1 min-w-0" value={e.certificateName ?? s.name} onChange={(ev) => saveCertName(s.id, e.id, ev.target.value)} placeholder={s.name} />
                </div>
              </div>
            )}
          </div>
        );
      })}</div>
    </>
  );
}
// Same drag-to-place pattern as the ID card template -- a photo frame
// (position + size) plus two single-line fields (name, student ID) and
// one multi-line field (the quote, which also needs a size since it has
// to wrap and shrink to fit rather than sit at one fixed point).
function TestimonialTemplateEditor({ template, onSave, onClose }) {
  const [file, setFile] = useState(template?.file || null);
  const [photoBox, setPhotoBox] = useState(template?.photoBox || { xPct: 27, yPct: 30, widthPct: 36, heightPct: 40 });
  const [namePos, setNamePos] = useState(template?.namePos || { xPct: 10, yPct: 68 });
  const [idPos, setIdPos] = useState(template?.idPos || { xPct: 10, yPct: 74 });
  const [quoteBox, setQuoteBox] = useState(template?.quoteBox || { xPct: 55, yPct: 82, widthPct: 80, heightPct: 28 });
  const [fontSizePct, setFontSizePct] = useState(template?.fontSizePct || 3);
  const [quoteFontSizePct, setQuoteFontSizePct] = useState(template?.quoteFontSizePct || 2.2);
  const boxRef = useRef(null);
  const draggingRef = useRef(null);
  const setters = { photo: setPhotoBox, name: setNamePos, id: setIdPos, quote: setQuoteBox };
  async function onFilePick(e) { const f = e.target.files?.[0]; if (!f) return; setFile({ name: f.name, dataUrl: await prepareImage(f, { maxDim: 2100, quality: 0.9 }) }); }
  function posFromEvent(e) {
    const rect = boxRef.current.getBoundingClientRect();
    return { xPct: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)), yPct: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)) };
  }
  function onDrag(e) {
    const key = draggingRef.current;
    if (!key) return;
    setters[key]((prev) => ({ ...prev, ...posFromEvent(e) }));
  }
  const markers = [{ key: "name", label: "Name", pos: namePos, sample: "Jane Doe", weight: 700 }, { key: "id", label: "Student ID", pos: idPos, sample: "FJ/2026/001", weight: 500 }];
  return (
    <div className="card rounded-2xl p-6 mb-4">
      <div className="flex items-center justify-between mb-4"><div className="text-[15px]" style={{ fontWeight: 600 }}>Testimonial card template</div><button onClick={onClose}><X size={16} color="var(--mut2)" /></button></div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer inline-flex items-center gap-1.5" style={{ fontWeight: 600 }}><UploadCloud size={14} /> {file ? "Replace template image" : "Upload template image"}<input type="file" accept="image/*" onChange={onFilePick} style={{ display: "none" }} /></label>
        {file && <button onClick={() => setFile(null)} className="rounded-full px-4 py-2 text-[13px] flex items-center gap-1.5" style={{ fontWeight: 600, color: "var(--bad)", border: "1px solid var(--line)" }}><Trash2 size={14} /> Delete image</button>}
      </div>
      {file && (
        <>
          <div className="text-[12px] mb-2" style={{ color: "var(--mut)" }}>Drag the photo frame, the name, the Student ID, and the quote box to where each should sit.</div>
          <div
            ref={boxRef}
            onPointerMove={onDrag}
            onPointerUp={() => { draggingRef.current = null; }}
            onPointerLeave={() => { draggingRef.current = null; }}
            className="relative rounded-xl overflow-hidden mb-4"
            style={{ border: "1px solid var(--line)", touchAction: "none", containerType: "inline-size" }}
          >
            <img src={file.dataUrl} alt="" style={{ display: "block", width: "100%" }} draggable={false} />
            <div
              onPointerDown={(e) => { e.preventDefault(); draggingRef.current = "photo"; setPhotoBox((b) => ({ ...b, ...posFromEvent(e) })); }}
              style={{ position: "absolute", left: `${photoBox.xPct}%`, top: `${photoBox.yPct}%`, width: `${photoBox.widthPct}%`, height: `${photoBox.heightPct}%`, transform: "translate(-50%,-50%)", border: "2px dashed var(--accent)", background: "color-mix(in srgb, var(--accent) 12%, transparent)", cursor: "grab", display: "flex", alignItems: "center", justifyContent: "center" }}
            ><span className="f-code text-[10px]" style={{ color: "var(--accent)", fontWeight: 600 }}>Photo</span></div>
            <div
              onPointerDown={(e) => { e.preventDefault(); draggingRef.current = "quote"; setQuoteBox((b) => ({ ...b, ...posFromEvent(e) })); }}
              style={{ position: "absolute", left: `${quoteBox.xPct}%`, top: `${quoteBox.yPct}%`, width: `${quoteBox.widthPct}%`, height: `${quoteBox.heightPct}%`, transform: "translate(-50%,-50%)", border: "2px dashed #7A2E3B", background: "rgba(122,46,59,.08)", cursor: "grab", overflow: "hidden", padding: "2%" }}
            >
              <span className="f-code text-[9px]" style={{ color: "#7A2E3B", fontWeight: 600, position: "absolute", top: 2, left: 4 }}>Quote</span>
              <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: `${quoteFontSizePct}cqw`, lineHeight: 1.4, color: "#1B2A4A" }}>
                This programme changed the way I think about my own work — I finally feel confident putting myself out there.
              </div>
            </div>
            {markers.map((m) => (
              <div
                key={m.key}
                onPointerDown={(e) => { e.preventDefault(); draggingRef.current = m.key; setters[m.key]((prev) => ({ ...prev, ...posFromEvent(e) })); }}
                style={{ position: "absolute", left: `${m.pos.xPct}%`, top: `${m.pos.yPct}%`, transform: "translate(0,-50%)", fontFamily: "Georgia, serif", fontWeight: m.weight, fontSize: `${fontSizePct}cqw`, color: "#1B2A4A", cursor: "grab", whiteSpace: "nowrap", padding: "2px 6px" }}
              >{m.sample}</div>
            ))}
          </div>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Name / ID text size</div><input type="range" min={1.5} max={6} step={0.25} value={fontSizePct} onChange={(e) => setFontSizePct(Number(e.target.value))} style={{ width: "100%" }} /></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Quote text size</div><input type="range" min={1} max={10} step={0.1} value={quoteFontSizePct} onChange={(e) => setQuoteFontSizePct(Number(e.target.value))} style={{ width: "100%" }} /><div className="text-[11px] mt-1" style={{ color: "var(--mut2)" }}>If a quote is long, it still shrinks to fit the quote box above -- so widening or heightening that box also helps the text sit larger.</div></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Photo frame width</div><input type="range" min={10} max={70} step={1} value={photoBox.widthPct} onChange={(e) => setPhotoBox((b) => ({ ...b, widthPct: Number(e.target.value) }))} style={{ width: "100%" }} /></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Photo frame height</div><input type="range" min={10} max={90} step={1} value={photoBox.heightPct} onChange={(e) => setPhotoBox((b) => ({ ...b, heightPct: Number(e.target.value) }))} style={{ width: "100%" }} /></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Quote box width</div><input type="range" min={20} max={95} step={1} value={quoteBox.widthPct} onChange={(e) => setQuoteBox((b) => ({ ...b, widthPct: Number(e.target.value) }))} style={{ width: "100%" }} /></label>
          <label className="block mb-4"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Quote box height</div><input type="range" min={10} max={80} step={1} value={quoteBox.heightPct} onChange={(e) => setQuoteBox((b) => ({ ...b, heightPct: Number(e.target.value) }))} style={{ width: "100%" }} /></label>
        </>
      )}
      <div className="flex items-center gap-4">
        <button disabled={!file} onClick={() => onSave({ file, photoBox, namePos, idPos, quoteBox, fontSizePct, quoteFontSizePct })} className="btn-primary rounded-lg px-5 py-2.5 text-[13px] disabled:opacity-40">Save template</button>
        {template && <button onClick={() => onSave(null)} className="text-[13px]" style={{ color: "var(--bad)" }}>Remove template</button>}
      </div>
    </div>
  );
}
// Renders the actual composited card for one testimonial row, so what's
// shown in the admin list is exactly what the landing page will show --
// never a separate approximation of it.
function TestimonialThumb({ template, testimonial }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!template) return;
    let cancelled = false; let objectUrl = null;
    renderTestimonialCard(template.file.dataUrl, testimonial.photo?.dataUrl || null, {
      name: testimonial.name, studentId: testimonial.studentId, quote: testimonial.quote,
      photoBox: template.photoBox, namePos: template.namePos, idPos: template.idPos, quoteBox: template.quoteBox,
      fontSizePct: template.fontSizePct, quoteFontSizePct: template.quoteFontSizePct, photoZoom: testimonial.photoZoom, photoPanXPct: testimonial.photoPanXPct, photoPanYPct: testimonial.photoPanYPct,
    }).then((u) => { if (cancelled) { URL.revokeObjectURL(u); return; } objectUrl = u; setUrl(u); }).catch((e) => console.error("renderTestimonialCard failed", e));
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [template, testimonial.photo?.dataUrl, testimonial.name, testimonial.studentId, testimonial.quote, testimonial.photoZoom, testimonial.photoPanXPct, testimonial.photoPanYPct]);
  if (!template) return null;
  return url ? <img src={url} alt="" style={{ width: 90, borderRadius: 8, border: "1px solid var(--line)" }} /> : <div className="rounded-lg" style={{ width: 90, height: 60, background: "var(--tint)" }} />;
}
function TestimonialForm({ students, cohorts, courses, template, initial, onSave, onClose }) {
  const [linkedStudentId, setLinkedStudentId] = useState(initial?.linkedStudentId || "");
  const [name, setName] = useState(initial?.name || "");
  const [studentId, setStudentId] = useState(initial?.studentId || "");
  const [cohort, setCohort] = useState(initial?.cohort || "");
  const [programme, setProgramme] = useState(initial?.programme || "");
  const [quote, setQuote] = useState(initial?.quote || "");
  const [photo, setPhoto] = useState(initial?.photo || null);
  const [photoZoom, setPhotoZoom] = useState(initial?.photoZoom || 1);
  const [photoPanXPct, setPhotoPanXPct] = useState(initial?.photoPanXPct ?? 50);
  const [photoPanYPct, setPhotoPanYPct] = useState(initial?.photoPanYPct ?? 50);
  const [previewUrl, setPreviewUrl] = useState(null);
  // The zoom/pan sliders fire dozens of times a second while dragging --
  // re-compositing the full card on every single one of those (now at a
  // much higher render resolution) is what made dragging feel laggy.
  // Debouncing just the heavy re-render, not the slider's own value,
  // keeps the slider itself instant while the preview catches up a beat
  // later instead of fighting the drag.
  const [debouncedZoom, setDebouncedZoom] = useState({ photoZoom, photoPanXPct, photoPanYPct });
  useEffect(() => {
    const t = setTimeout(() => setDebouncedZoom({ photoZoom, photoPanXPct, photoPanYPct }), 100);
    return () => clearTimeout(t);
  }, [photoZoom, photoPanXPct, photoPanYPct]);
  function pickStudent(id) {
    setLinkedStudentId(id);
    if (!id) return;
    const s = students.find((x) => x.id === id);
    if (!s) return;
    setName(s.name); setStudentId(s.studentId); setPhoto(s.photo || null); setPhotoZoom(1); setPhotoPanXPct(50); setPhotoPanYPct(50);
    setCohort(cohortNames(cohorts, s));
    const course = courses.find((c) => s.enrollments.some((e) => e.courseId === c.id));
    setProgramme(course?.title || "");
  }
  async function onPhotoPick(e) { const f = e.target.files?.[0]; if (!f) return; setPhoto({ name: f.name, dataUrl: await prepareImage(f, { maxDim: 1000 }) }); setPhotoZoom(1); }
  // A live preview of the real composited card, right here in the form --
  // so dragging the zoom slider shows exactly what the saved card will
  // look like instead of the admin having to save first to find out.
  useEffect(() => {
    if (!template) { setPreviewUrl(null); return; }
    let cancelled = false; let objectUrl = null;
    renderTestimonialCard(template.file.dataUrl, photo?.dataUrl || null, {
      name, studentId, quote, photoBox: template.photoBox, namePos: template.namePos, idPos: template.idPos, quoteBox: template.quoteBox,
      fontSizePct: template.fontSizePct, quoteFontSizePct: template.quoteFontSizePct,
      photoZoom: debouncedZoom.photoZoom, photoPanXPct: debouncedZoom.photoPanXPct, photoPanYPct: debouncedZoom.photoPanYPct,
    }).then((u) => { if (cancelled) { URL.revokeObjectURL(u); return; } objectUrl = u; setPreviewUrl(u); }).catch((e) => console.error("renderTestimonialCard failed", e));
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [template, photo?.dataUrl, name, studentId, quote, debouncedZoom]);
  const canSave = name.trim() && quote.trim();
  return (
    <div className="card rounded-xl p-6 mb-6 flex flex-col gap-3">
      <SelectF label="Link to an existing student (optional) — fills in their name, photo and ID for you" value={linkedStudentId} onChange={(e) => pickStudent(e.target.value)} options={[{ value: "", label: "— Not a current student / fill in manually —" }, ...students.map((s) => ({ value: s.id, label: s.name }))]} />
      <div className="flex items-center gap-4">
        <div className="rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ width: 56, height: 56, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>{photo ? <img src={photo.dataUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <UserCircle size={26} color="var(--accent)" />}</div>
        <label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer" style={{ fontWeight: 600 }}>{photo ? "Replace photo" : "Upload photo"}<input type="file" accept="image/*" onChange={onPhotoPick} style={{ display: "none" }} /></label>
      </div>
      {photo && (
        <>
          <label className="block"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Photo zoom — leave as is, or zoom in</div><input type="range" min={1} max={2.5} step={0.05} value={photoZoom} onChange={(e) => setPhotoZoom(Number(e.target.value))} style={{ width: "100%" }} /></label>
          {photoZoom > 1 && (
            <>
              <label className="block"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Shift photo left / right — center it on the face</div><input type="range" min={0} max={100} step={1} value={photoPanXPct} onChange={(e) => setPhotoPanXPct(Number(e.target.value))} style={{ width: "100%" }} /></label>
              <label className="block"><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Shift photo up / down</div><input type="range" min={0} max={100} step={1} value={photoPanYPct} onChange={(e) => setPhotoPanYPct(Number(e.target.value))} style={{ width: "100%" }} /></label>
            </>
          )}
        </>
      )}
      {template && (
        <div className="self-start">
          <div className="f-label text-[10px] mb-1.5" style={{ color: "var(--mut2)" }}>Live preview</div>
          {previewUrl ? <img src={previewUrl} alt="" style={{ width: 160, borderRadius: 8, border: "1px solid var(--line)", display: "block" }} /> : <div className="rounded-lg" style={{ width: 160, height: 110, background: "var(--tint)" }} />}
        </div>
      )}
      <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Field label="Student ID (shown on the card)" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="FJ/2026/001" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Cohort" value={cohort} onChange={(e) => setCohort(e.target.value)} />
        <Field label="Programme" value={programme} onChange={(e) => setProgramme(e.target.value)} />
      </div>
      <TextArea label="Quote" value={quote} onChange={(e) => setQuote(e.target.value)} rows={5} />
      <div className="flex gap-3 mt-1">
        <button disabled={!canSave} onClick={() => onSave({ linkedStudentId: linkedStudentId || null, name, studentId, cohort, programme, quote, photo, photoZoom, photoPanXPct, photoPanYPct })} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] disabled:opacity-40">Save testimonial</button>
        <button onClick={onClose} className="text-[14px]" style={{ color: "var(--mut2)" }}>Cancel</button>
      </div>
    </div>
  );
}
export function TestimonialsTab({ testimonials, setTestimonials, students, cohorts, courses, brand, setBrand }) {
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [view, setView] = useState("site"); const [replies, setReplies] = useState(null);
  const template = brand.testimonialTemplate;
  function saveTemplate(t) { setBrand((b) => ({ ...b, testimonialTemplate: t })); setEditingTemplate(false); }
  function add(data) { setTestimonials((prev) => [...prev, { id: "te" + Date.now(), published: true, ...data }]); setShowAdd(false); }
  function save(id, data) { setTestimonials((prev) => prev.map((t) => t.id === id ? { ...t, ...data } : t)); setEditingId(null); }
  function remove(id) { setTestimonials((prev) => prev.filter((t) => t.id !== id)); }
  function togglePublished(id) { setTestimonials((prev) => prev.map((t) => t.id === id ? { ...t, published: !(t.published !== false) } : t)); }
  const editing = editingId ? testimonials.find((t) => t.id === editingId) : null;
  return (
    <>
      <SectionHeader eyebrow="Landing page" title="Testimonials" />
      <div className="dsh-views tm mb-6" role="tablist" aria-label="Testimonials" style={{ width: "fit-content" }}>{[["site", "My website"], ["forms", "Forms"], ["replies", `Replies${replies ? ` (${replies})` : ""}`]].map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}>{l}</button>)}</div>
      {view !== "site" && <TestimonialForms view={view} onView={setView} onCount={setReplies} students={students} cohorts={cohorts} courses={courses} testimonials={testimonials} onAdd={(x) => setTestimonials((prev) => [...prev, x])} />}
      {view === "site" && <>
      <div className="card rounded-2xl p-8 max-w-[560px] mb-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div><div className="f-label text-[12px] mb-1" style={{ color: "var(--mut)" }}>Testimonial card</div><div className="text-[13px]" style={{ color: "var(--mut)" }}>{template ? "Template set — testimonials show as styled cards on the landing page." : "No template yet — testimonials show as plain text until one's uploaded."}</div></div>
          <button onClick={() => setEditingTemplate((s) => !s)} className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600 }}>{template ? "Edit template" : "Set up template"}</button>
        </div>
        {editingTemplate && <div className="mt-5"><TestimonialTemplateEditor template={template} onSave={saveTemplate} onClose={() => setEditingTemplate(false)} /></div>}
      </div>
      {showAdd ? (
        <TestimonialForm students={students} cohorts={cohorts} courses={courses} template={template} onSave={add} onClose={() => setShowAdd(false)} />
      ) : (
        <button onClick={() => setShowAdd(true)} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5 mb-6"><Plus size={16} /> Add testimonial</button>
      )}
      <div className="flex flex-col gap-3">{testimonials.map((t) => editingId === t.id ? (
        <TestimonialForm key={t.id} students={students} cohorts={cohorts} courses={courses} template={template} initial={editing} onSave={(data) => save(t.id, data)} onClose={() => setEditingId(null)} />
      ) : (
        <div key={t.id} className="card rounded-xl p-5 flex items-start justify-between gap-4 flex-wrap sm:flex-nowrap">
          <div className="flex items-start gap-4 min-w-0">
            <TestimonialThumb template={template} testimonial={t} />
            <div><div className="text-[15px] mb-1" style={{ fontWeight: 600 }}>{t.name}</div><div className="f-code text-[11px] mb-1.5" style={{ color: "var(--mut2)" }}>{[t.studentId, t.cohort, t.programme].filter(Boolean).join(" · ")}</div><div className="text-[14px]" style={{ color: "var(--ink2)", fontStyle: "italic" }}>"{t.quote}"</div></div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {/* On = shows on the public landing page; off keeps it saved
                here but hidden from visitors -- lets testimonials be
                prepared ahead of time or pulled without deleting them. */}
            <label className="flex items-center gap-2 cursor-pointer" title={t.published !== false ? "Showing on the landing page" : "Hidden from the landing page"}>
              <span className="f-code text-[10px]" style={{ color: t.published !== false ? "var(--good)" : "var(--mut2)" }}>{t.published !== false ? "Live" : "Hidden"}</span>
              <button onClick={() => togglePublished(t.id)} className="rounded-full shrink-0" style={{ width: 36, height: 21, background: t.published !== false ? "var(--good-fill)" : "var(--line)", position: "relative", transition: "background .15s" }}>
                <span style={{ position: "absolute", top: 2, left: t.published !== false ? 17 : 2, width: 17, height: 17, borderRadius: "50%", background: "var(--card)", transition: "left .15s" }} />
              </button>
            </label>
            <button onClick={() => setEditingId(t.id)}><Pencil size={15} color="var(--accent)" /></button><button onClick={() => remove(t.id)}><Trash2 size={15} color="var(--bad)" /></button>
          </div>
        </div>
      ))}</div>
      </>}
    </>
  );
}
export function EditTQ({ item, onSave, onCancel }) {
  const [a, setA] = useState(item.name || item.q); const [b, setB] = useState(item.quote || item.a);
  return <div className="card rounded-xl p-5 flex flex-col gap-3"><Field label="Field 1" value={a} onChange={(e) => setA(e.target.value)} /><TextArea label="Field 2" value={b} onChange={(e) => setB(e.target.value)} /><div className="flex gap-3"><button onClick={() => onSave(item.id, a, b)} className="btn-primary rounded-lg px-4 py-2 text-[13px]">Save</button><button onClick={onCancel} className="text-[13px]" style={{ color: "var(--mut2)" }}>Cancel</button></div></div>;
}
export function FaqTab({ faqs, setFaqs }) {
  const [q, setQ] = useState(""); const [a, setA] = useState(""); const [editingId, setEditingId] = useState(null);
  function add() { if (!q || !a) return; setFaqs((prev) => [...prev, { id: "f" + Date.now(), q, a }]); setQ(""); setA(""); }
  function save(id, nq, na) { setFaqs((prev) => prev.map((f) => f.id === id ? { ...f, q: nq, a: na } : f)); setEditingId(null); }
  function remove(id) { setFaqs((prev) => prev.filter((f) => f.id !== id)); }
  return (
    <>
      <SectionHeader eyebrow="Landing page" title="FAQ" />
      <div className="card rounded-xl p-6 mb-6 flex flex-col gap-3"><Field label="Question" value={q} onChange={(e) => setQ(e.target.value)} /><TextArea label="Answer" value={a} onChange={(e) => setA(e.target.value)} /><button onClick={add} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] self-start">Add FAQ</button></div>
      <div className="flex flex-col gap-3">{faqs.map((f) => editingId === f.id ? <EditTQ key={f.id} item={f} onSave={(id, a2, b2) => save(id, a2, b2)} onCancel={() => setEditingId(null)} /> : <div key={f.id} className="card rounded-xl p-5 flex items-start justify-between gap-4"><div><div className="text-[15px] mb-1" style={{ fontWeight: 600 }}>{f.q}</div><div className="text-[14px]" style={{ color: "var(--ink2)" }}>{f.a}</div></div><div className="flex gap-3 shrink-0"><button onClick={() => setEditingId(f.id)}><Pencil size={15} color="var(--accent)" /></button><button onClick={() => remove(f.id)}><Trash2 size={15} color="var(--bad)" /></button></div></div>)}</div>
    </>
  );
}


// Everyone who left an email to get a free resource. One row per person, no
// duplicates: coming back again with the same email just raises their
// "visits" number (each open or download counts as one).
export function EmailListTab() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [confirmEmail, setConfirmEmail] = useState(null);
  const [thanksArm, setThanksArm] = useState(null); const [thanksMsg, setThanksMsg] = useState({});
  async function sendThanks(r) {
    if (thanksArm !== r.email) { setThanksArm(r.email); setTimeout(() => setThanksArm((c) => c === r.email ? null : c), 4000); return; }
    setThanksArm(null); setThanksMsg((m) => ({ ...m, [r.email]: "Sending…" }));
    const out = await sendFreeResourceThanks({ email: r.email, resourceTitle: r.last_resource });
    setThanksMsg((m) => ({ ...m, [r.email]: out.ok ? "Sent ✓" : out.message }));
  }
  useEffect(() => { fetchFreeResourceEmails().then(setRows).catch((e) => { console.error("fetchFreeResourceEmails failed", e); setError("The email list isn't set up yet. Run the setup file I sent you in Supabase, then reload this page."); }); }, []);
  const needle = q.trim().toLowerCase();
  const shown = (rows || []).filter((r) => !needle || r.email.includes(needle) || (r.last_resource || "").toLowerCase().includes(needle));
  const totalVisits = (rows || []).reduce((n, r) => n + (r.visits || 0), 0);
  const when = (t) => t ? new Date(t).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  async function remove(email) {
    try { await deleteFreeResourceEmail(email); setRows((p) => p.filter((r) => r.email !== email)); } catch (e) { console.error("deleteFreeResourceEmail failed", e); setError("Couldn't remove that email. Try again."); }
    setConfirmEmail(null);
  }
  return (
    <>
      <SectionHeader eyebrow="Free resources" title="Your Email List" action={rows?.length > 0 && <DownloadButton title="Download your email list" file="email-list" scopes={[{ label: needle ? "Search results" : "Everyone", rows: shown }, ...(needle ? [{ label: "Everyone", rows }] : [])]}
        columns={[{ key: "email", label: "Email", get: (r) => r.email }, { key: "visits", label: "Visits", get: (r) => r.visits }, { key: "last", label: "Last resource", get: (r) => r.last_resource || "" }, { key: "all", label: "All resources", get: (r) => (r.resources || []).join("; ") }, { key: "first_seen", label: "First visit", get: (r) => String(r.first_seen || "").slice(0, 10) }, { key: "last_seen", label: "Last visit", get: (r) => String(r.last_seen || "").slice(0, 10) }]}
        presets={[{ label: "Emails only", keys: ["email"] }, { label: "Email and last resource", keys: ["email", "last"] }, { label: "Everything", keys: ["email", "visits", "last", "all", "first_seen", "last_seen"] }]} />} />
      {error && <div className="card rounded-2xl p-6 text-[14px]" style={{ color: "var(--bad)" }}>{error}</div>}
      {!error && rows == null && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div>}
      {rows && (
        <>
          <div className="flex items-center gap-3 flex-wrap mb-5">
            <div className="card rounded-xl px-5 py-3"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>People</div><div className="f-display text-[24px]" style={{ fontWeight: 600 }}>{rows.length}</div></div>
            <div className="card rounded-xl px-5 py-3"><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>Total visits</div><div className="f-display text-[24px]" style={{ fontWeight: 600 }}>{totalVisits}</div></div>
            <SearchBox value={q} onChange={setQ} placeholder="Search an email or resource" />
          </div>
          {shown.length === 0 && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>{needle ? "No matches." : "No emails yet. They'll appear here as people take your free resources."}</div>}
          <div className="flex flex-col gap-2">{shown.map((r) => (
            <div key={r.email} className="card rounded-xl px-5 py-4 flex items-start justify-between gap-4 flex-wrap">
              <div className="min-w-0" style={{ flex: "1 1 260px" }}>
                <div className="text-[15px]" style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{r.email}</div>
                <div className="text-[12px] mt-1" style={{ color: "var(--mut)" }}>Last took: {r.last_resource || "—"}</div>
                <div className="text-[11.5px] mt-0.5" style={{ color: "var(--mut2)" }}>First {when(r.first_seen)} · Last {when(r.last_seen)}</div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-center"><div className="f-display text-[24px] leading-none" style={{ fontWeight: 600, color: "var(--accent)" }}>{r.visits}</div><div className="f-code text-[9px] mt-1" style={{ color: "var(--mut2)" }}>{r.visits === 1 ? "Visit" : "Visits"}</div></div>
                <div className="flex flex-col items-end gap-1"><button onClick={() => sendThanks(r)} className="f-label text-[11px] px-3 py-1.5 rounded-full" style={{ background: thanksArm === r.email ? "var(--fill)" : "var(--tint)", color: thanksArm === r.email ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{thanksArm === r.email ? "Sure? Click to send" : "Send thank-you"}</button>{thanksMsg[r.email] && <span className="text-[11.5px]" style={{ color: thanksMsg[r.email] === "Sent ✓" ? "var(--good)" : "var(--bad)", maxWidth: 200, textAlign: "right" }}>{thanksMsg[r.email]}</span>}</div>
                {confirmEmail === r.email ? <div className="flex items-center gap-2 text-[12px]"><span style={{ color: "var(--bad)" }}>Remove?</span><button onClick={() => remove(r.email)} className="f-label" style={{ color: "var(--bad)", fontWeight: 600 }}>Yes</button><button onClick={() => setConfirmEmail(null)} style={{ color: "var(--mut2)" }}>No</button></div> : <button onClick={() => setConfirmEmail(r.email)} aria-label={`Remove ${r.email}`}><Trash2 size={15} color="var(--bad)" /></button>}
              </div>
            </div>
          ))}</div>
        </>
      )}
    </>
  );
}
export function AdminChatTab({ students, directThreads, setDirectThreads, notifSeen = [], onMarkSeen }) {
  const [activeId, setActiveId] = useState(null); const [msg, setMsg] = useState("");
  const key = activeId ? pairKey("admin", activeId) : null; const thread = key ? (directThreads[key] || []) : [];
  // Same ids the notification bell uses for each message, so a message
  // counts as read once it's been seen in either place -- and the "read"
  // state survives a reload because it rides on the existing seen list.
  const chatIds = (threadKey) => (directThreads[threadKey] || []).flatMap((m, i) => m.from !== "admin" ? [`chat-${threadKey}-${i}`] : []);
  const unreadFor = (sid) => chatIds(pairKey("admin", sid)).filter((id) => !notifSeen.includes(id)).length;
  // Opening a conversation (or a new message landing while it's open)
  // marks it read.
  useEffect(() => {
    if (!key || !onMarkSeen) return;
    const ids = chatIds(key).filter((id) => !notifSeen.includes(id));
    if (ids.length) onMarkSeen((prev) => [...new Set([...prev, ...ids])]);
  }, [key, thread.length]);
  function send() { if (!msg.trim() || !key) return; setDirectThreads((p) => ({ ...p, [key]: [...(p[key] || []), { from: "admin", text: msg, at: Date.now() }] })); setMsg(""); }
  return (
    <>
      <SectionHeader eyebrow="Talk to students" title="Chat" />
      <ChatLayout
        people={students.map((s) => ({ id: s.id, name: s.name, email: s.email, unread: activeId === s.id ? 0 : unreadFor(s.id) }))}
        activeId={activeId} mobileOpen={!!activeId} onSelect={setActiveId} onBack={() => setActiveId(null)}
        messages={thread.map((m) => ({ mine: m.from === "admin", text: m.text, at: m.at }))}
        msg={msg} setMsg={setMsg} onSend={send} placeholder="Reply…"
        noMessagesText="No messages yet." pickText="Select a conversation to open it."
      />
    </>
  );
}
export function AdminCommunityTab({ community, setCommunity, students, cohorts }) {
  const [cohortId, setCohortId] = useState("all");
  const scopedStudents = cohortId === "all" ? students : students.filter((s) => inCohort(s, cohortId));
  return (
    <>
      <div className="flex items-center gap-2 mb-4"><span className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>Viewing</span><SelectF value={cohortId} onChange={(e) => setCohortId(e.target.value)} options={[{ value: "all", label: "All cohorts" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} /></div>
      <CommunityPanel community={community} setCommunity={setCommunity} authorName="Fidelia" allStudents={scopedStudents} cohortId={cohortId} />
    </>
  );
}
export function AdminNoticeTab({ notices, setNotices, cohorts, students, courses = [] }) {
  const [noticeMsg, setNoticeMsg] = useState(""); const [cohortId, setCohortId] = useState("all"); const [courseId, setCourseId] = useState("all"); const [openSeenId, setOpenSeenId] = useState(null);
  const [emailThem, setEmailThem] = useState(true); const [posted, setPosted] = useState("");
  const [noticeKey, setNoticeKey] = useState(0); // remounts the editor so it is empty after posting
  // A cohort only offers the courses it runs, so the two can't be set to a
  // combination nobody is in.
  const activeCohort = cohorts.find((c) => c.id === cohortId);
  const courseOptions = activeCohort ? courses.filter((c) => (activeCohort.courseIds || []).includes(c.id)) : courses;
  const audience = students.filter((s) => noticeReaches({ cohortId, courseId }, s));
  const courseTitle = (id) => courses.find((c) => c.id === id)?.title;
  function post() {
    if (!noticePlain(noticeMsg)) return;
    const n = { id: "n" + Date.now(), text: noticeMsg.trim(), cohortId, courseId, postedAt: Date.now(), seenBy: [] };
    setNotices((p) => [...p, n]);
    if (emailThem) audience.forEach((s) => { if (s.email) sendNoticeEmail({ email: s.email, name: s.name, noticeText: noticePlain(n.text), courseName: courseId === "all" ? undefined : courseTitle(courseId) }); });
    setPosted(`Posted to ${audience.length} student${audience.length === 1 ? "" : "s"}${emailThem ? " and emailed" : ""}.`);
    setTimeout(() => setPosted(""), 4000);
    setNoticeMsg(""); setNoticeKey((k) => k + 1);
  }
  const label = (a) => `${a.cohortId === "all" || !a.cohortId ? "All cohorts" : (cohorts.find((c) => c.id === a.cohortId)?.name || "Cohort")} · ${!a.courseId || a.courseId === "all" ? "All courses" : sent((courseTitle(a.courseId) || "Course"))}`;
  return (
    <>
      <SectionHeader eyebrow="One-way broadcast" title="Notice Board" />
      <div className="card rounded-2xl p-6">
        <div className="f-label text-[10px] mb-2" style={{ color: "var(--mut2)" }}>Who should see this</div>
        <div className="flex gap-2 mb-3 flex-wrap">
          <SelectF value={cohortId} onChange={(e) => { setCohortId(e.target.value); setCourseId("all"); }} options={[{ value: "all", label: "All cohorts" }, ...cohorts.map((c) => ({ value: c.id, label: c.name }))]} />
          <SelectF value={courseOptions.some((c) => c.id === courseId) ? courseId : "all"} onChange={(e) => setCourseId(e.target.value)} options={[{ value: "all", label: "All courses" }, ...courseOptions.map((c) => ({ value: c.id, label: c.title }))]} />
        </div>
        <div className="text-[12.5px] mb-3" style={{ color: "var(--mut)" }}>This will reach <strong>{audience.length}</strong> student{audience.length === 1 ? "" : "s"}.</div>
        <div className="mb-3"><RichTextEditor key={noticeKey} value={noticeMsg} onChange={setNoticeMsg} minRows={4} fonts /></div>
        <div className="flex items-center gap-4 mb-5 flex-wrap">
          <button onClick={post} disabled={!noticePlain(noticeMsg)} className="btn-primary rounded-lg px-6 py-2.5 text-[14px] shrink-0 disabled:opacity-40">Post</button>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer" style={{ color: "var(--ink2)" }}><input type="checkbox" checked={emailThem} onChange={(e) => setEmailThem(e.target.checked)} /> Also email them</label>
          {emailThem && audience.length > 30 && <span className="text-[12px]" style={{ color: "var(--warn)" }}>That's {audience.length} emails — the free email plan allows about 100 a day.</span>}
          {posted && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>{posted}</span>}
        </div>
        <div className="flex flex-col gap-3">{[...notices].reverse().map((a) => {
          const seenStudents = (a.seenBy || []).map((sid) => students.find((s) => s.id === sid)).filter(Boolean);
          return (
            <div key={a.id} className="rounded-xl p-4 text-[15px]" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
              <RichText html={noticeHtml(a.text)} className="rich-content" style={{ overflowWrap: "anywhere" }} />
              <div className="flex items-center justify-between mt-2 gap-3 flex-wrap">
                <div className="f-code text-[9px]" style={{ color: "var(--mut2)" }}>{label(a)}{a.postedAt ? ` · ${formatDateTime(a.postedAt)}` : ""}</div>
                <button onClick={() => setOpenSeenId(openSeenId === a.id ? null : a.id)} className="f-label text-[10px] accent-text flex items-center gap-1"><Eye size={11} /> {seenStudents.length} seen</button>
              </div>
              {openSeenId === a.id && (
                <div className="mt-3 pt-3 flex flex-wrap gap-2" style={{ borderTop: "1px dashed var(--line)" }}>
                  {seenStudents.length === 0 ? <span className="text-[12px]" style={{ color: "var(--mut2)" }}>No one yet.</span> : seenStudents.map((s) => <span key={s.id} className="f-code text-[10px] px-2 py-1 rounded-full tint-badge">{s.name}</span>)}
                </div>
              )}
            </div>
          );
        })}</div>
      </div>
    </>
  );
}
// Its own screen, not a row that expands in place -- one template at a
// time, same "click in, click Back" pattern as every other detail view in
// the app, instead of nine editors all capable of being open on one long
// page. Only the headline + message are ever edited here; the access-code
// box and any button stay fixed (see `extra` in api/send-email.js) so
// rewriting the words can't delete the thing that actually shows the code
// or actually links anywhere.
function EmailTemplateEditor({ def, custom, onToggleCopy, onSave, onReset, onBack }) {
  const starter = EMAIL_STARTERS[def.key];
  // Starts from the token version ("{{name}}"), never a rendered example --
  // loading rendered sample text here was the actual bug: hitting Save on
  // an untouched template would have permanently baked in whichever sample
  // name/course happened to be shown, instead of a placeholder that fills
  // in correctly for every real student afterward.
  const [subject, setSubject] = useState(custom?.subject || starter.subject);
  const [body, setBody] = useState(custom?.body || starter.body);
  const [muted, setMuted] = useState(!!custom?.muted);
  // Files shown as download buttons at the bottom of this email (e.g. the handbook).
  const [files, setFiles] = useState(custom?.files || []);
  const [fileBusy, setFileBusy] = useState(false); const [fileError, setFileError] = useState("");
  const fileInputRef = useRef(null);
  async function addFile(f) {
    if (!f) return;
    setFileBusy(true); setFileError("");
    try { const url = await uploadFile(f); setFiles((p) => [...p, { name: f.name, url }]); }
    catch (e) { console.error("email file upload failed", e); setFileError("That file didn't upload — check your connection (or its size) and try again."); }
    finally { setFileBusy(false); }
  }
  const editorRef = useRef(null);
  const subjectRef = useRef(null);
  // Which box last had the cursor -- a token has to land wherever she was
  // actually typing, subject or message, not always the message box
  // regardless of where she clicked.
  const lastFocus = useRef("body");
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  // Inserts right where the cursor was, not just at the end -- so a token
  // can be dropped into the middle of a sentence she's already written, in
  // whichever box she was last in.
  function insertToken(token) {
    const tag = `{{${token}}}`;
    if (lastFocus.current === "subject" && subjectRef.current) {
      const el = subjectRef.current;
      const start = el.selectionStart ?? subject.length, end = el.selectionEnd ?? subject.length;
      const next = subject.slice(0, start) + tag + subject.slice(end);
      setSubject(next);
      requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = start + tag.length; });
      return;
    }
    if (!editorRef.current) { setBody((b) => b + tag); return; }
    editorRef.current.chain().focus().insertContent(tag).run();
  }
  const copy = custom?.copyMe ? { copyMe: true } : {};
  function save() { onSave(def.key, { subject, body, muted, ...copy, ...(files.length && { files }) }); onBack(); }
  function reset() { onReset(def.key); setSubject(starter.subject); setBody(starter.body); }
  // Takes effect immediately, separate from Save -- pausing shouldn't
  // accidentally also commit whatever she's mid-typing in the boxes, and
  // she shouldn't have to remember to click Save just to pause something.
  // It writes back whatever wording is already saved (or the default, if
  // she's never customized this one), untouched.
  function toggleMute() {
    const next = !muted;
    setMuted(next);
    onSave(def.key, { subject: custom?.subject || starter.subject, body: custom?.body || starter.body, muted: next, ...copy, ...(custom?.files?.length && { files: custom.files }) });
  }
  return (
    <div className="card rounded-2xl p-8 max-w-[640px]">
      <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-5" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to all templates</button>
      <div className="f-display text-[19px] mb-1" style={{ fontWeight: 600 }}>{def.label}</div>
      <div className="f-code text-[10px] mb-5" style={{ color: "var(--mut2)" }}>To {sent(def.to)} · {custom?.subject ? "Custom wording" : "Default wording"}{muted ? " · PAUSED" : ""}</div>
      <div className="flex items-center justify-between rounded-lg px-4 py-3 mb-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
        <div><div className="text-[13.5px]" style={{ fontWeight: 600 }}>{muted ? "Paused — this email won't send" : "Active — sends normally"}</div><div className="text-[12px]" style={{ color: "var(--mut)" }}>Turn off anytime without losing your wording. Turn back on and it works exactly as before.</div></div>
        <button onClick={toggleMute} className="rounded-full shrink-0" style={{ width: 40, height: 23, background: !muted ? "var(--good-fill)" : "var(--line)", position: "relative", transition: "background .15s" }}>
          <span style={{ position: "absolute", top: 2, left: !muted ? 19 : 2, width: 19, height: 19, borderRadius: "50%", background: "var(--card)", transition: "left .15s" }} />
        </button>
      </div>
      {toStudent(def) && <div className="rounded-lg px-4 py-1 mb-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}><CopyMeBox checked={!!custom?.copyMe} onChange={(on) => onToggleCopy(def.key, on)} /></div>}
      <div className="flex flex-col gap-3">
        <label className="block">
          <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Subject line</div>
          <input ref={subjectRef} className="input-field rounded-lg px-3.5 py-2.5 w-full" value={subject} onFocus={() => { lastFocus.current = "subject"; }} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <div>
          <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Message</div>
          <div onFocus={() => { lastFocus.current = "body"; }}>
            <RichTextEditor value={body} onChange={setBody} onEditorReady={(ed) => { editorRef.current = ed; }} minRows={6} fonts />
          </div>
        </div>
        <div>
          <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Files to include (optional)</div>
          <div className="text-[12px] mb-2" style={{ color: "var(--mut2)" }}>Each file you add shows as a download button at the bottom of this email — handy for your handbook. Works for every template.</div>
          {files.map((f, i) => <div key={i} className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2 mb-1.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}><span className="text-[13px] min-w-0" style={{ overflowWrap: "anywhere", fontWeight: 600 }}>{f.name}</span><button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-[12px] shrink-0" style={{ color: "var(--bad)" }}>Remove</button></div>)}
          <button type="button" disabled={fileBusy} onClick={() => fileInputRef.current?.click()} className="btn-soft rounded-lg px-4 py-2 text-[13px]">{fileBusy ? "Uploading…" : "+ Add a file"}</button>
          <input ref={fileInputRef} type="file" style={{ display: "none" }} onChange={(e) => { addFile(e.target.files?.[0]); e.target.value = ""; }} />
          {fileError && <div className="text-[12.5px] mt-1.5" style={{ color: "var(--bad)" }}>{fileError}</div>}
          {files.length > 0 && <div className="text-[12px] mt-1.5" style={{ color: "var(--mut)" }}>Press <strong>Save</strong> below to keep these.</div>}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px]" style={{ color: "var(--mut2)" }}>Click to insert — lands in whichever box you clicked into last:</span>
          {def.vars.map((v) => <button key={v} onClick={() => insertToken(v)} className="f-code text-[11px] px-2.5 py-1 rounded-full" style={{ background: "var(--tint)", color: "var(--mut)" }}>{VAR_LABELS[v] || v}</button>)}
        </div>
        <div>
          <div className="f-label text-[11px] mb-1.5" style={{ color: "var(--mut)" }}>Preview — what a real student would see (using an example)</div>
          <div className="rounded-lg px-3.5 py-3" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
            <div className="text-[13px] mb-2" style={{ color: "var(--mut)" }}><strong style={{ color: "var(--ink)" }}>Subject:</strong> {fillTemplatePlain(subject, SAMPLE_VARS)}</div>
            <RichText html={fillTemplate(body, SAMPLE_VARS)} className="rich-content text-[14px]" />
            {files.length > 0 && <div className="mt-3 text-[13px]" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}><strong>Files for you:</strong>{files.map((f, i) => <div key={i} className="accent-text">⬇ {f.name}</div>)}</div>}
          </div>
        </div>
        <div className="flex items-center gap-3 mt-1">
          <button onClick={save} className="btn-primary rounded-lg px-5 py-2.5 text-[13px]">Save</button>
          {custom?.subject && <button onClick={reset} className="text-[13px]" style={{ color: "var(--bad)" }}>Reset to default wording</button>}
        </div>
      </div>
    </div>
  );
}
// Emails that go to someone else can also send her a copy. Off unless she ticks it,
// because every copy counts towards the daily email limit.
const toStudent = (def) => def.to === "student" || def.to === "visitor";
function CopyMeBox({ checked, onChange }) {
  return <label className="flex items-center gap-2.5 text-[13.5px] w-full cursor-pointer" style={{ minHeight: 44 }}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0 }} /> Send me a copy of this email too</label>;
}
function EmailTemplatesSection({ brand, onEditKey, onToggleCopy }) {
  const templates = brand.emailTemplates || {};
  return (
    <div className="card rounded-2xl p-8 max-w-[560px] mt-6">
      <div className="f-label text-[12px] mb-1" style={{ color: "var(--mut)" }}>Email templates</div>
      <div className="text-[12px] mb-4" style={{ color: "var(--mut2)" }}>What students (and you) actually receive by email. Edit the wording any time — the access code box and buttons stay put, only the words around them change. Emails go straight to the student unless you tick the box for a copy. Each copy uses one of your daily emails.</div>
      <div className="flex flex-col gap-2.5">
        {EMAIL_TEMPLATE_KEYS.map((def) => (
          <div key={def.key} className="rounded-lg px-4 py-3 flex items-center justify-between gap-3 flex-wrap" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
            <div>
              <div className="flex items-center gap-2"><div className="text-[13.5px]" style={{ fontWeight: 600 }}>{def.label}</div>{templates[def.key]?.muted && <span className="f-code text-[9px] px-2 py-0.5 rounded-full" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>Paused</span>}</div>
              <div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>To {sent(def.to)} · {templates[def.key]?.subject ? "Custom wording" : "Default wording"}</div>
            </div>
            <button onClick={() => onEditKey(def.key)} className="f-label text-[11px] accent-text" style={{ fontWeight: 600, minHeight: 44 }}>Edit</button>
            {toStudent(def) && <CopyMeBox checked={!!templates[def.key]?.copyMe} onChange={(on) => onToggleCopy(def.key, on)} />}
          </div>
        ))}
      </div>
    </div>
  );
}
export function BrandingTab({ brand, setBrand }) {
  const [editingIdCard, setEditingIdCard] = useState(false);
  // Its own screen while active -- replaces the whole Branding page rather
  // than sitting at the bottom of it, so editing one template never means
  // scrolling past the logo/colors/contact cards to get to it or back.
  const [editingEmailKey, setEditingEmailKey] = useState(null);
  const swatches = [{ n: "Deep sky", v: "#1C6FA0" }, { n: "Slate teal", v: "#2E7D6B" }, { n: "FJ violet", v: "#54408F" }, { n: "Burgundy", v: "#7A2E3B" }, { n: "Forest", v: "#2F5233" }, { n: "Amber", v: "#B8752E" }, { n: "Charcoal blue", v: "#2C3E50" }, { n: "Rose", v: "#A65065" }, { n: "Ink violet", v: "#4B3F72" }, { n: "Clay", v: "#9C5A3C" }];
  // Touches only the copy choice -- her wording (or the default) stays exactly as it is.
  const toggleCopy = (key, on) => setBrand((b) => {
    const t = { ...(b.emailTemplates?.[key] || {}) };
    if (on) t.copyMe = true; else delete t.copyMe;
    const next = { ...b.emailTemplates, [key]: t };
    if (!Object.keys(t).length) delete next[key];
    return { ...b, emailTemplates: next };
  });
  function saveIdCardTemplate(t) { setBrand((b) => ({ ...b, idCardTemplate: t })); setEditingIdCard(false); }
  if (editingEmailKey) {
    const def = EMAIL_TEMPLATE_KEYS.find((d) => d.key === editingEmailKey);
    return (
      <EmailTemplateEditor
        def={def}
        custom={(brand.emailTemplates || {})[editingEmailKey]}
        onToggleCopy={toggleCopy}
        onSave={(key, t) => setBrand((b) => ({ ...b, emailTemplates: { ...b.emailTemplates, [key]: t } }))}
        onReset={(key) => setBrand((b) => {
          // Clears only the wording -- whether it's paused is a separate
          // choice and resetting the words shouldn't silently also
          // unpause it.
          const existing = b.emailTemplates?.[key];
          const keep = { ...(existing?.muted && { muted: true }), ...(existing?.copyMe && { copyMe: true }), ...(existing?.files?.length && { files: existing.files }) };
          const next = { ...b.emailTemplates, [key]: Object.keys(keep).length ? keep : undefined };
          if (!next[key]) delete next[key];
          return { ...b, emailTemplates: next };
        })}
        onBack={() => setEditingEmailKey(null)}
      />
    );
  }
  return (
    <>
      <SectionHeader eyebrow="White-label" title="Branding" />
      <div className="card rounded-2xl p-8 max-w-[560px]"><Field label="Platform name" value={brand.name} onChange={(e) => setBrand((b) => ({ ...b, name: e.target.value }))} /><div className="mt-6"><div className="f-label text-[12px] mb-3" style={{ color: "#71675A" }}>Accent colour</div><div className="flex items-center gap-3 flex-wrap">{swatches.map((s) => <button key={s.v} title={s.n} onClick={() => setBrand((b) => ({ ...b, accent: s.v }))} className="rounded-full flex items-center justify-center" style={{ width: 40, height: 40, background: s.v, border: brand.accent === s.v ? "3px solid #262019" : "3px solid transparent" }}>{brand.accent === s.v && <Check size={16} color="#FAF6EC" />}</button>)}<input type="color" value={brand.accent} onChange={(e) => setBrand((b) => ({ ...b, accent: e.target.value }))} style={{ width: 40, height: 40, border: "none", background: "none", cursor: "pointer" }} /></div></div></div>
      <div className="card rounded-2xl p-8 max-w-[560px] mt-6">
        <div className="f-label text-[12px] mb-4" style={{ color: "var(--mut)" }}>Contact links — shown on the public site footer and "Still have questions?" section</div>
        <div className="flex flex-col gap-4">
          <Field label="Contact email" value={brand.email} onChange={(e) => setBrand((b) => ({ ...b, email: e.target.value }))} placeholder="you@example.com" />
          <Field label="WhatsApp number (digits only, country code, no + or spaces)" value={brand.whatsapp} onChange={(e) => setBrand((b) => ({ ...b, whatsapp: e.target.value.replace(/[^0-9]/g, "") }))} placeholder="2348135793935" />
          <Field label="Instagram (handle or link)" value={brand.instagram} onChange={(e) => setBrand((b) => ({ ...b, instagram: handleFrom(e.target.value) }))} placeholder="yourhandle — or paste your full Instagram link" />
          <Field label="Twitter / X (handle or link)" value={brand.twitter} onChange={(e) => setBrand((b) => ({ ...b, twitter: handleFrom(e.target.value) }))} placeholder="yourhandle — or paste your full X / Twitter link" />
          <Field label="LinkedIn page link (paste the full address — used in your emails)" value={brand.linkedin || ""} onChange={(e) => setBrand((b) => ({ ...b, linkedin: e.target.value }))} placeholder="linkedin.com/in/yourname" />
        </div>
      </div>
      <div className="card rounded-2xl p-8 max-w-[560px] mt-6">
        <div className="f-label text-[12px] mb-1" style={{ color: "var(--mut)" }}>Payment details</div>
        <div className="text-[12px] mb-4" style={{ color: "var(--mut2)" }}>Shown to an applicant once you mark them reviewed — your account details, exactly as you type them here.</div>
        <TextArea label="Bank name, account number, account name — whatever you want them to see" value={brand.paymentDetails || ""} onChange={(e) => setBrand((b) => ({ ...b, paymentDetails: e.target.value }))} placeholder={"GTBank\n0123456789\nFJ Room Ltd"} rows={4} />
      </div>
      <div className="card rounded-2xl p-8 max-w-[560px] mt-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div><div className="f-label text-[12px] mb-1" style={{ color: "var(--mut)" }}>Student ID card</div><div className="text-[13px]" style={{ color: "var(--mut)" }}>{brand.idCardTemplate ? "Template set — students generate their own card from inside each course." : "No template yet — upload one so students can generate their ID card."}</div></div>
          <button onClick={() => setEditingIdCard((s) => !s)} className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600 }}>{brand.idCardTemplate ? "Edit template" : "Set up template"}</button>
        </div>
        {editingIdCard && <div className="mt-5"><IdCardTemplateEditor template={brand.idCardTemplate} onSave={saveIdCardTemplate} onClose={() => setEditingIdCard(false)} /></div>}
      </div>
      <EmailTemplatesSection onToggleCopy={toggleCopy} brand={brand} onEditKey={setEditingEmailKey} />
    </>
  );
}
export function AdminProfileTab({ adminProfile, setAdminProfile }) {
  const [name, setName] = useState(adminProfile.name); const [photo, setPhoto] = useState(adminProfile.photo); const [bio, setBio] = useState(adminProfile.bio || "");
  const [saved, setSaved] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  // Opening this tab before the saved profile finished loading used to
  // freeze the empty defaults into these fields -- one Save from there
  // wiped the real photo and bio. Follow the loaded profile until she
  // actually starts editing.
  const dirty = useRef(false);
  useEffect(() => { if (dirty.current) return; setName(adminProfile.name); setPhoto(adminProfile.photo); setBio(adminProfile.bio || ""); }, [adminProfile]);
  async function onPhotoPick(e) { const f = e.target.files?.[0]; if (!f) return; dirty.current = true; setPhotoBusy(true); try { setPhoto(await prepareImage(f, { maxDim: 800 })); } finally { setPhotoBusy(false); } }
  function save() { setAdminProfile((p) => ({ ...p, name, photo, bio })); dirty.current = false; setSaved(true); setTimeout(() => setSaved(false), 2000); }
  function copySignupLink() {
    copyText(window.location.origin).then((ok) => { if (!ok) return; setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); });
  }
  return (
    <>
      <SectionHeader eyebrow="Your profile" title="My Profile" />
      <div className="card rounded-2xl p-6 max-w-[520px] mb-6">
        <div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Your sign-up link</div>
        <div className="text-[13px] mb-4" style={{ color: "var(--mut)" }}>Share this with anyone applying to a course — it opens your site, where they sign up and apply themselves.</div>
        <div className="flex items-center justify-between gap-3 rounded-lg px-4 py-3 flex-wrap" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          <span className="text-[13px] f-code" style={{ color: "var(--accent)", fontWeight: 600, wordBreak: "break-all" }}>{window.location.origin}</span>
          <button onClick={copySignupLink} className="btn-soft rounded-full px-4 py-2 text-[12px] shrink-0" style={{ fontWeight: 600 }}>{linkCopied ? "Copied!" : "Copy link"}</button>
        </div>
      </div>
      <div className="card rounded-2xl p-8 max-w-[520px]">
        <div className="flex items-center gap-5 mb-6"><div className="rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ width: 76, height: 76, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>{photo ? <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <UserCircle size={34} color="var(--accent)" />}</div><label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer" style={{ fontWeight: 600 }}>Change photo<input type="file" accept="image/*" onChange={onPhotoPick} style={{ display: "none" }} /></label></div>
        <Field label="Name" value={name} onChange={(e) => { dirty.current = true; setName(e.target.value); }} />
        <div className="mt-4"><TextArea label="Bio (shown on your landing page)" value={bio} onChange={(e) => { dirty.current = true; setBio(e.target.value); }} /></div>
        <div className="flex items-center gap-3 mt-4"><button onClick={save} disabled={photoBusy} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">{photoBusy ? "Uploading photo…" : "Save profile"}</button>{saved && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>Saved.</span>}</div>
      </div>
      <div className="max-w-[520px]"><ChangePasswordCard email={ADMIN_EMAIL} /></div>
    </>
  );
}
export function GradebookTab({ students, courses, cohorts, tasks }) {
  const [find, setFind] = useState("");
  const [cohortFilter, setCohortFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const scopedStudents = cohortFilter === "all" ? students : students.filter((s) => inCohort(s, cohortFilter));
  // Same courseEligibility the Certificates tab uses -- so a student held
  // back there (certificateHeld) never shows as eligible here either; the
  // two screens always agree on who's actually cleared to get a certificate.
  const rows = scopedStudents.filter((s) => finds(find, [s.name, s.email, s.studentId])).flatMap((s) => s.enrollments.filter((e) => !codeNotUsed(e) && (courseFilter === "all" || e.courseId === courseFilter) && (cohortFilter === "all" || enrolCohort(s, e) === cohortFilter)).map((e) => {
    const c = courses.find((x) => x.id === e.courseId);
    const elig = c ? courseEligibility(tasks, c, e, s.id) : { eligible: false, coursePct: 0, capstone: capstoneStatus(tasks, e.courseId, s.id) };
    return { email: s.email, studentId: s.studentId, cohort: cohortName(cohorts, enrolCohort(s, e)), score: (() => { const v = tasks.filter((t) => t.courseId === e.courseId).map((t) => t.submissions?.[s.id]).filter((x) => x && x.score != null).map((x) => Number(x.score)); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : ""; })(), student: s.name, course: c?.title, coursePct: elig.coursePct, capstone: elig.capstone, eligible: elig.eligible };
  }));
  return (
    <>
      <SectionHeader eyebrow="Accumulated scores" title="Gradebook" action={<DownloadButton title="Download results" file="results" scopes={[{ label: "Shown now", rows }]}
        columns={[{ key: "name", label: "Name", get: (r) => String(r.student || "").trim() }, { key: "email", label: "Email", get: (r) => r.email }, { key: "id", label: "Student ID", get: (r) => r.studentId }, { key: "cohort", label: "Cohort", get: (r) => r.cohort }, { key: "course", label: "Course", get: (r) => r.course || "" }, { key: "score", label: "Average task score", get: (r) => r.score }, { key: "progress", label: "Course progress", get: (r) => `${r.coursePct}%` }, { key: "capstone", label: "Capstone", get: (r) => r.capstone?.label === "—" ? "" : r.capstone?.label }, { key: "eligible", label: "Certificate", get: (r) => r.eligible ? "Eligible" : "Not yet" }]}
        presets={[{ label: "Name and score", keys: ["name", "course", "score"] }, { label: "Name, course and progress", keys: ["name", "course", "progress"] }, { label: "Everything", keys: ["name", "email", "id", "cohort", "course", "score", "progress", "capstone", "eligible"] }]} />} />
      <SearchBox className="mb-4" value={find} onChange={setFind} placeholder="Search a name or email" />
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <button onClick={() => setCohortFilter("all")} className="f-label text-[11px] px-3.5 py-1.5 rounded-full" style={{ background: cohortFilter === "all" ? "var(--fill)" : "var(--tint)", color: cohortFilter === "all" ? "#FAF6EC" : "var(--mut)" }}>All cohorts</button>
        {cohorts.map((co) => <button key={co.id} onClick={() => setCohortFilter(co.id)} className="f-label text-[11px] px-3.5 py-1.5 rounded-full" style={{ background: cohortFilter === co.id ? "var(--fill)" : "var(--tint)", color: cohortFilter === co.id ? "#FAF6EC" : "var(--mut)" }}>{co.name}</button>)}
        <SelectF value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} options={[{ value: "all", label: "All courses" }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
      </div>
      <div className="card rounded-2xl overflow-hidden">
        <div className="md:hidden">{rows.map((r, i) => (
          <div key={i} className="px-5 py-4" style={{ borderTop: i ? "1px solid var(--tint)" : "none" }}>
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="text-[15px]" style={{ fontWeight: 600 }}>{r.student}</div><div className="text-[13px]" style={{ color: "var(--mut)" }}>{r.course}</div></div>{r.eligible ? <span className="f-code text-[10px] px-2.5 py-1 rounded-full shrink-0" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Eligible</span> : <span className="f-code text-[10px] px-2.5 py-1 rounded-full shrink-0" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>Ineligible</span>}</div>
            <div className="flex gap-6 mt-3 text-[13px]"><div><div className="f-label text-[10px]" style={{ color: "var(--mut2)" }}>Course progress</div><div style={{ fontWeight: 600 }}>{r.coursePct}%</div></div><div><div className="f-label text-[10px]" style={{ color: "var(--mut2)" }}>Capstone</div><div style={{ fontWeight: 600 }}>{r.capstone.label}</div></div></div>
          </div>
        ))}</div>
        <div className="hidden md:block overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-5 px-6 py-3 f-label text-[11px]" style={{ background: "var(--tint)", color: "var(--mut)" }}><div>Student</div><div>Course</div><div>Course progress</div><div>Capstone</div><div>Eligibility</div></div>
            {rows.map((r, i) => <div key={i} className="grid grid-cols-5 px-6 py-4 items-center text-[14px]" style={{ borderTop: "1px solid var(--tint)" }}><div style={{ fontWeight: 600 }}>{r.student}</div><div>{r.course}</div><div>{r.coursePct}%</div><div>{r.capstone.label}</div><div>{r.eligible ? <span className="f-code text-[10px] px-2.5 py-1 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Eligible</span> : <span className="f-code text-[10px] px-2.5 py-1 rounded-full" style={{ background: "var(--bad-bg)", color: "var(--bad)", fontWeight: 600 }}>Ineligible</span>}</div></div>)}
          </div>
        </div>
        {rows.length === 0 && <div className="px-6 py-8 text-[13px]" style={{ color: "var(--mut2)" }}>{find.trim() ? `Nobody found for "${find.trim()}".` : "Nobody here has used their access code yet."}</div>}
      </div>
    </>
  );
}

// Owner-only (matches the RLS policies on team_members/team_activity) --
// AdminDashboard never shows this tab to a team member at all, regardless
// of their toggles, so there's no server-side check needed here too.
export function TeamTab() {
  const [members, setMembers] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState(""); const [newEmail, setNewEmail] = useState(""); const [newRole, setNewRole] = useState("Intern"); const [newRoleCustom, setNewRoleCustom] = useState("");
  const [addError, setAddError] = useState(""); const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editPermissions, setEditPermissions] = useState([]);
  const [activityId, setActivityId] = useState(null);
  const [activity, setActivity] = useState([]);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => { fetchTeamMembers().then(setMembers).catch((e) => { console.error("fetchTeamMembers failed", e); setMembers([]); }); }, []);

  function copySignupLink() {
    copyText(`${window.location.origin}/?team=1`).then((ok) => { if (!ok) return; setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); });
  }
  async function submitAdd() {
    const roleLabel = newRole === "__custom__" ? newRoleCustom.trim() : newRole;
    if (!newName.trim() || !newEmail.trim() || !roleLabel) return;
    setAdding(true); setAddError("");
    try {
      const saved = await addTeamMember({ name: newName.trim(), email: newEmail.trim().toLowerCase(), roleLabel, permissions: [] });
      setMembers((prev) => [...prev, saved]);
      setNewName(""); setNewEmail(""); setNewRole("Intern"); setNewRoleCustom(""); setShowAdd(false);
    } catch (e) {
      console.error("addTeamMember failed", e);
      setAddError(e.message?.includes("duplicate") ? "That email is already on your team." : "Couldn't add them — check your connection and try again.");
    } finally { setAdding(false); }
  }
  async function removeMember(id) {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    try { await removeTeamMember(id); } catch (e) { console.error("removeTeamMember failed", e); }
  }
  function startEditPermissions(m) { setEditingId(m.id); setEditPermissions(m.permissions || []); setActivityId(null); }
  function togglePermission(id) { setEditPermissions((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]); }
  async function savePermissions() {
    const m = members.find((x) => x.id === editingId);
    try {
      const saved = await updateTeamMember(editingId, { name: m.name, roleLabel: m.roleLabel, permissions: editPermissions });
      setMembers((prev) => prev.map((x) => x.id === editingId ? saved : x));
      setEditingId(null);
    } catch (e) { console.error("updateTeamMember failed", e); }
  }
  async function openActivity(m) {
    setActivityId(m.id); setEditingId(null); setActivity([]);
    try { setActivity(await fetchTeamActivity(m.id)); } catch (e) { console.error("fetchTeamActivity failed", e); }
  }

  if (members === null) return <div className="text-[14px]" style={{ color: "var(--mut2)" }}>Loading…</div>;

  return (
    <>
      <SectionHeader eyebrow="Manage" title="Team" action={<button onClick={() => setShowAdd((s) => !s)} className="btn-primary rounded-full px-5 py-2.5 text-[14px] flex items-center gap-1.5"><Plus size={16} /> Add team member</button>} />
      <div className="card rounded-2xl p-5 mb-6 flex items-center justify-between gap-3 flex-wrap" style={{ background: "color-mix(in srgb, var(--accent) 8%, var(--card))" }}>
        <div><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Sign-up link for your team</div><div className="text-[13px] f-code" style={{ color: "var(--accent)", fontWeight: 600, wordBreak: "break-all" }}>{window.location.origin}/?team=1</div></div>
        <button onClick={copySignupLink} className="btn-soft rounded-full px-4 py-2 text-[12px] shrink-0" style={{ fontWeight: 600 }}>{linkCopied ? "Copied!" : "Copy link"}</button>
      </div>

      {showAdd && (
        <div className="card rounded-2xl p-6 mb-6 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Their full name" />
            <Field label="Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="them@email.com" />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div style={{ maxWidth: 220 }}><SelectF label="Role label" value={newRole} onChange={(e) => setNewRole(e.target.value)} options={[{ value: "Intern", label: "Intern" }, { value: "Co-founder", label: "Co-founder" }, { value: "Content Strategist", label: "Content Strategist" }, { value: "Tech", label: "Tech" }, { value: "Team member", label: "Team member" }, { value: "__custom__", label: "Other (type your own)" }]} /></div>
            {newRole === "__custom__" && <div style={{ maxWidth: 220 }}><Field label="Custom role label" value={newRoleCustom} onChange={(e) => setNewRoleCustom(e.target.value)} placeholder="e.g. Social Media Manager" /></div>}
          </div>
          {addError && <div className="text-[13px]" style={{ color: "var(--bad)" }}>{addError}</div>}
          <button disabled={adding} onClick={submitAdd} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] self-start">{adding ? "Adding…" : "Add to team"}</button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {members.map((m) => (
          <div key={m.id} className="card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ width: 44, height: 44, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>{m.photo ? <img src={m.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <UserCircle size={22} color="var(--accent)" />}</div>
                <div><div className="text-[15px]" style={{ fontWeight: 600 }}>{m.name} <span className="f-code text-[10px] tint-badge px-2 py-0.5 rounded-full ml-1">{m.roleLabel}</span></div><div className="text-[13px] mt-0.5" style={{ color: "var(--mut)" }}>{m.email}</div>{m.bio && <div className="text-[12.5px] mt-1" style={{ color: "var(--mut2)" }}>{m.bio}</div>}</div>
              </div>
              <div className="flex items-center gap-4">
                <button onClick={() => startEditPermissions(m)} className="text-[12.5px]" style={{ color: "var(--accent)", fontWeight: 600 }}>{editingId === m.id ? "Hide" : "Edit access"}</button>
                <button onClick={() => openActivity(m)} className="text-[12.5px]" style={{ color: "var(--accent)", fontWeight: 600 }}>{activityId === m.id ? "Hide" : "Activity"}</button>
                <button onClick={() => removeMember(m.id)} className="text-[12.5px]" style={{ color: "var(--bad)", fontWeight: 600 }}>Remove</button>
              </div>
            </div>
            {editingId === m.id && (
              <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--tint)" }}>
                <div className="flex flex-col">
                  {TEAM_PERMISSION_TABS.map((group) => (
                    <div key={group.group}>
                      <div className="f-label text-[10.5px] mt-3 mb-1" style={{ color: "var(--mut2)" }}>{sent(group.group)}</div>
                      {group.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between py-2" style={{ borderBottom: "1px solid var(--tint)" }}>
                          <span className="text-[13.5px]">{item.label}</span>
                          <button onClick={() => togglePermission(item.id)} className="rounded-full" style={{ width: 38, height: 22, background: editPermissions.includes(item.id) ? "var(--good-fill)" : "var(--line)", position: "relative", transition: "background .15s" }}>
                            <span style={{ position: "absolute", top: 2, left: editPermissions.includes(item.id) ? 18 : 2, width: 18, height: 18, borderRadius: "50%", background: "var(--card)", transition: "left .15s" }} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <button onClick={savePermissions} className="btn-primary rounded-lg px-5 py-2 text-[13px] mt-4">Save access</button>
              </div>
            )}
            {activityId === m.id && (
              <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--tint)" }}>
                {activity.length === 0 && <div className="text-[13px]" style={{ color: "var(--mut2)" }}>No activity yet.</div>}
                <div className="flex flex-col">
                  {activity.map((a) => (
                    <div key={a.id} className="py-2.5" style={{ borderBottom: "1px solid var(--tint)" }}>
                      <div className="text-[13.5px]">{a.action}</div>
                      <div className="text-[11.5px] mt-0.5" style={{ color: "var(--mut2)" }}>{new Date(a.created_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
        {members.length === 0 && !showAdd && <div className="card rounded-2xl p-8 text-center text-[14px]" style={{ color: "var(--mut2)" }}>No teammates yet — click "Add team member" to invite your first one.</div>}
      </div>
    </>
  );
}

// A team member's own account screen -- password change plus their own
// photo/bio (separate from AdminProfileTab, which is the owner's
// public-facing profile and doesn't apply to a teammate).
export function TeamAccountTab({ teamAccess, onUpdate }) {
  const [photo, setPhoto] = useState(teamAccess.photo); const [bio, setBio] = useState(teamAccess.bio || "");
  const [saving, setSaving] = useState(false); const [saved, setSaved] = useState(false);
  async function onPhotoPick(e) { const f = e.target.files?.[0]; if (!f) return; setSaving(true); try { setPhoto(await prepareImage(f, { maxDim: 800 })); } finally { setSaving(false); } }
  async function save() {
    setSaving(true);
    try {
      await updateMyTeamProfile({ photo, bio });
      onUpdate?.({ photo, bio });
      setSaved(true); setTimeout(() => setSaved(false), 2000);
    } catch (e) { console.error("updateMyTeamProfile failed", e); }
    finally { setSaving(false); }
  }
  return (
    <>
      <SectionHeader eyebrow="Your account" title={teamAccess.name} />
      <div className="text-[14px] mb-6" style={{ color: "var(--mut)" }}>Signed in as <strong>{teamAccess.roleLabel}</strong>.</div>
      <div className="card rounded-2xl p-8 max-w-[520px] mb-6">
        <div className="flex items-center gap-5 mb-6"><div className="rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ width: 76, height: 76, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>{photo ? <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <UserCircle size={34} color="var(--accent)" />}</div><label className="btn-soft rounded-full px-4 py-2 text-[13px] cursor-pointer" style={{ fontWeight: 600 }}>Change photo<input type="file" accept="image/*" onChange={onPhotoPick} style={{ display: "none" }} /></label></div>
        <TextArea label="Bio" value={bio} onChange={(e) => setBio(e.target.value)} />
        <div className="flex items-center gap-3 mt-4"><button disabled={saving} onClick={save} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">{saving ? "Saving…" : "Save profile"}</button>{saved && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>Saved.</span>}</div>
      </div>
      <div className="max-w-[520px]"><ChangePasswordCard email={teamAccess.email} /></div>
    </>
  );
}

// Accepts a plain handle, an @handle, or a whole pasted link
// (https://www.instagram.com/name/?hl=en) and keeps just the handle.
function handleFrom(v) {
  return String(v || "").trim().replace(/^https?:\/\/(www\.)?(instagram\.com|twitter\.com|x\.com)\//i, "").replace(/[/?#].*$/, "").replace(/^@/, "");
}
export function AdminDashboard({ onJoinStudents, taskStore, courses, setCourses, students, setStudents, onRemoveStudent, applicants, setApplicants, onRemoveApplicant, onAcceptApplicant, cohorts, setCohorts, tasks, setTasks, resources, onAddResource, onEditResource, onRemoveResource, community, setCommunity, notices, setNotices, directThreads, setDirectThreads, testimonials, setTestimonials, faqs, setFaqs, brand, setBrand, adminProfile, setAdminProfile, onExit, onViewSite, notifItems, notifSeen, onMarkSeen, notifCleared, onClearNotif, teamAccess, onSwitchToStudent, onUpdateTeamAccess }) {
  const allNavItems = [
    { id: "overview", icon: Sparkles, label: "Overview" }, { id: "profile", icon: UserCircle, label: "My Profile" }, { id: "applicants", icon: ClipboardCheck, label: "Applicants" },
    { id: "cohorts", icon: Layers, label: "Cohorts" }, { id: "courses", icon: BookOpen, label: "Courses" },
    { id: "meetings", icon: PlayCircle, label: "Virtual Meetings" },
    { id: "students", icon: Users, label: "Students" }, { id: "attendance", icon: CalendarCheck, label: "Attendance" }, { id: "gradebook", icon: FileText, label: "Gradebook" },
    { id: "submissions", icon: Inbox, label: "Submissions" }, { id: "tasks", icon: ListChecks, label: "Tasks" }, { id: "library", icon: Library, label: "Library" }, { id: "emaillist", icon: Mail, label: "Your Email List" }, { id: "coupons", icon: Tag, label: "Coupons" }, { id: "waitlist", icon: ClipboardList, label: "Waitlists" }, { id: "photocleanup", icon: Sparkles, label: "Photo Cleanup" },
    { id: "certificates", icon: Award, label: "Certificates" }, { id: "testimonials", icon: Star, label: "Testimonials" },
    { id: "faq", icon: HelpIcon, label: "FAQ" }, { id: "chat", icon: MessageCircle, label: "Chat" },
    { id: "community", icon: Users, label: "Community" }, { id: "notice", icon: Megaphone, label: "Notice Board" },
    { id: "branding", icon: Settings, label: "Branding" }, { id: "team", icon: UserCog, label: "Team" },
  ];
  // The owner sees everything, including Team (which only ever renders for
  // the owner regardless -- RLS on team_members enforces that server-side
  // too, this is just what's shown). A team member sees only their
  // toggled-on tabs, plus their own Account tab in place of My Profile
  // (which is the owner's public-facing bio, not theirs) and never Team.
  const navItems = teamAccess
    ? [{ id: "account", icon: UserCircle, label: "My Account" }, ...allNavItems.filter((n) => teamAccess.permissions.includes(n.id))]
    : allNavItems;
  const [tab, setTab] = useState(() => navItems[0]?.id || "overview");
  // Set when a row in the Submissions inbox says "Open task"; the Tasks tab
  // opens straight onto it, then this clears so it doesn't stick around.
  const [openTaskId, setOpenTaskId] = useState(null);
  // Set when someone is opened from the dashboard; Applicants then starts on that person.
  const [openApplicantId, setOpenApplicantId] = useState(null); const [openStudentId, setOpenStudentId] = useState(null);
  useEffect(() => { if (tab !== "students") setOpenStudentId(null); }, [tab]);
  useEffect(() => { if (tab !== "applicants") setOpenApplicantId(null); }, [tab]);
  useEffect(() => { if (tab !== "tasks") setOpenTaskId(null); }, [tab]);
  const sidebar = (
    <>
      <div className="flex items-center justify-between mb-1 px-2"><LogoMark height={38} /><button onClick={onExit} title="Sign out"><LogOut size={16} color="var(--mut2)" /></button></div>
      <div className="f-label text-[11px] mb-4 px-2" style={{ color: "var(--mut2)" }}>{teamAccess ? sent(teamAccess.roleLabel) : "Admin"}</div>
      <div className="px-2 mb-3" data-tour="notif-bell"><NotifBell items={notifItems} seen={notifSeen} onMarkSeen={onMarkSeen} cleared={notifCleared} onClear={onClearNotif} /></div>
      <div className="flex flex-col gap-1 flex-1" data-tour="nav-sidebar">{navItems.map((n) => <div key={n.id} data-tour={n.id === "account" ? "nav-account" : undefined}><SidebarLink icon={n.icon} label={n.label} active={tab === n.id} onClick={() => setTab(n.id)} /></div>)}</div>
      {onSwitchToStudent && <button onClick={onSwitchToStudent} className="flex items-center gap-2 px-4 py-2.5 text-[14px] mt-4" style={{ color: "var(--accent)", fontWeight: 600 }}><Repeat size={16} /> Switch to student view</button>}
      <button onClick={onViewSite} className={`flex items-center gap-2 px-4 py-2.5 text-[14px] ${onSwitchToStudent ? "" : "mt-4"}`} style={{ color: "var(--mut2)", fontWeight: 600 }}><Home size={16} /> Home page</button>
      <button onClick={onExit} className="flex items-center gap-2 px-4 py-2.5 text-[14px]" style={{ color: "var(--mut2)", fontWeight: 600 }}><LogOut size={16} /> Sign out</button>
    </>
  );
  function dismissTeamTour() {
    markTourSeen().catch((e) => console.error("markTourSeen failed", e));
    onUpdateTeamAccess?.({ seenTour: true });
  }
  return (
    <DashboardShell page={tab} sidebar={sidebar}>
        {teamAccess && !teamAccess.seenTour && <WelcomeTour steps={TEAM_TOUR_STEPS} onDone={dismissTeamTour} />}
        {tab === "overview" && <OverviewTab courses={courses} students={students} applicants={applicants} tasks={tasks} cohorts={cohorts} setTab={(t) => { if (navItems.some((n) => n.id === t)) { setTab(t); window.scrollTo(0, 0); } }} openStudent={(id) => { if (navItems.some((n) => n.id === "students")) { setOpenStudentId(id); setTab("students"); window.scrollTo(0, 0); } }} openApplicant={(id) => { if (navItems.some((n) => n.id === "applicants")) { setOpenApplicantId(id); setTab("applicants"); window.scrollTo(0, 0); } }} />}
        {tab === "profile" && <AdminProfileTab adminProfile={adminProfile} setAdminProfile={setAdminProfile} />}
        {tab === "account" && teamAccess && <TeamAccountTab teamAccess={teamAccess} onUpdate={onUpdateTeamAccess} />}
        {tab === "applicants" && <ApplicantsTab startOpenId={openApplicantId} applicants={applicants} setApplicants={setApplicants} onRemove={onRemoveApplicant} students={students} setStudents={setStudents} courses={courses} cohorts={cohorts} onAccept={onAcceptApplicant} brand={brand} />}
        {tab === "cohorts" && <CohortsTab cohorts={cohorts} setCohorts={setCohorts} courses={courses} students={students} setStudents={setStudents} />}
        {tab === "courses" && <CoursesTab tasks={tasks} taskStore={taskStore} cohorts={cohorts} courses={courses} setCourses={setCourses} testimonials={testimonials} students={students} setStudents={setStudents} />}
        {tab === "meetings" && <AdminMeetingsTab courses={courses} setCourses={setCourses} cohorts={cohorts} students={students} />}
        {tab === "students" && <StudentsTab onOpenApplicant={navItems.some((n) => n.id === "applicants") ? (id) => { setOpenApplicantId(id); setTab("applicants"); window.scrollTo(0, 0); } : undefined} onJoin={onJoinStudents} startSelected={openStudentId} students={students} setStudents={setStudents} onRemove={onRemoveStudent} applicants={applicants} courses={courses} cohorts={cohorts} tasks={tasks} />}
        {tab === "attendance" && !teamAccess && <React.Suspense fallback={<p style={{ color: "var(--mut)" }}>Opening the sheet…</p>}><AttendanceTab students={students} courses={courses} cohorts={cohorts} /></React.Suspense>}
        {tab === "gradebook" && <GradebookTab students={students} courses={courses} cohorts={cohorts} tasks={tasks} />}
        {tab === "emaillist" && <EmailListTab />}
        {tab === "waitlist" && <WaitlistTab courses={courses} />}
        {tab === "coupons" && <CouponsTab students={students} courses={courses} applicants={applicants} />}
        {tab === "photocleanup" && <PhotoCleanupTab courses={courses} setCourses={setCourses} students={students} setStudents={setStudents} testimonials={testimonials} setTestimonials={setTestimonials} brand={brand} setBrand={setBrand} adminProfile={adminProfile} setAdminProfile={setAdminProfile} resources={resources} onEditResource={onEditResource} community={community} setCommunity={setCommunity} tasks={tasks} setTasks={setTasks} />}
        {tab === "submissions" && <SubmissionsTab setTasks={setTasks} taskStore={taskStore} students={students} setStudents={setStudents} tasks={tasks} courses={courses} cohorts={cohorts} onOpenTask={(id) => { setOpenTaskId(id); setTab("tasks"); }} />}
        {tab === "tasks" && <TasksTab setStudents={setStudents} taskStore={taskStore} tasks={tasks} setTasks={setTasks} students={students} courses={courses} cohorts={cohorts} openTaskId={openTaskId} />}
        {tab === "library" && <LibraryTab resources={resources} onAdd={onAddResource} onEdit={onEditResource} onRemove={onRemoveResource} courses={courses} cohorts={cohorts} />}
        {tab === "certificates" && <CertificatesTab students={students} setStudents={setStudents} courses={courses} setCourses={setCourses} tasks={tasks} />}
        {tab === "testimonials" && <TestimonialsTab testimonials={testimonials} setTestimonials={setTestimonials} students={students} cohorts={cohorts} courses={courses} brand={brand} setBrand={setBrand} />}
        {tab === "faq" && <FaqTab faqs={faqs} setFaqs={setFaqs} />}
        {tab === "chat" && <AdminChatTab students={students} directThreads={directThreads} setDirectThreads={setDirectThreads} notifSeen={notifSeen} onMarkSeen={onMarkSeen} />}
        {tab === "community" && <AdminCommunityTab community={community} setCommunity={setCommunity} students={students} cohorts={cohorts} />}
        {tab === "notice" && <AdminNoticeTab notices={notices} setNotices={setNotices} cohorts={cohorts} students={students} courses={courses} />}
        {tab === "branding" && <BrandingTab brand={brand} setBrand={setBrand} />}
        {tab === "team" && !teamAccess && <TeamTab />}
    </DashboardShell>
  );
}

// =========================================================
// APP
// =========================================================

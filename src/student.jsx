import { cohortNames, enrolCohort, inCohort, likelyCohort } from "./lib/cohort.js";
import { sent } from "./lib/words.js";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { StudentHome } from "./studentHome.jsx";
import { dayKey } from "./lib/streak.js";
import { couponFromAnswers, isCouponApplicant } from "./lib/payments.js";
import {
  Lock, CheckCircle2, Circle, ArrowRight, ArrowLeft, BookOpen, Users,
  MessageCircle, ListChecks, Settings, LogOut, Library, ChevronRight,
  ChevronDown, Sparkles, Plus, Check, Send, X, Heart, MessageSquare,
  FileText, Download, GraduationCap, Mail, Phone, Award,
  UserCircle, FolderPlus, UploadCloud, ClipboardCheck, HelpCircle as HelpIcon,
  Clock, Inbox, Trash2, Eye, Star, Pencil, PlayCircle, Bell, Megaphone, Layers, AtSign, Compass, Home, Repeat, Pause, IdCard as IdCardIcon
} from "lucide-react";
import { noticeHtml, pairKey, moduleStatus, scoreSubmission, scoreQuestions, normalizeQuestions, questionKind, questionLinkTypeKey, AUTO_APPROVE_THRESHOLD, LINK_TYPES, deriveSubmissionStatus, courseEligibility, formatDateTime } from "./lib/data.js";
import { renderCertificate, formatIssueDate } from "./lib/certificate.js";
import { buildSubmissionItems, submissionStatusColor, SubmissionBody, SubmissionBadges } from "./submissions.jsx";
import { renderIdCard } from "./lib/idcard.js";
import CapstonePage, { CapstoneSteps, lastSteps } from "./capstoneStudent.jsx";
import { dueOf, onTask } from "./lib/capstone.js";
import { uploadFile } from "./lib/storage.js";
import { compressImage } from "./lib/imageCompress.js";
import { PaymentPage } from "./payment.jsx";
import { TimedCheck } from "./timedcheck.jsx";
import { GOLD_ON_DARK, HERO } from "./lib/theme.js";
import { notifyAdminTaskSubmitted, notifyAdminQuickCheckSubmitted, notifyAdminAttemptsRequested, sendCommunityTaggedEmail } from "./lib/email.js";
import { SectionHeader, NotifBell, ChatLayout, WelcomeTour, SidebarLink, LogoMark, Spine, TextArea, ProgressBar, ResourceDetail, Field, ChangePasswordCard, RichText, RichTextEditor, DashboardShell, TaskFileList, SelectF } from "./components.jsx";

// List markers (•, ‣, etc.) are sometimes present as literal characters
// in the text itself, not just a CSS bullet -- left in, the speech engine
// tries to pronounce the glyph and it comes out as a stray word.
function cleanSpokenText(t) {
  return (t || "").replace(/[•‣◦●▪·]/g, " ").replace(/\s+/g, " ").trim();
}

function stripHtml(html) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  const chunks = [];
  // Walking the actual blocks (rather than one flat textContent call)
  // fixes two things at once: a heading no longer butts straight into
  // the next paragraph with zero separation, and a bullet list reads as
  // one smoothly-paced line with a comma between items instead of each
  // item getting the same long pause as a full topic change -- which is
  // what made a short list of items feel slower than it needed to.
  Array.from(doc.body.children).forEach((el) => {
    if (/^(UL|OL)$/.test(el.tagName)) {
      const items = Array.from(el.children)
        .filter((li) => li.tagName === "LI")
        .map((li) => cleanSpokenText(li.textContent))
        .filter(Boolean);
      if (items.length) chunks.push(items.join(", ") + ".");
    } else {
      const t = cleanSpokenText(el.textContent);
      if (t) chunks.push(/[.!?]$/.test(t) ? t : t + ".");
    }
  });
  // Content with no block-level wrapper at all (plain text straight in
  // the body) never matches the walk above -- fall back to the whole
  // thing as one chunk rather than reading nothing.
  if (chunks.length === 0) {
    const t = cleanSpokenText(doc.body.textContent);
    if (t) chunks.push(t);
  }
  return chunks.join(" ").replace(/([.!?])[.!?]+/g, "$1").replace(/\s+/g, " ").trim();
}

// One long utterance reads flat and run-on, with no breath between ideas
// -- queuing one utterance per sentence instead gives the engine a natural
// gap at every full stop, closer to how someone actually reads aloud.
function splitSentences(text) {
  const parts = text.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g);
  return (parts || [text]).map((s) => s.trim()).filter(Boolean);
}

// Not every installed voice sounds the same -- browsers list several, and
// the first one isn't always the best. Favors ones that advertise
// themselves as higher quality over generic/robotic defaults, without
// requiring the user to pick anything.
function choosePreferredVoice() {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const english = voices.filter((v) => /^en/i.test(v.lang));
  const pool = english.length ? english : voices;
  return pool.find((v) => /(natural|enhanced|premium|neural)/i.test(v.name))
    || pool.find((v) => /google/i.test(v.name))
    || pool[0];
}
// Chrome reports an empty voice list for a moment after the page loads,
// before filling it in asynchronously -- picking fresh on every press
// meant the very first Listen (before that list was ready) fell back to
// a different default voice than every press after it, switching
// mid-lecture between a male and female voice. Resolved once, reused for
// the rest of the session, so it's always the same voice everywhere.
let preferredVoicePromise = null;
function getPreferredVoice() {
  if (preferredVoicePromise) return preferredVoicePromise;
  preferredVoicePromise = new Promise((resolve) => {
    const existing = choosePreferredVoice();
    if (existing) { resolve(existing); return; }
    const onVoicesChanged = () => {
      const v = choosePreferredVoice();
      if (v) { window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged); resolve(v); }
    };
    window.speechSynthesis.addEventListener("voiceschanged", onVoicesChanged);
    // Some browsers never fire voiceschanged at all -- fall back to
    // whatever's available after a short wait rather than hang forever.
    setTimeout(() => { window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged); resolve(choosePreferredVoice()); }, 1000);
  });
  return preferredVoicePromise;
}

// Uses the browser's own built-in voice (Web Speech API) -- free, no
// account, no per-character cost, works for as long as the page is open.
// Cancelled whenever the text it's reading changes (moving sections,
// leaving the step) so it never keeps reading something no longer on
// screen.
function ListenButton({ text }) {
  const [state, setState] = useState("idle"); // idle | playing | paused
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  // A ref, not the state value itself -- state read inside toggle() below
  // is a snapshot from when the click happened, so comparing it after an
  // await always sees the pre-click value, never the update. The ref is
  // read fresh at check-time, so it actually reflects whether this step
  // was left while the voice lookup was still in flight.
  const tokenRef = useRef(0);
  useEffect(() => {
    // The content moving on (a new section, leaving the step) stops the
    // audio, but without this the button itself stayed stuck on "Pause"
    // for text that was no longer playing -- tapping it then just called
    // pause() on an already-cancelled, empty queue and did nothing.
    return () => { tokenRef.current++; if (supported) window.speechSynthesis.cancel(); setState("idle"); };
  }, [text]);
  if (!supported || !text?.trim()) return null;
  async function toggle() {
    if (state === "idle") {
      const myToken = tokenRef.current;
      setState("playing");
      const voice = await getPreferredVoice();
      // Left this step (or it re-rendered with new text) while that
      // voice lookup was still in flight -- don't start speaking into
      // content that's no longer on screen.
      if (tokenRef.current !== myToken) return;
      const sentences = splitSentences(text);
      sentences.forEach((sentence, i) => {
        const u = new SpeechSynthesisUtterance(sentence);
        u.rate = 0.94; // a touch slower than default reads as more deliberate, less rushed
        if (voice) u.voice = voice;
        if (i === sentences.length - 1) {
          u.onend = () => setState("idle");
          u.onerror = () => setState("idle");
        }
        window.speechSynthesis.speak(u);
      });
    } else if (state === "playing") {
      window.speechSynthesis.pause();
      setState("paused");
    } else {
      window.speechSynthesis.resume();
      setState("playing");
    }
  }
  return (
    <button onClick={toggle} className="btn-soft rounded-full px-3.5 py-1.5 text-[11.5px] flex items-center gap-1.5 shrink-0" style={{ fontWeight: 600 }}>
      {state === "playing" ? <Pause size={12} /> : <PlayCircle size={12} />} {state === "playing" ? "Pause" : state === "paused" ? "Resume" : "Listen"}
    </button>
  );
}

// Splits lecture notes into one section per heading -- but only at whichever
// heading level (H1 biggest, H3 smallest) is actually the main structure of
// THIS lecture, not every level at once. Notes aren't always numbered
// consistently -- "1.1, 1.2" in one module, "Section 1" in another, H1 in
// one place and H3 in the next -- so rather than guessing at a numbering
// pattern, the biggest heading level actually present is treated as "start
// a new section"; anything smaller is a sub-heading inside that section,
// not a break of its own. A module using only one level (most of them, so
// far) behaves exactly as before. Content before the first heading (or a
// module with no headings at all, e.g. everything written before this
// existed) still comes through as a single unlabeled section.
function splitLectureSections(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const nodes = Array.from(doc.body.childNodes);
  let primaryLevel = null;
  nodes.forEach((node) => {
    if (node.nodeType !== 1 || !/^H[1-3]$/.test(node.tagName) || !node.textContent.trim()) return;
    const level = Number(node.tagName[1]);
    if (primaryLevel === null || level < primaryLevel) primaryLevel = level;
  });
  const sections = [];
  let current = null;
  nodes.forEach((node) => {
    const isHeading = node.nodeType === 1 && /^H[1-3]$/.test(node.tagName);
    const headingText = isHeading ? node.textContent.trim() : "";
    // A heading-styled line with no actual text isn't a real section break --
    // just a blank line the editor happens to have left in "Heading" format
    // (easy to leave behind, invisible to the eye) -- so it's folded into
    // whatever section it landed in instead of starting a new, empty one.
    const isSectionBreak = isHeading && headingText && Number(node.tagName[1]) === primaryLevel;
    if (isSectionBreak) {
      current = { heading: headingText, html: "" };
      sections.push(current);
    } else {
      if (!current) { current = { heading: null, html: "" }; sections.push(current); }
      if (!(isHeading && !headingText)) current.html += node.nodeType === 1 ? node.outerHTML : (node.textContent || "");
    }
  });
  // Drop trailing sections that end up with nothing real in them -- e.g.
  // stray empty paragraphs left after the last real heading.
  while (sections.length > 1) {
    const last = sections[sections.length - 1];
    const hasMedia = /<img|<iframe|<video/.test(last.html);
    const hasText = last.html.replace(/<[^>]*>/g, "").trim().length > 0;
    if (last.heading || hasMedia || hasText) break;
    sections.pop();
  }
  return sections;
}

export function LessonView({ course, enrollment, student, updateEnrollment, onBack, onNext, moduleId, justApproved, onAcknowledgeApproval }) {
  const [view, setView] = useState("lecture"); // "lecture" | "check" | "meetings"
  const [lectureStep, setLectureStep] = useState("brief"); // "brief" | "content" | "summary"
  const [sectionIdx, setSectionIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [answers, setAnswers] = useState({}); const [result, setResult] = useState(null); const [proofs, setProofs] = useState([]);
  function setProofAt(i, value) { setProofs((p) => { const next = [...p]; next[i] = value; return next; }); }
  const currentIndex = Math.min(enrollment.completedModuleIds.length, course.modules.length - 1);
  const requestedIndex = moduleId != null ? course.modules.findIndex((m) => m.id === moduleId) : -1;
  const moduleIndex = requestedIndex >= 0 ? requestedIndex : currentIndex;
  const module = course.modules[moduleIndex];
  const reviewingPast = moduleIndex !== currentIndex;
  const status = moduleStatus(course, enrollment, module.id);
  // "Redo": Fidelia changed this quick check after the student had already passed it, and
  // reassigned it. The module stays complete (progress and later modules stay unlocked);
  // they just get the new version to answer.
  const redoHere = !!enrollment.redo?.[module.id];
  const [justPassed, setJustPassed] = useState(false); const [passedRedo, setPassedRedo] = useState(false);
  const hasNext = enrollment.completedModuleIds.length < course.modules.length;
  const pendingHere = enrollment.pendingReview?.moduleId === module.id;

  useEffect(() => { setView("lecture"); setLectureStep(module.brief ? "brief" : "content"); setSectionIdx(0); setDrawerOpen(false); setAnswers({}); setResult(null); setProofs(enrollment.quickCheckDrafts?.[module.id] || []); setJustPassed(!!justApproved); }, [module.id]);
  const checkQuestions = useMemo(() => normalizeQuestions(module), [module]);
  const sections = useMemo(() => {
    const s = splitLectureSections(module.notes);
    return s.length > 0 ? s : [{ heading: null, html: "" }];
  }, [module.notes]);
  const hasVideoResource = !!(module.videoIntro?.trim() || module.videos?.length > 0);
  const hasDeck = !!(module.slideUrl || module.slideFile);
  const totalSteps = sections.length + (hasDeck ? 1 : 0);
  const atDeck = hasDeck && sectionIdx === sections.length;
  const showSectionNav = sections.length > 1 || hasDeck;
  function goToSection(i) { setSectionIdx(Math.max(0, Math.min(totalSteps - 1, i))); setDrawerOpen(false); }
  function nextSection() { if (sectionIdx < totalSteps - 1) goToSection(sectionIdx + 1); else setLectureStep("summary"); }
  function backSection() { if (sectionIdx > 0) goToSection(sectionIdx - 1); else if (module.brief) setLectureStep("brief"); }

  function withoutRedo() { const { [module.id]: _r, ...rest } = enrollment.redo || {}; return rest; }
  function completeModule() { updateEnrollment({ completedModuleIds: [...new Set([...enrollment.completedModuleIds, module.id])], ...(redoHere && { redo: withoutRedo() }) }); setPassedRedo(redoHere); setJustPassed(true); }
  function finishTimedQuiz(list) { let correct = 0; module.quiz.forEach((q, i) => { if (list[i] === q.correct) correct++; }); const pct = Math.round((correct / module.quiz.length) * 100); setResult(pct); if (pct >= (module.passPct || 70)) completeModule(); }
  function submitQuiz() { let correct = 0; module.quiz.forEach((q, i) => { if (answers[i] === q.correct) correct++; }); const pct = Math.round((correct / module.quiz.length) * 100); setResult(pct); if (pct >= (module.passPct || 70)) completeModule(); }
  // Each question can ask for something different: typed text, a link, or a
  // picture. Any link/picture question means Fidelia looks at the whole thing.
  const kinds = checkQuestions.map((q) => questionKind(module, q));
  const needsReview = kinds.some((k) => k !== "written");
  // Timed: at least one question has a time limit -> questions come one by one with countdowns (see timedcheck.jsx).
  const mcTimed = module.testType === "multiple-choice" && (module.quiz || []).some((q) => Number(q.timeLimit) > 0);
  const timedMode = mcTimed || (["written", "file-upload", "milestone"].includes(module.testType) && checkQuestions.some((q) => Number(q.timeLimit) > 0));
  const linkTypes = checkQuestions.map((q) => LINK_TYPES.find((t) => t.key === questionLinkTypeKey(module, q)) || LINK_TYPES.find((t) => t.key === "other"));
  const linkValids = checkQuestions.map((_, i) => kinds[i] === "link" && linkTypes[i]?.test((proofs[i] || "").trim()));
  const [uploadingIdx, setUploadingIdx] = useState(null); const [uploadErr, setUploadErr] = useState("");
  async function pickPicture(i, file) {
    if (!file) return;
    if (!file.type?.startsWith("image/")) { setUploadErr("Please choose a picture (JPG, PNG…)."); return; }
    setUploadingIdx(i); setUploadErr("");
    try { const url = await uploadFile(await compressImage(file, { maxDim: 1600 })); setProofAt(i, url); }
    catch (e) { console.error("quick check picture upload failed", e); setUploadErr("The picture didn't upload — check your connection and try again."); }
    finally { setUploadingIdx(null); }
  }
  const allFilled = uploadingIdx === null && checkQuestions.every((_, i) => kinds[i] === "link" ? linkValids[i] : (proofs[i] || "").trim());
  // Every quick check attempt is kept as its own record (the answers
  // included). pendingReview is wiped the moment a decision is made, so
  // without this the answers vanished for good once they were marked.
  function quickCheckLog(at, extra, list = proofs) {
    const { [module.id]: _sent, ...otherDrafts } = enrollment.quickCheckDrafts || {};
    // qs = the questions exactly as they were worded when answered, so a later edit to the
    // quick check can never make an old answer look like it belongs to a different question.
    const qs = checkQuestions.map((q, i) => ({ prompt: q.prompt || "", kind: kinds[i] }));
    return { quickChecks: [...(enrollment.quickChecks || []), { id: "qc" + at, moduleId: module.id, proofs: list, submittedAt: at, qs, ...extra }], quickCheckDrafts: otherDrafts, ...(redoHere && { redo: withoutRedo() }) };
  }
  // Half-finished answers are kept (automatically a moment after typing
  // stops, or on "Save draft") so they can leave and come back to it.
  const draftTimer = useRef(null);
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const hasText = (v) => String(v || "").replace(/<[^>]*>/g, "").trim().length > 0;
  function saveDraft() {
    clearTimeout(draftTimer.current);
    if (!proofs.some(hasText)) return;
    if (JSON.stringify(proofs) === JSON.stringify(enrollment.quickCheckDrafts?.[module.id] || [])) { setDraftSavedAt(Date.now()); return; }
    updateEnrollment({ quickCheckDrafts: { ...(enrollment.quickCheckDrafts || {}), [module.id]: proofs } });
    setDraftSavedAt(Date.now());
  }
  const canAnswer = (status === "current" || (status === "complete" && redoHere)) && !pendingHere;
  const canDraft = canAnswer && !timedMode && ["written", "file-upload", "milestone"].includes(module.testType);
  useEffect(() => {
    if (!canDraft || !proofs.some(hasText)) return;
    draftTimer.current = setTimeout(saveDraft, 2500);
    return () => clearTimeout(draftTimer.current);
  }, [proofs]);
  function submitForReview(timedList, hints) {
    const list = timedList || proofs;
    if (!timedList && !allFilled) return;
    clearTimeout(draftTimer.current);
    const at = Date.now();
    // A link already gets checked for shape as it's typed (see linkValids) --
    // there's nothing left to keyword-match against a marking guide, so
    // every link submission just goes straight to review instead of risking
    // an auto-approve on an unrelated keyword overlap with the URL itself.
    if (needsReview) {
      updateEnrollment({ pendingReview: { moduleId: module.id, proofs: list, submittedAt: at }, ...quickCheckLog(at, { outcome: "pending", ...(hints && { hints }) }, list) });
      notifyAdminQuickCheckSubmitted({ studentName: student.name, moduleTitle: module.title, courseName: course.title });
      return;
    }
    const pct = scoreQuestions(list, checkQuestions);
    if (module.autoGradeOnly) {
      const passed = pct >= (module.passPct || 70);
      setResult(pct);
      updateEnrollment(quickCheckLog(at, { outcome: passed ? "passed" : "not passed", score: pct, decidedAt: at, ...(hints && { hints }) }, list));
      if (passed) completeModule();
      return;
    }
    if (pct >= AUTO_APPROVE_THRESHOLD) { updateEnrollment(quickCheckLog(at, { outcome: "passed", score: pct, decidedAt: at, ...(hints && { hints }) }, list)); completeModule(); }
    else {
      updateEnrollment({ pendingReview: { moduleId: module.id, proofs: list, submittedAt: at, autoScore: pct }, ...quickCheckLog(at, { outcome: "pending", score: pct, ...(hints && { hints }) }, list) });
      notifyAdminQuickCheckSubmitted({ studentName: student.name, moduleTitle: module.title, courseName: course.title });
    }
  }
  if (justPassed) return (
    <div className="min-h-screen px-10 md:px-16 py-12 max-w-[600px] mx-auto flex flex-col items-center text-center justify-center" style={{ minHeight: "70vh" }}>
      <CheckCircle2 size={48} color="var(--accent)" className="mb-5" />
      <div className="f-display text-[28px] mb-3" style={{ fontWeight: 600 }}>Well done — you passed!</div>
      <div className="text-[15px] mb-8" style={{ color: "var(--mut)" }}>{passedRedo ? "Thanks — your updated quick check is done. Everything you've unlocked stays unlocked." : hasNext ? "The next module is unlocked." : "That was the last module — nicely done."}</div>
      <div className="flex gap-3">{hasNext && <button onClick={() => { if (justApproved) onAcknowledgeApproval?.(); onNext ? onNext() : setJustPassed(false); }} className="btn-primary rounded-full px-7 py-3.5 text-[15px]" style={{ fontWeight: 600 }}>Continue to next module</button>}<button onClick={() => { if (justApproved) onAcknowledgeApproval?.(); onBack(); }} className="btn-ghost rounded-full px-7 py-3.5 text-[15px]">Back to your path</button></div>
    </div>
  );
  const tabs = [
    { id: "lecture", label: "Lecture" },
    { id: "check", label: module.testType === "milestone" ? "Milestone Project" : "Quick Check" },
    { id: "meetings", label: `Virtual Meetings${module.meetings?.length ? ` (${module.meetings.length})` : ""}` },
  ];
  return (
    <div className="min-h-screen px-5 md:px-16 py-8 md:py-12 max-w-[760px] mx-auto">
      <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-6 md:mb-8" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to your path</button>
      <div className="f-code text-[12px] mb-2 accent-text">{module.testType === "milestone" ? "Milestone" : "Module"} {String(moduleIndex + 1).padStart(2, "0")}</div>
      <h1 className="f-display text-[22px] md:text-[30px] mb-4 md:mb-6" style={{ fontWeight: 600 }}>{module.title}</h1>
      <div className="flex items-center gap-2 mb-6 flex-wrap">{tabs.map((t) => <button key={t.id} onClick={() => setView(t.id)} className="f-label text-[12px] px-4 py-2 rounded-full" style={{ background: view === t.id ? "var(--fill)" : "var(--tint)", color: view === t.id ? "#FAF6EC" : "var(--mut)" }}>{t.label}</button>)}</div>

      {view === "lecture" && lectureStep === "brief" && (
        <div className="card rounded-2xl p-5 md:p-8">
          <div className="flex items-center justify-between mb-3 gap-3"><div className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>Before you start</div><ListenButton text={stripHtml(module.brief)} /></div>
          <RichText html={module.brief} className="rich-content text-[17px] leading-relaxed mb-6" style={{ color: "var(--ink2)" }} />
          <div className="flex justify-end"><button onClick={() => setLectureStep("content")} className="btn-primary rounded-lg px-6 py-3 text-[14px] flex items-center gap-2">Next <ArrowRight size={15} /></button></div>
        </div>
      )}

      {view === "lecture" && lectureStep === "content" && (
        <div className="card rounded-2xl overflow-hidden">
          {module.videoUrl && (
            <div className="px-5 md:px-8 pt-6"><a href={module.videoUrl} target="_blank" rel="noreferrer" className="btn-soft rounded-full px-4 py-2 text-[13px] inline-flex items-center gap-1.5" style={{ fontWeight: 600 }}><PlayCircle size={14} /> Watch lecture</a></div>
          )}
          <div className={showSectionNav ? "md:flex" : ""}>
            {showSectionNav && (
              <div className="md:w-[220px] shrink-0 md:border-r" style={{ borderColor: "var(--line)" }}>
                <button onClick={() => setDrawerOpen((s) => !s)} className="md:hidden w-full flex items-center justify-between px-5 py-3.5 text-[13px]" style={{ background: "var(--tint)", color: "var(--accent)", fontWeight: 600 }}>
                  <span>Sections — {atDeck ? "slide deck" : `${sectionIdx + 1} of ${sections.length}`}</span>
                  <ChevronDown size={14} style={{ transform: drawerOpen ? "rotate(180deg)" : "none", transition: "transform .15s ease" }} />
                </button>
                <div className={`${drawerOpen ? "flex" : "hidden"} md:flex flex-col gap-0.5 p-3.5`}>
                  {sections.map((s, i) => (
                    <button key={i} onClick={() => goToSection(i)} className="text-left text-[13.5px] px-3 py-2 rounded-lg flex items-center gap-2" style={{ background: !atDeck && i === sectionIdx ? "var(--tint)" : "transparent", color: !atDeck && i === sectionIdx ? "var(--accent)" : "var(--mut)", fontWeight: !atDeck && i === sectionIdx ? 700 : 400 }}>
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: !atDeck && i <= sectionIdx ? "var(--fill)" : "var(--line)", flexShrink: 0 }} />
                      {s.heading || `Part ${i + 1}`}
                    </button>
                  ))}
                  {hasDeck && (
                    <button onClick={() => goToSection(sections.length)} className="text-left text-[13.5px] px-3 py-2 rounded-lg mt-1.5 pt-2.5 flex items-center gap-2" style={{ borderTop: "1px dashed var(--line)", background: atDeck ? "var(--tint)" : "transparent", color: atDeck ? "var(--accent)" : "var(--mut)", fontWeight: atDeck ? 700 : 400 }}>
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: atDeck ? "var(--fill)" : "var(--line)", flexShrink: 0 }} /> Slide deck
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="flex-1 p-5 md:p-8">
              {!atDeck ? (
                <>
                  <div className="flex items-center justify-between mb-3 gap-3"><div className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>{module.testType === "milestone" ? "Project overview" : "Lecture notes"}</div><ListenButton text={stripHtml(sections[sectionIdx]?.html)} /></div>
                  {sections[sectionIdx]?.heading && <div className="f-display text-[20px] mb-3" style={{ fontWeight: 600 }}>{sections[sectionIdx].heading}</div>}
                  <RichText html={sections[sectionIdx]?.html || "Lecture content coming soon."} className="rich-content text-[15px] leading-relaxed mb-5" style={{ color: "var(--ink2)" }} />
                </>
              ) : (
                <>
                  <div className="f-label text-[11px] mb-3" style={{ color: "var(--mut2)" }}>Slide deck</div>
                  {module.slideDescription && <p className="text-[15px] leading-relaxed mb-5" style={{ color: "var(--ink2)", whiteSpace: "pre-wrap" }}>{module.slideDescription}</p>}
                  <div className="flex items-center gap-3 flex-wrap mb-5">
                    {module.slideUrl && <a href={module.slideUrl} target="_blank" rel="noreferrer" className="btn-primary rounded-lg px-5 py-2.5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><FileText size={14} /> View slides</a>}
                    {module.slideFile && <a href={module.slideFile.dataUrl} download={module.slideFile.name} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600 }}><Download size={14} /> Download {module.slideFile.name}</a>}
                  </div>
                  {module.resourceFiles?.length > 0 && <><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut2)" }}>Resources</div><TaskFileList files={module.resourceFiles} /></>}
                </>
              )}
              <div className="flex items-center justify-between mt-6">
                {(sectionIdx > 0 || module.brief) ? <button onClick={backSection} className="text-[13px]" style={{ color: "var(--mut2)" }}>Back</button> : <span />}
                <button onClick={nextSection} className="btn-primary rounded-lg px-6 py-3 text-[14px] flex items-center gap-2">{sectionIdx === totalSteps - 1 ? "Next: Summary" : "Next"} <ArrowRight size={15} /></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {view === "lecture" && lectureStep === "summary" && (
        <div className="card rounded-2xl p-5 md:p-8">
          <div className="flex items-center justify-between mb-3 gap-3"><div className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>Summary</div><ListenButton text={stripHtml(module.summary)} /></div>
          <RichText html={module.summary || "No summary yet for this module."} className="rich-content text-[17px] leading-relaxed mb-6" style={{ color: "var(--ink2)" }} />
          <div className="flex items-center justify-between mt-6">
            <button onClick={() => setLectureStep("content")} className="text-[13px]" style={{ color: "var(--mut2)" }}>Back</button>
            {hasVideoResource ? (
              <button onClick={() => setLectureStep("videos")} className="btn-primary rounded-lg px-6 py-3 text-[14px] flex items-center gap-2">Next: Video Resource <ArrowRight size={15} /></button>
            ) : (
              <button onClick={() => setView("check")} className="btn-primary rounded-lg px-6 py-3 text-[14px] flex items-center gap-2">Next: {module.testType === "milestone" ? "Milestone Project" : "Quick Check"} <ArrowRight size={15} /></button>
            )}
          </div>
        </div>
      )}

      {view === "lecture" && lectureStep === "videos" && (
        <div className="card rounded-2xl p-5 md:p-8">
          <div className="f-label text-[11px] mb-3" style={{ color: "var(--mut2)" }}>Video resource</div>
          {module.videoIntro && <RichText html={module.videoIntro} className="rich-content text-[15px] leading-relaxed mb-6" style={{ color: "var(--ink2)" }} />}
          <div className="flex flex-col gap-4 mb-2">{(module.videos || []).map((v, i) => (
            <div key={v.id || i} className="rounded-xl p-4" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
              {v.label && <div className="text-[14px] mb-2.5" style={{ fontWeight: 600 }}>{v.label}</div>}
              {v.file ? (
                <video controls src={v.file.dataUrl} className="w-full rounded-lg" style={{ maxHeight: 360 }} />
              ) : v.url ? (
                <a href={v.url} target="_blank" rel="noreferrer" className="btn-soft rounded-full px-4 py-2 text-[13px] inline-flex items-center gap-1.5" style={{ fontWeight: 600 }}><PlayCircle size={14} /> Watch video ↗</a>
              ) : null}
            </div>
          ))}</div>
          <div className="flex items-center justify-between mt-6">
            <button onClick={() => setLectureStep("summary")} className="text-[13px]" style={{ color: "var(--mut2)" }}>Back</button>
            <button onClick={() => setView("check")} className="btn-primary rounded-lg px-6 py-3 text-[14px] flex items-center gap-2">I've watched this — Next: {module.testType === "milestone" ? "Milestone Project" : "Quick Check"} <ArrowRight size={15} /></button>
          </div>
        </div>
      )}

      {view === "meetings" && (
        <div className="card rounded-2xl p-5 md:p-8">
          <div className="f-display text-[19px] mb-5" style={{ fontWeight: 600 }}>Virtual meetings for this module</div>
          {(() => {
            // A meeting with no cohort set is old data from before cohort
            // scoping existed -- treated as visible to everyone, same as it
            // always was, so this never hides anything that used to show.
            // A meeting that does have one only shows to that same cohort,
            // which is the actual fix: a module stays shared across every
            // cohort that takes the course, but a specific class session
            // scheduled inside it is only ever really for one of them.
            const myMeetings = (module.meetings || []).filter((mt) => !mt.cohortId || mt.cohortId === enrolCohort(student, enrollment));
            return <>
              {myMeetings.length === 0 && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>No classes scheduled yet — check back soon.</div>}
              <div className="flex flex-col gap-2">{myMeetings.map((mt) => (
            <div key={mt.id} className="rounded-lg px-4 py-3.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
              <div className="flex items-center justify-between">
                <div><div className="text-[14px]" style={{ fontWeight: 600 }}>{mt.label}</div><div className="text-[12px] flex items-center gap-1.5 mt-0.5" style={{ color: "var(--mut)" }}><Clock size={12} /> {mt.date ? new Date(mt.date).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Date to be confirmed"}</div></div>
                {mt.link ? <a href={mt.link} target="_blank" rel="noreferrer" className="btn-primary rounded-full px-4 py-2 text-[13px]">Join class</a> : <span className="text-[12px]" style={{ color: "var(--mut2)" }}>Link coming soon</span>}
              </div>
              {(mt.recordingLink || mt.recordingFile) && (
                <div className="flex items-center gap-2 mt-3 pt-3" style={{ borderTop: "1px dashed var(--line)" }}>
                  <span className="f-label text-[10px]" style={{ color: "var(--mut2)" }}>Recording:</span>
                  {mt.recordingLink && <a href={mt.recordingLink} target="_blank" rel="noreferrer" className="text-[12px] accent-text" style={{ fontWeight: 600 }}>View recording</a>}
                  {mt.recordingFile && <a href={mt.recordingFile.dataUrl} download={mt.recordingFile.name} className="text-[12px] accent-text flex items-center gap-1" style={{ fontWeight: 600 }}><Download size={11} /> {mt.recordingFile.name}</a>}
                </div>
              )}
            </div>
          ))}</div>
            </>;
          })()}
        </div>
      )}

      {view === "check" && (
        <div className="card rounded-2xl p-5 md:p-8">
          {(() => { const last = (enrollment.quickChecks || []).filter((q) => q.moduleId === module.id).sort((a, b) => b.submittedAt - a.submittedAt)[0]; return last?.remark ? <div className="rounded-xl px-4 py-3 mb-5 text-[14px]" style={{ background: "var(--warn-bg)", color: "var(--ink2)", overflowWrap: "anywhere" }}><div className="f-label text-[10px] mb-1" style={{ color: "var(--warn)" }}>Remark from fidelia</div>{last.remark}</div> : null; })()}
          {status === "complete" && redoHere && !pendingHere && <div className="rounded-xl px-4 py-3 mb-5 text-[14px]" style={{ background: "var(--warn-bg)", color: "var(--warn)" }}><strong>This quick check has been updated.</strong> Fidelia asked you to complete the new version below. Your progress and the modules after this one stay unlocked.</div>}
          {status === "complete" && !redoHere && <div className="flex items-center gap-3" style={{ color: "var(--accent)" }}><CheckCircle2 size={20} /><span className="text-[14px]" style={{ fontWeight: 600 }}>You've completed this module's quick check.</span></div>}
          {pendingHere && <div className="flex items-center gap-3" style={{ color: "var(--mut)" }}><Clock size={20} /><span className="text-[14px]" style={{ fontWeight: 600 }}>Submitted — awaiting review. You'll be notified once it's graded.</span></div>}
          {canAnswer && !mcTimed && module.testType === "multiple-choice" && (
            <>
              <div className="f-display text-[19px] mb-5" style={{ fontWeight: 600 }}>Quick check — {module.passPct}% to pass</div>
              {module.quiz.map((q, qi) => <div key={qi} className="mb-6"><div className="text-[15px] mb-3" style={{ fontWeight: 600 }}>{q.q}</div><div className="flex flex-col gap-2">{q.options.map((o, oi) => <label key={oi} className="flex items-center gap-2.5 text-[14px] rounded-lg px-4 py-2.5" style={{ background: answers[qi] === oi ? "color-mix(in srgb, var(--accent) 10%, var(--card))" : "var(--panel)", border: answers[qi] === oi ? "1.5px solid var(--accent)" : "1px solid var(--line)" }}><input type="radio" name={`q${qi}`} checked={answers[qi] === oi} onChange={() => setAnswers((a) => ({ ...a, [qi]: oi }))} /> {o}</label>)}</div></div>)}
              {result != null && result < (module.passPct || 70) && <div className="text-[14px] mb-4" style={{ color: "var(--bad)", fontWeight: 600 }}>Not quite there yet — look back over the lesson and try again to unlock the next module.</div>}
              <button onClick={submitQuiz} className="btn-primary rounded-lg px-6 py-3 text-[14px]">Submit answers</button>
            </>
          )}
          {canAnswer && module.testType === "checklist" && <><div className="f-display text-[19px] mb-3" style={{ fontWeight: 600 }}>Self-check</div><button onClick={completeModule} className="btn-primary rounded-lg px-6 py-3 text-[14px]">I've completed this module</button></>}
          {canAnswer && mcTimed && result != null && result < (module.passPct || 70) && <div className="text-[14px] mb-4" style={{ color: "var(--bad)", fontWeight: 600 }}>You scored {result}% — {module.passPct || 70}% is needed to pass. Look back over the lesson, then use another attempt below.</div>}
          {canAnswer && mcTimed && <TimedCheck module={module} questions={module.quiz.map((q) => ({ prompt: q.q, options: q.options, timeLimit: q.timeLimit }))} kinds={module.quiz.map(() => "choice")} linkTypes={[]} enrollment={enrollment} updateEnrollment={updateEnrollment} onFinish={(answers) => finishTimedQuiz(answers)} onRequestMore={() => notifyAdminAttemptsRequested({ studentName: student.name, moduleTitle: module.title, courseName: course.title })} />}
          {canAnswer && timedMode && !mcTimed && <TimedCheck module={module} questions={checkQuestions} kinds={kinds} linkTypes={linkTypes} enrollment={enrollment} updateEnrollment={updateEnrollment} onFinish={(answers, hints) => submitForReview(answers, hints)} onRequestMore={() => notifyAdminAttemptsRequested({ studentName: student.name, moduleTitle: module.title, courseName: course.title })} />}
          {canAnswer && !timedMode && (module.testType === "written" || module.testType === "file-upload" || module.testType === "milestone") && (
            <>
              <div className="f-display text-[19px] mb-3" style={{ fontWeight: 600 }}>{module.testType === "written" ? "Written response" : module.testType === "milestone" ? "Milestone project" : `Upload your work${module.proofType === "document" ? " (document)" : ""}`}</div>
              <div className="flex flex-col gap-6">
                {checkQuestions.map((q, qi) => (
                  <div key={q.id || qi}>
                    {checkQuestions.length > 1 && <div className="f-label text-[11px] mb-1.5" style={{ color: "var(--mut2)" }}>Question {qi + 1} OF {checkQuestions.length}</div>}
                    {q.prompt && <RichText html={q.prompt} className="rich-content text-[14px] mb-3" style={{ color: "var(--ink2)" }} />}
                    {kinds[qi] === "picture" ? (
                      <div>
                        <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Your picture</div>
                        {proofs[qi] && <img src={proofs[qi]} alt="Your upload" style={{ maxWidth: "100%", maxHeight: 260, borderRadius: 12, border: "1px solid var(--line)", display: "block", marginBottom: 8 }} />}
                        <label className="btn-soft rounded-lg px-4 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer" style={{ fontWeight: 600 }}>{uploadingIdx === qi ? "Uploading…" : proofs[qi] ? "Replace picture" : "Choose a picture"}<input type="file" accept="image/*" style={{ display: "none" }} disabled={uploadingIdx !== null} onChange={(e) => { pickPicture(qi, e.target.files?.[0]); e.target.value = ""; }} /></label>
                        {uploadErr && uploadingIdx === null && <div className="text-[12.5px] mt-1.5" style={{ color: "var(--bad)" }}>{uploadErr}</div>}
                      </div>
                    ) : kinds[qi] === "link" ? (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="f-label text-[11px]" style={{ color: "var(--mut)" }}>{sent(linkTypes[qi]?.label)} LINK</span>
                          <span className="f-code text-[10px] px-2 py-0.5 rounded-full" style={{ background: !(proofs[qi] || "").trim() ? "var(--tint)" : linkValids[qi] ? "var(--good-bg)" : "var(--bad-bg)", color: !(proofs[qi] || "").trim() ? "var(--mut2)" : linkValids[qi] ? "var(--good)" : "var(--bad)" }}>{!(proofs[qi] || "").trim() ? "Not filled" : linkValids[qi] ? "✓ LOOKS RIGHT" : `Not a ${sent(linkTypes[qi]?.label)} LINK`}</span>
                        </div>
                        <input className="input-field rounded-lg px-3.5 py-2.5 text-[14px] w-full" placeholder={linkTypes[qi]?.placeholder} value={proofs[qi] || ""} onChange={(e) => setProofAt(qi, e.target.value)} />
                        {linkValids[qi] && <a href={(proofs[qi] || "").trim()} target="_blank" rel="noreferrer" className="text-[12px] accent-text mt-1 inline-flex items-center gap-1" style={{ fontWeight: 600 }}>Preview ↗</a>}
                      </div>
                    ) : module.testType === "written" ? (
                      <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>Your answer</div><RichTextEditor value={proofs[qi] || ""} onChange={(v) => setProofAt(qi, v)} minRows={6} /></div>
                    ) : (
                      <TextArea label="Link to your file" value={proofs[qi] || ""} onChange={(e) => setProofAt(qi, e.target.value)} />
                    )}
                  </div>
                ))}
              </div>
              {module.autoGradeOnly && result != null && result < (module.passPct || 70) && <div className="text-[14px] mt-3" style={{ color: "var(--bad)", fontWeight: 600 }}>Not quite there yet — revise your answer{checkQuestions.length > 1 ? "s" : ""} and try again to unlock the next module.</div>}
              <div className="flex items-center gap-3 flex-wrap mt-4"><button onClick={() => submitForReview()} disabled={!allFilled} className="btn-primary rounded-lg px-6 py-3 text-[14px]">{module.autoGradeOnly && !needsReview ? "Submit answer" : "Submit for review"}</button>{canDraft && <button type="button" onClick={saveDraft} className="btn-soft rounded-lg px-5 py-3 text-[14px]">Save draft</button>}{canDraft && (draftSavedAt || enrollment.quickCheckDrafts?.[module.id]) && <span className="text-[12.5px]" style={{ color: "var(--mut)" }}>Draft saved ✓ — you can leave and come back to finish.</span>}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// =========================================================
// STUDENT: My Courses + per-enrollment dashboard
// =========================================================
const ENROLLMENT_TAB_ORDER = ["path", "meetings", "library", "tasks", "certificate", "studentId", "chat", "community", "notice"];
export function EnrollmentDashboard({ taskStore, openAt = {}, onLearned, student, setStudents, course, enrollment, cohorts, tasks, setTasks, resources, community, setCommunity, notices, setNotices, directThreads, setDirectThreads, allStudents, brand, onBack, notifItems, notifSeen, onMarkSeen, notifCleared, onClearNotif }) {
  const [tab, setTab] = useState(openAt.tab || "path");
  const restrictedTabs = new Set(enrollment.restrictedTabs || []);
  const allowedTabs = ENROLLMENT_TAB_ORDER.filter((id) => !restrictedTabs.has(id));
  useEffect(() => { if (allowedTabs.length > 0 && restrictedTabs.has(tab)) setTab(allowedTabs[0]); }, [enrollment.restrictedTabs]);
  const [openModuleId, setOpenModuleId] = useState(openAt.moduleId ?? null);
  // Opening a lesson keeps the streak going and remembers where to continue from.
  useEffect(() => {
    if (tab !== "path" || openModuleId === null) return;
    onLearned?.(student.id, enrollment.id, { day: dayKey(), moduleId: openModuleId });
  }, [tab, openModuleId]);
  const [openTaskId, setOpenTaskId] = useState(null); const [capOpen, setCapOpen] = useState(!!openAt.capstone);
  const goCapstone = () => { setTab("path"); setOpenModuleId(null); setOpenTaskId(null); setCapOpen(true); window.scrollTo(0, 0); };
  useEffect(() => { if (tab !== "path" || openModuleId !== null) setCapOpen(false); }, [tab, openModuleId]);
  const [activePeer, setActivePeer] = useState("admin");
  const [chatOpen, setChatOpen] = useState(false);
  const [msg, setMsg] = useState(""); const [communityMsg, setCommunityMsg] = useState("");
  const [viewingResourceId, setViewingResourceId] = useState(null);
  const [meetingsFilter, setMeetingsFilter] = useState("upcoming"); // "upcoming" | "past"
  const [expandedMeetingId, setExpandedMeetingId] = useState(null);
  const [libraryFolder, setLibraryFolder] = useState("all");
  const myTasks = tasks.filter((t) => t.courseId === course.id && onTask(t, student));
  const last = lastSteps({ tasks, course, enrollment, student }); const capFirst = ["open", "back", "in", "low", "passed"].includes(last.step) && last.done && last.task;
  const goCertificate = restrictedTabs.has("certificate") ? null : () => { setCapOpen(false); setTab("certificate"); window.scrollTo(0, 0); };
  // The cohort this person is taking THIS course in; classmates are whoever shares it.
  const myCohortId = enrolCohort(student, enrollment);
  const peers = allStudents.filter((s) => s.id !== student.id && inCohort(s, myCohortId));
  const key = pairKey(student.id, activePeer);
  const thread = directThreads[key] || [];

  function updateEnrollment(patch) { setStudents((prev) => prev.map((s) => s.id !== student.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id !== enrollment.id ? e : { ...e, ...patch }) })); }
  function toggleSeenNotice(noticeId) { setNotices((prev) => prev.map((n) => n.id !== noticeId ? n : { ...n, seenBy: (n.seenBy || []).includes(student.id) ? n.seenBy.filter((id) => id !== student.id) : [...(n.seenBy || []), student.id] })); }
  function postCommunity() { if (!communityMsg.trim()) return; setCommunity((p) => [...p, { id: Date.now(), author: student.name, text: communityMsg, image: null, likes: 0, liked: false, comments: [] }]); setCommunityMsg(""); }
  function toggleLike(id) { setCommunity((p) => p.map((post) => post.id === id ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) } : post)); }
  function sendMsg() { if (!msg.trim()) return; setDirectThreads((p) => ({ ...p, [key]: [...(p[key] || []), { from: student.id, text: msg, at: Date.now() }] })); setMsg(""); }
  const openTask = openTaskId ? myTasks.find((t) => t.id === openTaskId) : null;

  const sidebar = (
    <>
      <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-6 px-2" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> My Courses</button>
      <div className="mb-6 px-2"><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Course</div><div className="f-display text-[16px]" style={{ fontWeight: 600 }}>{course.title}</div></div>
      <div className="flex flex-col gap-1 flex-1">
        {!restrictedTabs.has("path") && <SidebarLink icon={BookOpen} label="Your path" active={tab === "path"} onClick={() => { setTab("path"); setOpenModuleId(null); setCapOpen(false); }} />}
        {!restrictedTabs.has("meetings") && <SidebarLink icon={PlayCircle} label="Virtual Meetings" active={tab === "meetings"} onClick={() => setTab("meetings")} />}
        {!restrictedTabs.has("library") && <SidebarLink icon={Library} label="Resource library" active={tab === "library"} onClick={() => setTab("library")} />}
        {!restrictedTabs.has("tasks") && <SidebarLink icon={ListChecks} label="Tasks" active={tab === "tasks"} onClick={() => { setTab("tasks"); setOpenTaskId(null); }} />}
        {!restrictedTabs.has("submissions") && <SidebarLink icon={Inbox} label="My Submissions" active={tab === "submissions"} onClick={() => setTab("submissions")} />}
        {!restrictedTabs.has("certificate") && <SidebarLink icon={Award} label="Certificate" active={tab === "certificate"} onClick={() => setTab("certificate")} />}
        {!restrictedTabs.has("studentId") && <SidebarLink icon={IdCardIcon} label="Student ID" active={tab === "studentId"} onClick={() => setTab("studentId")} />}
        {!restrictedTabs.has("chat") && <SidebarLink icon={MessageCircle} label="Chat" active={tab === "chat"} onClick={() => setTab("chat")} />}
        {!restrictedTabs.has("community") && <SidebarLink icon={Users} label="Community" active={tab === "community"} onClick={() => setTab("community")} />}
        {!restrictedTabs.has("notice") && <SidebarLink icon={Megaphone} label="Notice Board" active={tab === "notice"} onClick={() => setTab("notice")} />}
      </div>
    </>
  );
  if (allowedTabs.length === 0) return (
    <DashboardShell sidebar={sidebar} maxWidth={880}>
      <div className="card rounded-2xl p-10 text-center"><div className="f-display text-[20px] mb-2" style={{ fontWeight: 600 }}>Access to this course has been paused.</div><div className="text-[14px]" style={{ color: "var(--mut)" }}>Reach out to the Room if you think this isn't right.</div></div>
    </DashboardShell>
  );
  return (
    <DashboardShell page={`${tab}${openModuleId}${openTaskId}${capOpen}`} sidebar={sidebar} maxWidth={1200}>
        <div className="flex justify-end mb-4"><NotifBell items={notifItems} seen={notifSeen} onMarkSeen={onMarkSeen} cleared={notifCleared} onClear={onClearNotif} /></div>

        {tab === "path" && openModuleId === null && capOpen && last.task && <CapstonePage key={`${last.sub?.round ?? "new"}-${last.step === "back"}`} info={last} student={student} course={course} taskStore={taskStore} onBack={() => { setCapOpen(false); window.scrollTo(0, 0); }} onCertificate={goCertificate} />}
        {tab === "path" && openModuleId === null && !(capOpen && last.task) && (
          <>
            <div className="mb-10"><div className="f-label text-[12px] mb-2 accent-text">{sent(course.title)}</div><h1 className="f-display text-[34px] mb-2" style={{ fontWeight: 600 }}>{!course.modules.length ? "Lessons are being added." : enrollment.completedModuleIds.length >= course.modules.length ? ({ open: "One step left: your capstone.", back: "Your capstone was sent back.", in: "Your capstone is with Fidelia.", low: "Your capstone needs more work.", passed: last.cert === "ready" ? "Your certificate is ready." : "You passed your capstone." }[last.step] || "All modules complete.") : `Module ${enrollment.completedModuleIds.length + 1} of ${course.modules.length}.`}</h1></div>
            {capFirst && <div className="rounded-2xl p-8 mb-8 flex items-center justify-between flex-wrap gap-4" style={{ background: "var(--fill)", color: "#fff" }}><div className="min-w-0" style={{ flex: "1 1 240px" }}><div className="text-[22px]" style={{ fontWeight: 600 }}>{last.step === "passed" ? (last.cert === "ready" ? "Well done. You finished the course." : "Your certificate is being prepared.") : last.task.title}</div>{last.step === "open" && last.due && <div className="text-[15px] mt-1" style={{ color: "#E4DDF7" }}>Due {new Date(last.due).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</div>}</div><button onClick={last.step === "passed" && last.cert === "ready" && goCertificate ? goCertificate : goCapstone} className="rounded-full px-6 text-[16px] flex items-center gap-2 shrink-0" style={{ background: "#fff", color: "#54408F", fontWeight: 600, minHeight: 50 }}>{last.step === "passed" && last.cert === "ready" && goCertificate ? "Go to my certificate" : last.step === "open" ? "Open my capstone" : last.step === "back" ? "See what to fix" : "See my capstone"} <ArrowRight size={17} /></button></div>}
            {course.modules.length > 0 && !capFirst && <div className="card rounded-2xl p-8 mb-8 flex items-center justify-between flex-wrap gap-4" style={{ background: "var(--fill)" }}><div><div className="f-label text-[11px] mb-2" style={{ color: "#CDE8F5" }}>{enrollment.completedModuleIds.length >= course.modules.length ? "Done" : "Continue"}</div><div className="f-display text-[22px]" style={{ color: "#FAF6EC", fontWeight: 600 }}>{course.modules[Math.min(enrollment.completedModuleIds.length, course.modules.length - 1)]?.title}</div></div><button onClick={() => setOpenModuleId(course.modules[Math.min(enrollment.completedModuleIds.length, course.modules.length - 1)].id)} className="rounded-full px-6 py-3 text-[15px] flex items-center gap-2 shrink-0" style={{ background: "var(--panel)", color: "var(--accent)", fontWeight: 600 }}>{enrollment.completedModuleIds.length >= course.modules.length ? "Review" : "Resume lesson"} <ArrowRight size={16} /></button></div>}
            <div className="card rounded-2xl p-8"><div className="f-label text-[12px] mb-6" style={{ color: "var(--mut)" }}>Your path</div><Spine course={course} enrollment={enrollment} onOpen={(id) => setOpenModuleId(id)} /><CapstoneSteps info={last} onCapstone={goCapstone} onCertificate={goCertificate} /></div>
          </>
        )}
        {tab === "path" && openModuleId !== null && (() => {
          // A module reviewed and approved by an admin in a separate session
          // never triggers the in-session "well done" screen below (that only
          // fires for a submission judged the instant it's made) -- the
          // student would otherwise have to notice on their own that a
          // module quietly unlocked. Reusing the same notifSeen id as the
          // bell notification means this shows exactly once, right when they
          // open that module, and never again once acknowledged.
          const openMod = course.modules.find((m) => m.id === openModuleId);
          const approvalNotifId = `modapproved-${enrollment.id}-${openModuleId}`;
          const justApproved = !!openMod && enrollment.completedModuleIds.includes(openModuleId) && ["written", "file-upload", "milestone"].includes(openMod.testType) && !notifSeen.includes(approvalNotifId);
          return (
            <LessonView
              course={course} enrollment={enrollment} student={student} updateEnrollment={updateEnrollment}
              onBack={() => setOpenModuleId(null)}
              onNext={() => setOpenModuleId(course.modules[enrollment.completedModuleIds.length]?.id ?? null)}
              moduleId={openModuleId}
              justApproved={justApproved}
              onAcknowledgeApproval={() => onMarkSeen([approvalNotifId])}
            />
          );
        })()}

        {tab === "meetings" && (() => {
          const now = Date.now();
          const inWindow = (mt) => meetingsFilter === "past" ? (mt.date && new Date(mt.date).getTime() < now) : !mt.date || new Date(mt.date).getTime() >= now;
          const generalMeetings = (course.generalMeetings || []).filter((mt) => (mt.assignedStudentIds || []).includes(student.id) && inWindow(mt));
          // Same cohort check as the per-module tab -- a meeting with no
          // cohort set is old data and stays visible to everyone, same as
          // it always was; one that does have a cohort only shows to that
          // cohort, so a module shared across cohorts doesn't leak a class
          // session meant for a different one.
          const myCohortMeeting = (mt) => !mt.cohortId || mt.cohortId === myCohortId;
          const grouped = course.modules.map((m, i) => ({
            module: m,
            index: i,
            meetings: (m.meetings || []).filter((mt) => inWindow(mt) && myCohortMeeting(mt)),
          })).filter((g) => g.meetings.length > 0);
          function renderMeetingCard(mt) {
            const expanded = expandedMeetingId === mt.id;
            const hasRecording = mt.recordingLink || mt.recordingFile;
            return (
              <div key={mt.id} className="card rounded-xl overflow-hidden">
                <button onClick={() => setExpandedMeetingId(expanded ? null : mt.id)} className="w-full flex items-center justify-between px-5 py-4 text-left">
                  <div><div className="text-[14px]" style={{ fontWeight: 600 }}>{mt.label}</div><div className="text-[12px] flex items-center gap-1.5 mt-0.5" style={{ color: "var(--mut)" }}><Clock size={12} /> {mt.date ? new Date(mt.date).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Date to be confirmed"}</div></div>
                  <div className="flex items-center gap-3">
                    {mt.link && <a href={mt.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="btn-primary rounded-full px-4 py-2 text-[13px]">Join class</a>}
                    {hasRecording && <ChevronDown size={16} color="var(--mut2)" style={{ transform: expanded ? "rotate(180deg)" : "none" }} />}
                  </div>
                </button>
                {expanded && hasRecording && (
                  <div className="px-5 py-4 flex items-center gap-2" style={{ background: "var(--panel)", borderTop: "1px solid var(--line)" }}>
                    <span className="f-label text-[10px]" style={{ color: "var(--mut2)" }}>Recording:</span>
                    {mt.recordingLink && <a href={mt.recordingLink} target="_blank" rel="noreferrer" className="text-[12px] accent-text" style={{ fontWeight: 600 }}>View recording</a>}
                    {mt.recordingFile && <a href={mt.recordingFile.dataUrl} download={mt.recordingFile.name} className="text-[12px] accent-text flex items-center gap-1" style={{ fontWeight: 600 }}><Download size={11} /> {mt.recordingFile.name}</a>}
                  </div>
                )}
              </div>
            );
          }
          return (
            <>
              <SectionHeader eyebrow="All classes" title="Virtual Meetings" />
              <div className="flex items-center gap-2 mb-8">
                <button onClick={() => setMeetingsFilter("upcoming")} className="f-label text-[11px] px-4 py-2 rounded-full" style={{ background: meetingsFilter === "upcoming" ? "var(--fill)" : "var(--tint)", color: meetingsFilter === "upcoming" ? "#FAF6EC" : "var(--mut)" }}>Upcoming</button>
                <button onClick={() => setMeetingsFilter("past")} className="f-label text-[11px] px-4 py-2 rounded-full" style={{ background: meetingsFilter === "past" ? "var(--fill)" : "var(--tint)", color: meetingsFilter === "past" ? "#FAF6EC" : "var(--mut)" }}>Past</button>
              </div>
              {grouped.length === 0 && generalMeetings.length === 0 && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>No {meetingsFilter} classes right now.</div>}
              {generalMeetings.length > 0 && (
                <div className="mb-8">
                  <div className="f-label text-[12px] mb-3" style={{ color: "var(--mut)" }}>Just for you</div>
                  <div className="flex flex-col gap-2">{generalMeetings.map(renderMeetingCard)}</div>
                </div>
              )}
              {grouped.map((g) => (
                <div key={g.module.id} className="mb-8">
                  <div className="f-label text-[12px] mb-3" style={{ color: "var(--mut)" }}>Module {String(g.index + 1).padStart(2, "0")} — {sent(g.module.title)}</div>
                  <div className="flex flex-col gap-2">{g.meetings.map(renderMeetingCard)}</div>
                </div>
              ))}
            </>
          );
        })()}

        {tab === "library" && (() => {
          const myResources = resources.filter((r) => r.courseId === course.id || r.visibility === "all" || (r.visibility === "cohort" && cohorts.find((c) => c.id === r.cohortId)?.courseIds.includes(course.id)));
          const libraryFolders = [...new Set(myResources.map((r) => r.folder))];
          // "All" lists every resource together in one grid rather than a
          // section per folder -- a folder with only a couple of items
          // still claimed a whole row of its own, so "All" read as a tall,
          // half-empty vertical stack instead of a dense grid.
          const visibleResources = libraryFolder === "all" ? myResources : myResources.filter((r) => r.folder === libraryFolder);
          return (
            <>
              <SectionHeader eyebrow="Always open" title="Resource library" />
              {libraryFolders.length > 1 && (
                <div className="flex items-center gap-2 mb-6 flex-wrap">
                  <button onClick={() => setLibraryFolder("all")} className="f-label text-[11px] px-4 py-2 rounded-full" style={{ background: libraryFolder === "all" ? "var(--fill)" : "var(--tint)", color: libraryFolder === "all" ? "#FAF6EC" : "var(--mut)" }}>All</button>
                  {libraryFolders.map((f) => <button key={f} onClick={() => setLibraryFolder(f)} className="f-label text-[11px] px-4 py-2 rounded-full" style={{ background: libraryFolder === f ? "var(--fill)" : "var(--tint)", color: libraryFolder === f ? "#FAF6EC" : "var(--mut)" }}>{sent(f)}</button>)}
                </div>
              )}
              {myResources.length === 0 && <div className="text-[15px]" style={{ color: "var(--mut2)" }}>No resources here yet.</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {visibleResources.map((r) => (
                  <div key={r.id} className="card rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-center gap-3"><FileText size={18} color="var(--accent)" className="shrink-0" /><div className="text-[15px]" style={{ fontWeight: 600 }}>{r.title}</div></div>
                    <div className="text-[12px]" style={{ color: "var(--mut)" }}>{r.description.slice(0, 90)}{r.description.length > 90 ? "…" : ""}</div>
                    <button onClick={() => setViewingResourceId(r.id)} className="btn-soft rounded-full px-4 py-2 text-[12px] flex items-center gap-1.5 self-start mt-auto" style={{ fontWeight: 600 }}><Eye size={13} /> View</button>
                  </div>
                ))}
              </div>
              {viewingResourceId && <ResourceDetail resource={resources.find((r) => r.id === viewingResourceId)} onClose={() => setViewingResourceId(null)} />}
            </>
          );
        })()}

        {tab === "tasks" && (openTask ? <TaskDetailStudent task={openTask} student={student} allStudents={allStudents} setTasks={setTasks} onBack={() => setOpenTaskId(null)} courseName={course.title} /> : <><SectionHeader eyebrow="Assigned to you" title="Tasks" />{myTasks.length === 0 && <div className="text-[15px]" style={{ color: "var(--mut2)" }}>No tasks assigned yet.</div>}<div className="flex flex-col gap-3">{myTasks.map((t) => { const sub = t.submissions[student.id]; return <button key={t.id} onClick={() => t.isCapstone ? goCapstone() : setOpenTaskId(t.id)} className="card card-pop rounded-xl p-5 text-left"><div className="flex items-center justify-between mb-1.5"><div className="text-[16px]" style={{ fontWeight: 600 }}>{t.title}</div>{sub ? <span className="f-code text-[10px] px-2.5 py-1 rounded-full tint-badge">{sent(sub.status)}</span> : !t.isCapstone && t.deadlineAt && Date.now() > new Date(t.deadlineAt).getTime() ? <span className="f-code text-[10px] flex items-center gap-1" style={{ color: "var(--bad)" }}><Clock size={11} /> Closed</span> : <span className="f-code text-[10px] flex items-center gap-1" style={{ color: "var(--mut2)" }}><Clock size={11} /> {t.deadlineAt ? new Date(t.deadlineAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : `${t.dueInDays}D LEFT`}</span>}</div><RichText html={t.description} className="rich-content text-[14px] line-clamp-2" style={{ color: "var(--mut)" }} /></button>; })}</div></>)}

        {tab === "submissions" && <MySubmissions student={student} course={course} tasks={tasks} onRedoTask={(id) => { if (last.task?.id === id) return goCapstone(); setTab("tasks"); setOpenTaskId(id); }} onRedoQuickCheck={(moduleId) => { setTab("path"); setOpenModuleId(moduleId); }} />}

        {tab === "certificate" && <><SectionHeader eyebrow="Your achievement" title="Certificate" /><CertificateTab course={course} enrollment={enrollment} student={student} tasks={tasks} setStudents={setStudents} /></>}

        {tab === "studentId" && <><SectionHeader eyebrow="Print & go" title="Student ID" /><StudentIdTab course={course} cohort={cohorts?.find((c) => c.id === myCohortId)} student={student} setStudents={setStudents} template={brand?.idCardTemplate} /></>}

        {tab === "chat" && (
          <>
            <SectionHeader eyebrow="Talk to your tutor" title="Chat" />
            <ChatLayout
              people={[{ id: "admin", name: "Fidelia (Tutor)", strong: true }, ...peers.map((p) => ({ id: p.id, name: p.name }))]}
              activeId={activePeer} mobileOpen={chatOpen} onSelect={(id) => { setActivePeer(id); setChatOpen(true); }} onBack={() => setChatOpen(false)}
              messages={thread.map((m) => ({ mine: m.from === student.id, text: m.text, at: m.at }))}
              msg={msg} setMsg={setMsg} onSend={sendMsg}
            />
          </>
        )}
        {tab === "community" && <CommunityPanel community={community} setCommunity={setCommunity} authorName={student.name} authorId={student.id} allStudents={peers} cohortId={myCohortId} />}
        {tab === "notice" && <><SectionHeader eyebrow="From the creator" title="Notice Board" /><div className="flex flex-col gap-3">{notices.filter((n) => !n.courseId || n.courseId === "all" || n.courseId === course.id).reverse().map((a) => { const seen = (a.seenBy || []).includes(student.id); return (
          <div key={a.id} className="card rounded-xl p-5">
            <div className="f-label text-[11px] mb-2 accent-text">The creator</div>
            <RichText html={noticeHtml(a.text)} className="rich-content text-[16px] mb-3" />
            <button onClick={() => toggleSeenNotice(a.id)} className="rounded-full px-3.5 py-1.5 text-[12px] flex items-center gap-1.5" style={{ background: seen ? "var(--fill)" : "var(--tint)", color: seen ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}><Check size={12} /> {seen ? "You've seen this" : "Mark as seen"}</button>
          </div>
        ); })}</div></>}
    </DashboardShell>
  );
}
// When the course has a template set up, this replaces the old
// upload-per-student flow entirely -- eligibility (same rule the
// gradebook uses) decides locked vs. unlocked, and the name gets baked
// onto the admin's image right here rather than anyone uploading a file
// per student. A course with no template still gets the original
// manual certificateReady/certificateFile behavior, untouched.
export function CertificateTab({ course, enrollment, student, tasks, setStudents }) {
  const template = course.certificateTemplate;
  // Hooks run every render regardless of which branch below ends up
  // rendering -- the effect itself is a no-op (via the `template &&
  // elig.eligible` guard) whenever there's no template or the student
  // isn't eligible yet, rather than being skipped by an early return.
  const elig = template ? courseEligibility(tasks, course, enrollment, student.id) : null;
  // Rendered and shown even while locked (blurred, behind the padlock) --
  // like Meko Meko's own certificate screen, seeing your own name already
  // sitting there is part of what makes "not yet eligible" feel like
  // something you're working toward rather than a blank wall.
  const [finalUrl, setFinalUrl] = useState(null);

  // The issue date is fixed the moment someone first becomes eligible, not
  // whatever day they happen to open this tab or finally click download --
  // written once into the enrollment itself so it can never drift later.
  useEffect(() => {
    if (!template || !elig.eligible || enrollment.certificateIssuedAt) return;
    setStudents((prev) => prev.map((s) => s.id !== student.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id !== enrollment.id ? e : { ...e, certificateIssuedAt: new Date().toISOString() }) }));
  }, [template, elig?.eligible, enrollment.certificateIssuedAt, enrollment.id, student.id, setStudents]);

  useEffect(() => {
    if (!template) { setFinalUrl(null); return; }
    let cancelled = false;
    let objectUrl = null;
    renderCertificate(template.file.dataUrl, {
      name: enrollment.certificateName || student.name,
      namePos: template.namePos,
      fontSizePct: template.fontSizePct,
      // Before they're actually eligible there's no real issue date yet --
      // today's date previews where it'll sit, same as the name does.
      date: template.includeDate ? formatIssueDate(enrollment.certificateIssuedAt || new Date().toISOString()) : null,
      datePos: template.datePos,
      dateFontSizePct: template.dateFontSizePct,
    }).then((url) => { if (cancelled) { URL.revokeObjectURL(url); return; } objectUrl = url; setFinalUrl(url); }).catch((e) => console.error("renderCertificate failed", e));
    // Each re-render (a dragged position changing, a new name) makes a new
    // blob: URL -- revoke the one this effect made so they don't pile up
    // in memory across edits.
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [template, template?.file.dataUrl, template?.namePos.xPct, template?.namePos.yPct, template?.fontSizePct, template?.includeDate, template?.datePos?.xPct, template?.datePos?.yPct, template?.dateFontSizePct, student.name, enrollment.certificateName, enrollment.certificateIssuedAt]);

  if (!template) {
    return enrollment.certificateReady && enrollment.certificateFile ? (
      <div className="card rounded-2xl p-10 text-center" style={{ background: "color-mix(in srgb, var(--accent) 16%, var(--card))" }}>
        <Award size={40} color="var(--accent)" className="mx-auto mb-4" />
        <div className="f-display text-[22px] mb-2" style={{ fontWeight: 600 }}>Certificate of Completion</div>
        <div className="text-[14px] mb-6" style={{ color: "var(--ink2)" }}>{course.title} — issued to {enrollment.certificateName || student.name}</div>
        <a href={enrollment.certificateFile} download className="btn-primary rounded-full px-6 py-3 text-[14px] inline-block">Download certificate</a>
      </div>
    ) : (
      <div className="card rounded-2xl p-10 text-center">
        <Award size={32} color="var(--line2)" className="mx-auto mb-3" />
        <div className="text-[15px]" style={{ color: "var(--mut2)" }}>Not yet available. Finish every module and pass your capstone, and it will be issued here.</div>
      </div>
    );
  }
  return (
    <div className="card rounded-2xl p-6 max-w-[460px] mx-auto">
      <div className="relative rounded-xl overflow-hidden mb-5" style={{ border: "1px solid var(--line)" }}>
        <img src={finalUrl || template.file.dataUrl} alt="" style={{ display: "block", width: "100%", filter: elig.eligible ? "none" : "blur(2px)" }} />
        {!elig.eligible && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2" style={{ background: "rgba(38,32,25,.6)" }}>
            <Lock size={26} color="#fff" />
            <span className="f-code text-[11px]" style={{ color: "#fff", fontWeight: 600, letterSpacing: "0.04em" }}>Locked</span>
          </div>
        )}
      </div>
      <div className="mb-2"><div className="flex items-center justify-between text-[12px] mb-1"><span style={{ color: "var(--mut)" }}>Course progress</span><span className="f-code" style={{ fontWeight: 600 }}>{elig.coursePct}%</span></div><div className="progress-track" style={{ height: 7 }}><div className="progress-fill" style={{ width: `${elig.coursePct}%` }} /></div></div>
      {elig.capstone.hasCapstone && <div className="mb-4"><div className="flex items-center justify-between text-[12px] mb-1"><span style={{ color: "var(--mut)" }}>Capstone score</span><span className="f-code" style={{ fontWeight: 600 }}>{elig.capstone.label}</span></div><div className="progress-track" style={{ height: 7 }}><div className="progress-fill" style={{ width: `${Math.min(100, elig.capstone.pct)}%`, background: elig.capstone.passed ? undefined : "var(--warn)" }} /></div></div>}
      {elig.eligible ? (
        // An em dash in the download filename silently breaks it in
        // Chromium -- the browser falls back to a bare "download" with no
        // name or extension instead of erroring, so this is easy to miss
        // testing on desktop. A plain hyphen is the safe, boring choice.
        <a href={finalUrl || "#"} download={`${enrollment.certificateName || student.name} - Certificate.png`} className="btn-primary rounded-full px-6 py-3 text-[14px] w-full text-center block" style={{ opacity: finalUrl ? 1 : 0.5, pointerEvents: finalUrl ? "auto" : "none" }}>{finalUrl ? "Download certificate" : "Preparing…"}</a>
      ) : elig.held ? (
        <div className="f-code text-[11px] text-center" style={{ color: "var(--mut2)" }}>Your certificate is being finalized — check back soon.</div>
      ) : (
        <div className="f-code text-[11px] text-center" style={{ color: "var(--mut2)" }}>Needs 100% course progress{" and 80% or more in your capstone to unlock."}</div>
      )}
    </div>
  );
}

// One shared template for the whole Room (brand.idCardTemplate), rendered
// per-course since Programme is the only thing that differs between a
// student's cards -- Name, Student ID and Cohort are the student's own and
// stay identical no matter which course tab this is opened from. The photo
// is the student's single profile photo (same one editable on their
// Profile page), reused across every course's card rather than uploaded
// again per course -- there's no reason a student would want a different
// photo per enrollment.
// Switching tabs unmounts this component (EnrollmentDashboard only
// renders the active tab), so without this, re-opening "Student ID"
// re-ran the whole canvas composite from scratch every single time --
// the actual source of "it takes a moment before it shows", since the
// card looked blank (the bare template) until that finished. Caching
// the finished blob URL by everything that can change its pixels means
// a revisit with nothing new to draw shows the already-built card
// immediately, no re-render needed. Deliberately never revoked here --
// the blob URL needs to outlive this component's own mounts, since
// that's exactly the point; the browser reclaims it on reload.
const idCardCache = new Map();
function StudentIdTab({ course, cohort, student, setStudents, template }) {
  const cacheKey = template ? JSON.stringify([template.file.dataUrl, template.photoBox, template.namePos, template.idPos, template.programmePos, template.cohortPos, template.fontSizePct, student.photo?.dataUrl, student.name, student.studentId, course.title, cohort?.name]) : null;
  const [finalUrl, setFinalUrl] = useState(() => (cacheKey && idCardCache.get(cacheKey)) || null);
  const [error, setError] = useState("");
  const [photoUploading, setPhotoUploading] = useState(false); const [again, setAgain] = useState(0);
  // Uploads to real Storage and saves a real URL, same fix as every other
  // upload in the app (course images, slide decks, rich-text images) --
  // a phone photo straight off the camera can be several MB, and this used
  // to embed it as a base64 "data:" string directly in the student's own
  // row. A save that size is slow and, on a weak connection, can fail
  // outright -- which looked exactly like "I uploaded my photo but it
  // keeps disappearing," since the picked photo showed in the browser for
  // that moment but the save behind it never actually finished.
  async function onPhotoPick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhotoUploading(true); setError("");
    try {
      const url = await uploadFile(await compressImage(f, { maxDim: 800 }));
      setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, photo: { name: f.name, dataUrl: url } } : s));
    } catch (err) {
      console.error("photo upload failed", err);
      setError("Photo upload failed — check your connection and try again.");
    } finally {
      setPhotoUploading(false);
    }
  }
  useEffect(() => {
    if (!template) { setFinalUrl(null); return; }
    const cached = idCardCache.get(cacheKey);
    if (cached) { setFinalUrl(cached); return; }
    let cancelled = false;
    setError("");
    renderIdCard(template.file.dataUrl, student.photo?.dataUrl || null, {
      name: student.name, studentId: student.studentId, programme: course.title, cohort: cohort?.name || "",
      photoBox: template.photoBox, namePos: template.namePos, idPos: template.idPos, programmePos: template.programmePos, cohortPos: template.cohortPos, fontSizePct: template.fontSizePct,
    }).then((url) => {
      if (cancelled) { URL.revokeObjectURL(url); return; }
      idCardCache.set(cacheKey, url);
      setFinalUrl(url);
    }).catch((e) => { console.error("renderIdCard failed", e); if (!cancelled) { setFinalUrl(null); setError("Your card didn't finish loading. Check your internet and try again. If it still happens, change the photo."); } });
    return () => { cancelled = true; };
  }, [cacheKey, again]);

  if (!template) {
    return (
      <div className="card rounded-2xl p-10 text-center">
        <IdCardIcon size={32} color="var(--line2)" className="mx-auto mb-3" />
        <div className="text-[15px]" style={{ color: "var(--mut2)" }}>Not set up yet — check back once the Room has your ID card ready.</div>
      </div>
    );
  }
  return (
    <div className="card rounded-2xl p-6 max-w-[460px] mx-auto">
      <div className="relative rounded-xl overflow-hidden mb-5" style={{ border: "1px solid var(--line)" }}>
        <img src={finalUrl || template.file.dataUrl} alt="" style={{ display: "block", width: "100%" }} />
      </div>
      {!student.photo && <div className="text-[13px] mb-4 text-center" style={{ color: "var(--mut2)" }}>Add a photo below to finish your card.</div>}
      {error && <div className="text-[14px] mb-4 text-center" role="alert" style={{ color: "var(--bad)" }}>{error} {!finalUrl && <button onClick={() => { setError(""); setAgain((n) => n + 1); }} className="underline underline-offset-4 px-2" style={{ minHeight: 44, fontWeight: 600 }}>Try again</button>}</div>}
      <div className="flex items-center gap-3 flex-wrap justify-center">
        <label className="btn-soft rounded-full px-5 py-2.5 text-[14px]" style={{ fontWeight: 600, cursor: photoUploading ? "default" : "pointer", opacity: photoUploading ? 0.7 : 1 }}>{photoUploading ? "Uploading…" : student.photo ? "Change photo" : "Upload your photo"}<input type="file" accept="image/*" onChange={onPhotoPick} style={{ display: "none" }} disabled={photoUploading} /></label>
        <a href={finalUrl || "#"} download={`${student.name} - FJ Room ID.png`} className="btn-primary rounded-full px-6 py-2.5 text-[14px]" style={{ opacity: finalUrl && student.photo ? 1 : 0.5, pointerEvents: finalUrl && student.photo ? "auto" : "none" }}>{finalUrl || error ? "Download ID card" : "Preparing…"}</a>
      </div>
    </div>
  );
}
// The student's own record of everything they've handed in for this course:
// the same folders the admin inbox uses, read-only. The only way anything
// here changes is if it's sent back -- then the row offers a way back in to
// redo it.
export function MySubmissions({ student, course, tasks, onRedoTask, onRedoQuickCheck }) {
  const [folder, setFolder] = useState("all");
  const [kind, setKind] = useState("all");
  const [openId, setOpenId] = useState(null);
  const items = buildSubmissionItems(student, tasks.filter((t) => t.courseId === course.id), [course]).filter((i) => i.courseId === course.id);
  const byKind = items.filter((i) => kind === "all" || i.kind === kind);
  const inFolder = (f) => byKind.filter((i) => f === "all" || i.folder === f);
  const folders = [{ key: "all", label: "All" }, { key: "awaiting", label: "Waiting for review" }, { key: "rework", label: "Needs rework" }, { key: "approved", label: "Approved" }];
  const shown = inFolder(folder);
  const open = openId ? items.find((i) => i.id === openId) : null;
  const pill = (on, onClick, label, n) => <button key={label} onClick={onClick} className="f-label text-[12px] px-4 py-2 rounded-full flex items-center gap-2" style={{ background: on ? "var(--fill)" : "var(--tint)", color: on ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{label}{n != null && <span className="f-code text-[10px] rounded-full px-1.5" style={{ background: on ? "rgba(250,246,236,.25)" : "var(--line)" }}>{n}</span>}</button>;
  if (open) {
    return (
      <div className="max-w-[720px]">
        <button onClick={() => setOpenId(null)} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to my submissions</button>
        <div className="card rounded-2xl p-7">
          <div className="flex items-center gap-2 flex-wrap mb-2"><SubmissionBadges it={open} viewer="student" /></div>
          <div className="f-display text-[22px]" style={{ fontWeight: 600 }}>{open.title}</div>
          <div className="text-[12.5px] mt-1 mb-4" style={{ color: "var(--mut)" }}>{[open.course, open.at ? formatDateTime(open.at) : null].filter(Boolean).join(" · ")}</div>
          <div className="flex items-center gap-2 mb-5"><span className="f-code text-[11px] px-2.5 py-1 rounded-full" style={{ background: "var(--tint)", color: submissionStatusColor(open.status), fontWeight: 600 }}>{sent((open.label || ""))}</span>{open.score != null && <span className="f-code text-[12px]" style={{ fontWeight: 600 }}>{open.score}%</span>}</div>
          <div className="flex flex-col gap-3 mb-5"><SubmissionBody it={open} viewer="student" /></div>
          {open.folder === "awaiting" && <div className="text-[13px] rounded-lg px-4 py-3" style={{ background: "var(--panel)", color: "var(--mut)" }}>Waiting for Fidelia to review this.</div>}
          {open.folder === "rework" && open.kind === "task" && <button onClick={() => onRedoTask(open.task.id)} className="btn-primary rounded-lg px-5 py-2.5 text-[13px]">Open this task to resubmit</button>}
          {open.folder === "rework" && open.kind === "quick" && <button onClick={() => onRedoQuickCheck(open.q.moduleId)} className="btn-primary rounded-lg px-5 py-2.5 text-[13px]">Go to this module to redo the quick check</button>}
        </div>
      </div>
    );
  }
  return (
    <>
      <SectionHeader eyebrow="What you've handed in" title="My Submissions" />
      <div className="flex items-center gap-2 flex-wrap mb-3"><span className="f-label text-[11px]" style={{ color: "var(--mut2)" }}>Show</span>{pill(kind === "all", () => setKind("all"), "Tasks & quick checks")}{pill(kind === "task", () => setKind("task"), "Tasks")}{pill(kind === "quick", () => setKind("quick"), "Quick checks")}</div>
      <div className="flex items-center gap-2 flex-wrap mb-5">{folders.map((f) => pill(folder === f.key, () => setFolder(f.key), f.label, inFolder(f.key).length))}</div>
      {shown.length === 0 && <div className="text-[15px]" style={{ color: "var(--mut2)" }}>{items.length === 0 ? "You haven't handed in anything yet." : "Nothing in this folder."}</div>}
      <div className="flex flex-col gap-2">{shown.map((it) => (
        <button key={it.id} onClick={() => setOpenId(it.id)} className="w-full text-left rounded-lg px-4 py-3 flex items-center justify-between gap-3 flex-wrap" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          <div className="min-w-0"><div className="flex items-center gap-2 flex-wrap"><SubmissionBadges it={it} viewer="student" /><span className="text-[14px]" style={{ fontWeight: 600 }}>{it.title}</span></div><div className="text-[11.5px] mt-0.5" style={{ color: "var(--mut2)" }}>{it.at ? formatDateTime(it.at) : ""}{it.folder == null ? " · earlier attempt" : ""}</div></div>
          <div className="flex items-center gap-2 shrink-0"><span className="f-code text-[10px]" style={{ color: submissionStatusColor(it.status), fontWeight: 600 }}>{sent((it.label || ""))}</span>{it.score != null && <span className="f-code text-[11px]" style={{ fontWeight: 600 }}>{it.score}%</span>}<ChevronRight size={15} color="var(--mut2)" /></div>
        </button>
      ))}</div>
    </>
  );
}
export function TaskDetailStudent({ task, student, allStudents, setTasks, onBack, courseName }) {
  const [note, setNote] = useState(""); const sub = task.submissions[student.id];
  const hasLinks = task.requiredLinks?.length > 0;
  // One entry per required link, keyed by its position in task.requiredLinks
  // (stable for a saved task -- rows aren't reordered after students start
  // seeing them). Each gets checked against that link type's own pattern as
  // the student types, same rule the admin side previews when building it.
  const [links, setLinks] = useState(() => (task.requiredLinks || []).map(() => ""));
  // Only used once a submission already exists and a link has been sent
  // back -- keyed by link index, not one shared field, since several links
  // could be flagged for resubmission at once.
  const [resubmitDrafts, setResubmitDrafts] = useState({});
  const isPastDeadline = task.deadlineAt ? Date.now() > new Date(task.deadlineAt).getTime() : false;
  function submit() {
    if (isPastDeadline) return;
    if (hasLinks) {
      const linksObj = {}; links.forEach((v, i) => { linksObj[i] = v; });
      setTasks((prev) => prev.map((t) => t.id !== task.id ? t : { ...t, submissions: { ...t.submissions, [student.id]: { status: "needs review", links: linksObj, linkGrades: {}, note: "", score: null, round: 0, submittedAt: Date.now(), lastActivityAt: Date.now() } } }));
    } else {
      if (!note.trim()) return;
      setTasks((prev) => prev.map((t) => t.id !== task.id ? t : { ...t, submissions: { ...t.submissions, [student.id]: { status: "in review", note, score: null, submittedAt: Date.now(), lastActivityAt: Date.now() } } }));
    }
    notifyAdminTaskSubmitted({ studentName: student.name, taskTitle: task.title, courseName });
  }
  // Resubmitting one flagged link only reopens that link -- every other
  // link keeps whatever the admin already decided, so nothing already
  // approved gets re-reviewed just because one other link came back.
  function resubmitLink(i) {
    const newUrl = (resubmitDrafts[i] || "").trim();
    if (!newUrl) return;
    setTasks((prev) => prev.map((t) => {
      if (t.id !== task.id) return t;
      const prevSub = t.submissions[student.id];
      const nextSub = { ...prevSub, links: { ...prevSub.links, [i]: newUrl }, linkGrades: { ...prevSub.linkGrades, [i]: { decision: null, score: null, feedback: "" } }, round: (prevSub.round || 0) + 1, lastActivityAt: Date.now() };
      nextSub.status = deriveSubmissionStatus(t, nextSub);
      return { ...t, submissions: { ...t.submissions, [student.id]: nextSub } };
    }));
    setResubmitDrafts((p) => ({ ...p, [i]: "" }));
  }
  // A written answer sent back with a note: the student rewrites it and it
  // goes back for review. The earlier answer and the note are kept on
  // `history` so neither side loses what was said before.
  function resubmitWritten() {
    const text = (resubmitDrafts.note || "").trim();
    if (!text) return;
    setTasks((prev) => prev.map((t) => {
      if (t.id !== task.id) return t;
      const p0 = t.submissions[student.id];
      return { ...t, submissions: { ...t.submissions, [student.id]: { ...p0, status: "in review", note: text, score: null, round: (p0.round || 0) + 1, history: [...(p0.history || []), { note: p0.note, submittedAt: p0.submittedAt, feedback: p0.comment }], submittedAt: Date.now(), lastActivityAt: Date.now() } } };
    }));
    setResubmitDrafts((p) => ({ ...p, note: "" }));
    notifyAdminTaskSubmitted({ studentName: student.name, taskTitle: task.title, courseName });
  }
  const allLinksValid = hasLinks && task.requiredLinks.every((r, i) => {
    const type = LINK_TYPES.find((t) => t.key === r.type);
    return type && type.test(links[i] || "");
  });
  const others = task.assigned.filter((id) => id !== student.id).map((id) => allStudents.find((s) => s.id === id)?.name).filter(Boolean);
  const proofLabel = { link: "a link", image: "an image link", document: "a document link", text: "a written answer" }[task.proofType] || "your proof";
  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back to tasks</button>
      <div className="card rounded-2xl p-8">
        <div className="f-display text-[23px] mb-2" style={{ fontWeight: 600 }}>{task.title}</div>
        <RichText html={task.description} className="rich-content text-[15px] mb-4" style={{ color: "var(--ink2)" }} />
        {task.tools && <div className="text-[14px] mb-2" style={{ color: "var(--mut)" }}><strong>Tools:</strong> {task.tools}</div>}
        {task.files?.length > 0 && <div className="mb-4"><div className="f-label text-[11px] mb-2" style={{ color: "var(--mut)" }}>Files for this task</div><TaskFileList files={task.files} /></div>}
        {!hasLinks && <div className="text-[14px] mb-2" style={{ color: "var(--mut)" }}><strong>Submit:</strong> {proofLabel}</div>}
        {task.deadlineAt ? (
          <div className="f-code text-[11px] mb-1 flex items-center gap-1.5" style={{ color: isPastDeadline ? "var(--bad)" : "var(--mut2)" }}><Clock size={11} /> {isPastDeadline ? "Closed" : "Closes"} {new Date(task.deadlineAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</div>
        ) : (
          <div className="f-code text-[11px] mb-1 flex items-center gap-1.5" style={{ color: "var(--mut2)" }}><Clock size={11} /> DUE IN {task.dueInDays} DAYS</div>
        )}
        {others.length > 0 && <div className="text-[13px] mb-6" style={{ color: "var(--mut2)" }}>Also assigned to: {others.join(", ")}</div>}
        {sub ? (
          <div className="rounded-xl p-4 mt-2" style={{ background: "var(--panel)" }}>
            {sub.status === "approved" && hasLinks ? (
              <div className="rounded-xl p-4 mb-3" style={{ background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>
                <div className="f-label text-[11px] mb-1" style={{ color: "var(--mut)" }}>Your result</div>
                <div className="f-display text-[28px]" style={{ fontWeight: 600 }}>{sub.score}%</div>
                {sub.comment && <div className="text-[13.5px] mt-2 rounded-lg px-3 py-2.5" style={{ background: "var(--card)", color: "var(--ink2)" }}>"{sub.comment}"</div>}
                {task.isCapstone && <div className="text-[13px] mt-3 flex items-start gap-1.5" style={{ color: "var(--mut)" }}><Award size={14} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} /><span>This was your capstone — head to your <strong>Certificate</strong> tab to see where you stand.</span></div>}
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap"><span className="f-code text-[10px] tint-badge px-2.5 py-1 rounded-full">{sent(sub.status)}{sub.score != null ? ` · ${sub.score}%` : ""}</span>{sub.submittedAt && <span className="text-[11.5px]" style={{ color: "var(--mut2)" }}>Submitted {formatDateTime(sub.submittedAt)}</span>}</div>
            )}
            {sub.links && hasLinks ? (
              <div className="flex flex-col gap-2.5 mt-3">{task.requiredLinks.map((r, i) => {
                const grade = sub.linkGrades?.[i];
                const url = sub.links[i];
                if (!url) return null;
                if (grade?.decision === "approved") return (
                  <div key={i} className="rounded-lg px-3.5 py-2.5 text-[13.5px]" style={{ background: "var(--good-bg)" }}>
                    <div className="flex items-center gap-1.5"><span style={{ fontWeight: 600 }}>{r.label || r.type}</span> <span className="flex items-center gap-1" style={{ color: "var(--good)" }}><Check size={13} /> Approved · {grade.score}%</span></div>
                    {grade.feedback && <div className="text-[13px] mt-1.5 rounded-lg px-3 py-2" style={{ background: "var(--card)", color: "var(--ink2)" }}>"{grade.feedback}"</div>}
                  </div>
                );
                if (grade?.decision === "resubmit") return (
                  <div key={i} className="rounded-lg px-3.5 py-3 text-[13.5px]" style={{ background: "var(--warn-bg)" }}>
                    <div style={{ fontWeight: 600 }}>{r.label || r.type} — needs a resubmission</div>
                    {grade.feedback && <div className="text-[13px] mt-1.5 rounded-lg px-3 py-2" style={{ background: "var(--card)", color: "var(--ink2)" }}>"{grade.feedback}"</div>}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-2">
                      <input className="input-field rounded-lg px-3 py-2 text-[13.5px] flex-1 min-w-0" placeholder="Paste your new link…" value={resubmitDrafts[i] || ""} onChange={(e) => setResubmitDrafts((p) => ({ ...p, [i]: e.target.value }))} />
                      <button onClick={() => resubmitLink(i)} disabled={!(resubmitDrafts[i] || "").trim()} className="btn-primary rounded-lg px-4 py-2 text-[13px] sm:shrink-0 disabled:opacity-40">Resubmit</button>
                    </div>
                  </div>
                );
                return <a key={i} href={url} target="_blank" rel="noreferrer" className="text-[13.5px] accent-text flex items-center gap-1.5" style={{ fontWeight: 600 }}>{r.label || r.type} ↗</a>;
              })}</div>
            ) : (
              <div className="mt-3">
                <div className="text-[14px] whitespace-pre-wrap" style={{ overflowWrap: "anywhere", color: "var(--ink2)" }}>{sub.note}</div>
                {sub.comment && <div className="text-[13px] mt-3 rounded-lg px-3 py-2.5" style={{ background: sub.status === "waiting on student" ? "var(--warn-bg)" : "var(--card)", color: "var(--ink2)" }}><strong>Note from Fidelia:</strong> "{sub.comment}"</div>}
                {sub.status === "waiting on student" && (
                  <div className="mt-3">
                    <div className="text-[13.5px] mb-2" style={{ fontWeight: 600 }}>This needs another try — write your new answer below.</div>
                    <textarea className="input-field rounded-lg px-3 py-2.5 text-[14px] w-full" rows={4} placeholder="Your new answer…" value={resubmitDrafts.note || ""} onChange={(e) => setResubmitDrafts((p) => ({ ...p, note: e.target.value }))} />
                    <button onClick={resubmitWritten} disabled={!(resubmitDrafts.note || "").trim()} className="btn-primary rounded-lg px-5 py-2.5 text-[13px] mt-2 disabled:opacity-40">Resubmit</button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : isPastDeadline ? (
          <div className="rounded-xl p-4 mt-2 flex items-start gap-2.5" style={{ background: "var(--bad-bg)", color: "var(--bad)" }}>
            <Clock size={15} style={{ marginTop: 1, flexShrink: 0 }} />
            <span className="text-[13.5px]">This task closed on {new Date(task.deadlineAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}. Submission is no longer possible.</span>
          </div>
        ) : hasLinks ? (
          <div className="mt-4 flex flex-col gap-3">
            {task.requiredLinks.map((r, i) => {
              const type = LINK_TYPES.find((t) => t.key === r.type);
              const value = links[i] || "";
              const filled = value.trim().length > 0;
              const valid = filled && type?.test(value);
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="f-label text-[11px]" style={{ color: "var(--mut)" }}>{sent((r.label || type?.label || "Link"))}</span>
                    <span className="f-code text-[10px] px-2 py-0.5 rounded-full" style={{ background: !filled ? "var(--tint)" : valid ? "var(--good-bg)" : "var(--bad-bg)", color: !filled ? "var(--mut2)" : valid ? "var(--good)" : "var(--bad)" }}>{!filled ? "Not filled" : valid ? "✓ LOOKS RIGHT" : `Not a ${sent(type?.label)} LINK`}</span>
                  </div>
                  <input className="input-field rounded-lg px-3.5 py-2.5 text-[14px] w-full" placeholder={type?.placeholder} value={value} onChange={(e) => setLinks((prev) => prev.map((v, idx) => idx === i ? e.target.value : v))} />
                  {valid && <a href={value} target="_blank" rel="noreferrer" className="text-[12px] accent-text mt-1 inline-flex items-center gap-1" style={{ fontWeight: 600 }}>Preview ↗</a>}
                </div>
              );
            })}
            <button disabled={!allLinksValid} onClick={submit} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] mt-1 flex items-center gap-1.5 self-start"><UploadCloud size={14} /> Submit</button>
          </div>
        ) : (
          <div className="mt-4"><TextArea label={`Provide ${proofLabel}`} value={note} onChange={(e) => setNote(e.target.value)} /><button onClick={submit} className="btn-primary rounded-lg px-5 py-2.5 text-[14px] mt-3 flex items-center gap-1.5"><UploadCloud size={14} /> Submit</button></div>
        )}
      </div>
    </div>
  );
}
export function CommunityPanel({ community, setCommunity, authorName, authorId = "admin", allStudents, cohortId = "all" }) {
  const [text, setText] = useState(""); const [showMentions, setShowMentions] = useState(false);
  // Tracked by id as each name is picked (not re-parsed from the text
  // afterward) -- two people can share a first name, and re-scanning
  // "@Daniel" text could match the wrong "Daniel" or miss one typed by
  // hand without using the picker. Only picks made through this menu
  // ever notify anyone.
  const [mentionedIds, setMentionedIds] = useState([]);
  // A nudge only -- no post content in the email, same reasoning as the
  // task/quick-check notifications: it should pull them back into the
  // community, not let them read the whole thing from their inbox.
  function post() {
    if (!text.trim()) return;
    setCommunity((p) => [...p, { id: Date.now(), author: authorName, authorId, text, image: null, likes: 0, liked: false, comments: [], cohortId, mentionedIds }]);
    mentionedIds.forEach((id) => {
      if (id === authorId || id === "admin") return;
      const s = allStudents.find((x) => x.id === id);
      if (s) sendCommunityTaggedEmail({ email: s.email, name: s.name, fromName: authorName });
    });
    setText(""); setMentionedIds([]);
  }
  function toggleLike(id) { setCommunity((p) => p.map((post) => post.id === id ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) } : post)); }
  function addComment(id, ctext) { if (!ctext.trim()) return; setCommunity((p) => p.map((post) => post.id === id ? { ...post, comments: [...post.comments, { author: authorName, text: ctext }] } : post)); }
  const names = [{ id: "admin", name: "Fidelia" }, ...allStudents.map((s) => ({ id: s.id, name: s.name }))];
  const visible = community.filter((p) => cohortId === "all" || (p.cohortId || "all") === "all" || p.cohortId === cohortId);
  return (
    <>
      <SectionHeader eyebrow="Open discussion" title="Community" />
      <div className="card rounded-2xl p-6 mb-5 relative">
        <div className="f-display text-[18px] mb-1" style={{ fontWeight: 600 }}>Welcome to the Room community.</div>
        <div className="text-[14px] mb-4" style={{ color: "var(--mut)" }}>Drop your thoughts, wins, or questions.</div>
        <div className="flex gap-2 items-start">
          <input className="input-field rounded-lg px-4 py-2.5" placeholder="Share something with the cohort…" value={text} onChange={(e) => setText(e.target.value)} />
          <button onClick={() => setShowMentions((s) => !s)} className="btn-soft rounded-lg p-2.5 shrink-0"><AtSign size={16} /></button>
        </div>
        {showMentions && <div className="card rounded-lg p-2 mt-2 absolute z-10" style={{ width: 200 }}>{names.map((n, i) => <button key={i} onClick={() => { setText((t) => t + `@${n.name} `); setMentionedIds((m) => [...new Set([...m, n.id])]); setShowMentions(false); }} className="block w-full text-left px-3 py-1.5 text-[13px] rounded">{n.name}</button>)}</div>}
        <button onClick={post} className="btn-primary rounded-lg px-5 py-2 text-[14px] mt-3">Post</button>
      </div>
      <div className="flex flex-col gap-4">{[...visible].reverse().map((p) => <CommunityPost key={p.id} post={p} onLike={() => toggleLike(p.id)} onComment={(t) => addComment(p.id, t)} />)}</div>
    </>
  );
}
export function CommunityPost({ post, onLike, onComment }) {
  const [c, setC] = useState("");
  return (
    <div className="card rounded-xl p-5">
      <div className="f-label text-[11px] mb-2 accent-text">{sent(post.author)}</div>
      <div className="text-[15px] mb-3">{post.text}</div>
      {post.image && <img src={post.image} alt="" className="rounded-lg mb-3" style={{ maxWidth: "100%" }} />}
      <div className="flex items-center gap-4 text-[13px] mb-3" style={{ color: "var(--mut2)" }}><button onClick={onLike} className="flex items-center gap-1.5"><Heart size={15} fill={post.liked ? "var(--accent)" : "none"} color={post.liked ? "var(--accent)" : "var(--mut2)"} /> {post.likes}</button><span className="flex items-center gap-1.5"><MessageSquare size={15} /> {post.comments.length}</span></div>
      {post.comments.length > 0 && <div className="flex flex-col gap-2 mb-3">{post.comments.map((c2, i) => <div key={i} className="text-[13px] rounded-lg px-3 py-2" style={{ background: "var(--panel)" }}><strong>{c2.author}:</strong> {c2.text}</div>)}</div>}
      <div className="flex gap-2"><input className="input-field rounded-lg px-3 py-1.5 text-[13px]" placeholder="Write a comment…" value={c} onChange={(e) => setC(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && c.trim()) { onComment(c); setC(""); } }} /><button onClick={() => { if (c.trim()) { onComment(c); setC(""); } }} className="btn-soft rounded-lg px-3 py-1.5 text-[12px]">Send</button></div>
    </div>
  );
}

const MAX_COURSES_PER_COHORT = 2;
export function MyCourses({ taskStore, student, setStudents, courses, cohorts, applicants, tasks, setTasks, resources, community, setCommunity, notices, setNotices, directThreads, setDirectThreads, allStudents, brand, onExit, onViewSite, onApplyMore, notifItems, notifSeen, onMarkSeen, notifCleared, onClearNotif, onSwitchToTeamAdmin, onApplicantPaid, onLearned }) {
  const [payForId, setPayForId] = useState(null);
  const [tab, setTab] = useState("courses"); // "courses" | "studentId" | "explore" | "profile"
  const [openEnrollmentId, setOpenEnrollmentId] = useState(null);
  const [openAt, setOpenAt] = useState({}); // which tab or lesson to land on when a course opens
  const [redeemEnrollmentId, setRedeemEnrollmentId] = useState(null);
  const [redeemCodeInput, setRedeemCodeInput] = useState(""); const [redeemError, setRedeemError] = useState("");
  const [showTour, setShowTour] = useState(!student.seenTour);
  const openEnrollment = openEnrollmentId ? student.enrollments.find((e) => e.id === openEnrollmentId) : null;
  const openCourse = openEnrollment ? courses.find((c) => c.id === openEnrollment.courseId) : null;
  const redeemEnrollment = redeemEnrollmentId ? student.enrollments.find((e) => e.id === redeemEnrollmentId) : null;
  const redeemCourse = redeemEnrollment ? courses.find((c) => c.id === redeemEnrollment.courseId) : null;
  const pendingApplications = applicants.filter((a) => (a.studentRef === student.id || String(a.email || "").toLowerCase() === String(student.email || "").toLowerCase()) && (a.status === "pending" || a.status === "reviewed" || a.status === "receipt"));
  const payApplicant = payForId ? applicants.find((a) => a.id === payForId) : null;
  // Up to two courses in the same cohort. A course in a new cohort doesn't count against an old one.
  const cohortFor = (c) => likelyCohort(cohorts, [c.id]);
  const atCapFor = (c) => { const co = cohortFor(c); return student.enrollments.filter((e) => enrolCohort(student, e) === co?.id).length + pendingApplications.filter((a) => cohortFor({ id: a.courseId })?.id === co?.id).length >= MAX_COURSES_PER_COHORT; };
  const explore = courses.filter((c) => c.status === "live" && cohortFor(c) && !student.enrollments.some((e) => e.courseId === c.id) && !pendingApplications.some((a) => a.courseId === c.id));

  // The ID card is here in the main menu too, so nobody has to open a course to find it.
  const idCourses = student.enrollments.filter((e) => e.status !== "awaiting-code" && !(e.restrictedTabs || []).includes("studentId")).map((e) => ({ e, c: courses.find((c) => c.id === e.courseId) })).filter((x) => x.c);
  const [idFor, setIdFor] = useState(null); const idShown = idCourses.find((x) => x.e.id === idFor) || idCourses.at(-1);

  function dismissTour() { setShowTour(false); setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, seenTour: true } : s)); }
  function confirmRedeem() {
    if (redeemCodeInput.trim().toLowerCase() !== redeemEnrollment.code.toLowerCase()) { setRedeemError("That code doesn't match."); return; }
    setStudents((prev) => prev.map((s) => s.id !== student.id ? s : { ...s, enrollments: s.enrollments.map((e) => e.id === redeemEnrollmentId ? { ...e, status: "active" } : e) }));
    setRedeemEnrollmentId(null); setRedeemCodeInput(""); setRedeemError("");
  }

  if (payApplicant && (payApplicant.status === "reviewed" || payApplicant.status === "receipt")) return <PaymentPage key={payApplicant.id} applicant={payApplicant} course={courses.find((c) => c.id === payApplicant.courseId)} brand={brand} onPaid={onApplicantPaid} onBack={() => setPayForId(null)} onExit={onExit} />;
  if (openEnrollment && openCourse) return <EnrollmentDashboard taskStore={taskStore} key={openEnrollment.id} openAt={openAt} onLearned={onLearned} student={student} setStudents={setStudents} course={openCourse} enrollment={openEnrollment} cohorts={cohorts} tasks={tasks} setTasks={setTasks} resources={resources} community={community} setCommunity={setCommunity} notices={notices} setNotices={setNotices} directThreads={directThreads} setDirectThreads={setDirectThreads} allStudents={allStudents} brand={brand} onBack={() => setOpenEnrollmentId(null)} notifItems={notifItems} notifSeen={notifSeen} onMarkSeen={onMarkSeen} notifCleared={notifCleared} onClearNotif={onClearNotif} />;
  if (redeemEnrollment && redeemCourse) return (
    <div className="min-h-screen flex items-center justify-center px-6 text-center">
      <div className="reveal in max-w-[400px] w-full">
        <LogoMark height={64} /><div className="f-label text-[13px] mt-6 mb-3 accent-text">You're accepted</div><h1 className="f-display text-[28px] mb-4" style={{ fontWeight: 600 }}>Enter your code for {redeemCourse.title}.</h1>
        <div className="card rounded-2xl p-6 text-left"><Field label="Access code" placeholder="FJ-XXXXX" value={redeemCodeInput} onChange={(e) => setRedeemCodeInput(e.target.value)} />{redeemError && <div className="text-[12px] mt-2" style={{ color: "var(--bad)" }}>{redeemError}</div>}<button onClick={confirmRedeem} className="btn-primary rounded-lg py-3 text-[15px] w-full mt-4">Unlock this course</button></div>
        <button onClick={() => { setRedeemEnrollmentId(null); setRedeemCodeInput(""); setRedeemError(""); }} className="f-label text-[12px] mt-5 block mx-auto" style={{ color: "var(--mut2)" }}>Back to my courses</button>
      </div>
    </div>
  );

  const sidebar = (
    <>
      <div className="flex items-center justify-between mb-8 px-2"><LogoMark height={40} /><button onClick={onExit} title="Sign out"><LogOut size={17} color="var(--mut2)" /></button></div>
      <div className="flex flex-col gap-1 flex-1">
        <div data-tour="nav-courses"><SidebarLink icon={BookOpen} label="My courses" active={tab === "courses"} onClick={() => setTab("courses")} /></div>
        {idCourses.length > 0 && <SidebarLink icon={IdCardIcon} label="Student ID" active={tab === "studentId"} onClick={() => setTab("studentId")} />}
        <div data-tour="nav-explore"><SidebarLink icon={Compass} label="Explore More Courses" active={tab === "explore"} onClick={() => setTab("explore")} /></div>
        <div data-tour="nav-profile"><SidebarLink icon={UserCircle} label="Profile" active={tab === "profile"} onClick={() => setTab("profile")} /></div>
      </div>
      {onSwitchToTeamAdmin && <button onClick={onSwitchToTeamAdmin} className="flex items-center gap-2 px-4 py-2.5 text-[14px]" style={{ color: "var(--accent)", fontWeight: 600 }}><Repeat size={16} /> Switch to admin view</button>}
      <button onClick={onViewSite} className="flex items-center gap-2 px-4 py-2.5 text-[14px]" style={{ color: "var(--mut2)", fontWeight: 600 }}><Home size={16} /> Home page</button>
      <button onClick={onExit} className="flex items-center gap-2 px-4 py-2.5 text-[14px]" style={{ color: "var(--mut2)", fontWeight: 600 }}><LogOut size={16} /> Sign out</button>
    </>
  );
  return (
    <>
      {showTour && <WelcomeTour onDone={dismissTour} />}
      <DashboardShell page={tab} sidebar={sidebar} maxWidth={1080}>
        <div className="flex justify-end mb-4" data-tour="notif-bell"><NotifBell items={notifItems} seen={notifSeen} onMarkSeen={onMarkSeen} cleared={notifCleared} onClear={onClearNotif} /></div>
        {tab === "courses" && <StudentHome student={student} courses={courses} cohorts={cohorts} tasks={tasks} onRedeem={setRedeemEnrollmentId} onOpen={(id, go) => { setOpenAt(go || {}); setOpenEnrollmentId(id); window.scrollTo(0, 0); }} banner={<div className="mt-5">
            {pendingApplications.filter((a) => a.status === "reviewed" || a.status === "receipt").map((a) => (
              <button key={a.id} onClick={() => setPayForId(a.id)} className="w-full text-left rounded-2xl px-6 py-5 mb-6 flex items-center justify-between gap-4 flex-wrap" style={{ background: a.status === "reviewed" ? HERO : "var(--good-bg)", boxShadow: "0 18px 36px -24px rgba(40,30,10,.5)" }}>
                <div className="min-w-0" style={{ flex: "1 1 240px" }}>
                  <div className="f-label text-[11px] mb-1" style={{ color: a.status === "reviewed" ? GOLD_ON_DARK : "var(--good)" }}>{a.status === "reviewed" ? "You've been reviewed" : isCouponApplicant(a, courses.find((c) => c.id === a.courseId)) ? "Place confirmed" : "Receipt received"}</div>
                  <div className="f-display text-[20px]" style={{ fontWeight: 600, color: a.status === "reviewed" ? "#fff" : "#1F3D2B" }}>{courses.find((c) => c.id === a.courseId)?.title}</div>
                  <div className="text-[13.5px] mt-0.5" style={{ color: a.status === "reviewed" ? "rgba(255,255,255,.85)" : "var(--good)" }}>{a.status === "reviewed" ? (courses.find((c) => c.id === a.courseId)?.couponCourse ? "Enter your coupon code to confirm your place." : isCouponApplicant(a, courses.find((c) => c.id === a.courseId)) ? "Your coupon code will be applied — confirm your place to get your access code." : "Complete your payment to get your access code.") : isCouponApplicant(a, courses.find((c) => c.id === a.courseId)) ? "Your place is confirmed — keep an eye on your email for your access code." : "We're confirming it — keep an eye on your email for your code."}</div>
                </div>
                {a.status === "reviewed" && <span className="rounded-full px-6 py-2.5 text-[14px] shrink-0" style={{ background: "var(--card)", color: "var(--accent)", fontWeight: 600 }}>{isCouponApplicant(a, courses.find((c) => c.id === a.courseId)) ? "Confirm →" : "Pay now →"}</span>}
              </button>
            ))}
          </div>} />}
        {tab === "explore" && (
          <>
            <div className="mb-10"><h1 className="f-display text-[34px] mb-2" style={{ fontWeight: 600 }}>Courses you can join</h1><p className="text-[16px]" style={{ color: "var(--mut)" }}>You can take up to {MAX_COURSES_PER_COHORT} courses in each cohort.</p></div>
            {pendingApplications.length > 0 && (
              <div className="mb-8">
                <div className="f-label text-[12px] mb-3" style={{ color: "var(--mut)" }}>Applications in review</div>
                <div className="flex flex-col gap-2">{pendingApplications.map((a) => a.status === "pending"
                  ? <div key={a.id} className="card rounded-xl p-4 flex items-center justify-between"><span className="text-[14px]" style={{ fontWeight: 600 }}>{courses.find((c) => c.id === a.courseId)?.title}</span><span className="f-code text-[10px] px-2.5 py-1 rounded-full tint-badge">In review</span></div>
                  : <button key={a.id} onClick={() => setPayForId(a.id)} className="card rounded-xl p-4 flex items-center justify-between gap-3 text-left" style={{ borderColor: a.status === "reviewed" ? "var(--accent)" : undefined }}><span className="text-[14px]" style={{ fontWeight: 600 }}>{courses.find((c) => c.id === a.courseId)?.title}</span><span className="f-code text-[10px] px-2.5 py-1 rounded-full shrink-0" style={{ background: a.status === "reviewed" ? "var(--fill)" : "var(--good-bg)", color: a.status === "reviewed" ? "#FAF6EC" : "var(--good)", fontWeight: 600 }}>{a.status === "reviewed" ? (isCouponApplicant(a, courses.find((c) => c.id === a.courseId)) ? "Confirm your place →" : "Reviewed — pay now →") : (isCouponApplicant(a, courses.find((c) => c.id === a.courseId)) ? "Place confirmed" : "Receipt received")}</span></button>)}</div>
              </div>
            )}
            <div className="f-label text-[12px] mb-5" style={{ color: "var(--mut)" }}>Courses</div>
            <div className="grid md:grid-cols-2 gap-5">
              {explore.map((c) => (
                <div key={c.id} className="card rounded-2xl p-6">
                  <div className="f-display text-[18px]" style={{ fontWeight: 600 }}>{c.title}</div>
                  <div className="text-[14px] mt-0.5 mb-3" style={{ color: "var(--mut)" }}>{cohortFor(c).name}</div>
                  <div className="text-[14px] mb-4" style={{ color: "var(--ink2)" }}>{c.tagline}</div>
                  <button onClick={() => onApplyMore(c.id)} disabled={atCapFor(c)} className="btn-primary rounded-full px-5 text-[14px]" style={{ minHeight: 44 }}>Apply</button>
                  {atCapFor(c) && <div className="text-[13px] mt-2" style={{ color: "var(--mut)" }}>You already have {MAX_COURSES_PER_COHORT} courses in {cohortFor(c).name}.</div>}
                </div>
              ))}
              {explore.length === 0 && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>Nothing new to apply for right now.</div>}
            </div>
          </>
        )}
        {tab === "studentId" && idShown && <><SectionHeader title="Student ID" />
          {idCourses.length > 1 && <div className="max-w-[460px] mx-auto mb-5"><SelectF label="Which course?" value={idShown.e.id} onChange={(e) => setIdFor(e.target.value)} options={idCourses.map((x) => ({ value: x.e.id, label: x.c.title }))} /></div>}
          <StudentIdTab key={idShown.e.id} course={idShown.c} cohort={cohorts?.find((c) => c.id === enrolCohort(student, idShown.e))} student={student} setStudents={setStudents} template={brand?.idCardTemplate} /></>}
        {tab === "profile" && <ProfilePage student={student} setStudents={setStudents} cohort={{ name: cohortNames(cohorts, student) }} />}
      </DashboardShell>
    </>
  );
}

export const SOCIAL_PLATFORMS = [
  { value: "instagram", label: "Instagram" }, { value: "twitter", label: "Twitter / X" }, { value: "linkedin", label: "LinkedIn" },
  { value: "tiktok", label: "TikTok" }, { value: "facebook", label: "Facebook" }, { value: "website", label: "Website" }, { value: "other", label: "Other" },
];
export function ProfilePage({ student, setStudents, cohort }) {
  const [photo, setPhoto] = useState(student.photo);
  const [bio, setBio] = useState(student.bio || "");
  const [socialLinks, setSocialLinks] = useState(student.socialLinks || []);
  const [saved, setSaved] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  // Uploads to real Storage and saves a real URL, same fix as every other
  // upload in the app -- embedding a phone photo as a base64 "data:"
  // string directly in the student's own row made that save several MB
  // bigger and, on a weak connection, let it fail outright. That looked
  // exactly like "I uploaded my photo but it keeps disappearing": the
  // picked photo showed in the browser for that moment, but the save
  // behind it never actually went through.
  async function onPhotoPick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhotoUploading(true); setPhotoError("");
    try {
      const url = await uploadFile(await compressImage(f, { maxDim: 800 }));
      setPhoto({ name: f.name, dataUrl: url });
    } catch (err) {
      console.error("photo upload failed", err);
      setPhotoError("Photo upload failed — check your connection and try again.");
    } finally {
      setPhotoUploading(false);
    }
  }
  function addLink() { setSocialLinks((prev) => [...prev, { id: "sl" + Date.now(), platform: "instagram", url: "" }]); }
  function updateLink(i, patch) { setSocialLinks((prev) => prev.map((l, idx) => idx === i ? { ...l, ...patch } : l)); }
  function removeLink(i) { setSocialLinks((prev) => prev.filter((_, idx) => idx !== i)); }
  function save() { setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, photo, bio, socialLinks } : s)); setSaved(true); setTimeout(() => setSaved(false), 2000); }
  return (
    <div className="max-w-[520px]">
      <div className="mb-8"><h1 className="f-display text-[30px]" style={{ fontWeight: 600 }}>Profile details.</h1></div>
      <div className="card rounded-2xl p-8">
        <div className="flex items-center gap-5 mb-1"><div className="rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ width: 76, height: 76, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>{photo ? <img src={photo.dataUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <UserCircle size={34} color="var(--accent)" />}</div><label className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600, cursor: photoUploading ? "default" : "pointer", opacity: photoUploading ? 0.7 : 1 }}>{photoUploading ? "Uploading…" : "Change photo"}<input type="file" accept="image/*" onChange={onPhotoPick} style={{ display: "none" }} disabled={photoUploading} /></label></div>
        <div className="mb-6">{photoError && <div className="text-[12px]" style={{ color: "var(--bad)" }}>{photoError}</div>}</div>
        {/* A grid item's default min-width is "auto", so a long, spaceless
            string like an email address doesn't wrap at the column edge --
            it just keeps going and visually spills into the next column
            instead. min-w-0 lets the column actually constrain it, and
            break-all gives the email somewhere to break since it has no
            spaces to wrap on at all. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 mb-6">
          <div className="min-w-0"><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Name</div><div className="text-[14px]" style={{ fontWeight: 600 }}>{student.name}</div></div>
          <div className="min-w-0"><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Student ID</div><div className="text-[14px] f-code">{student.studentId}</div></div>
          <div className="min-w-0"><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Email</div><div className="text-[14px] break-all" style={{ fontWeight: 600 }}>{student.email}</div></div>
          <div className="min-w-0"><div className="f-label text-[10px] mb-1" style={{ color: "var(--mut2)" }}>Cohort</div><div className="text-[14px]" style={{ fontWeight: 600 }}>{cohort?.name || "—"}</div></div>
        </div>
        <TextArea label="Bio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell the Room a bit about yourself…" />
        <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--tint)" }}>
          <div className="f-label text-[11px] mb-3" style={{ color: "var(--mut)" }}>Social media (optional)</div>
          <div className="flex flex-col gap-2 mb-2">
            {socialLinks.map((l, i) => (
              <div key={l.id} className="flex items-center gap-2">
                <select className="input-field rounded-lg px-3 py-2.5 text-[13px]" value={l.platform} onChange={(e) => updateLink(i, { platform: e.target.value })}>{SOCIAL_PLATFORMS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select>
                <input className="input-field rounded-lg px-3.5 py-2.5 text-[13px] flex-1 min-w-0" placeholder="https://…" value={l.url} onChange={(e) => updateLink(i, { url: e.target.value })} />
                <button onClick={() => removeLink(i)} className="shrink-0"><X size={16} color="var(--mut2)" /></button>
              </div>
            ))}
          </div>
          <button onClick={addLink} className="text-[13px] accent-text flex items-center gap-1.5" style={{ fontWeight: 600 }}><Plus size={14} /> Add a link</button>
        </div>
        <div className="flex items-center gap-3 mt-5"><button onClick={save} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">Save profile</button>{saved && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>Saved.</span>}</div>
      </div>
      <ChangePasswordCard email={student.email} />
    </div>
  );
}

// =========================================================
// ADMIN
// =========================================================

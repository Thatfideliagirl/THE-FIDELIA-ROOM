import React from "react";
import { deriveSubmissionStatus, normalizeQuestions, questionKind } from "./lib/data.js";
import { RichText } from "./components.jsx";

// Every submission one student has handed in, as plain items: tasks and
// quick checks alike, each with the folder it belongs in right now.
// A quick check that was sent back and then redone has an older attempt that
// no longer needs anything from her -- only the latest attempt per module
// counts toward the folders (older ones still show under "All").
export function buildSubmissionItems(student, tasks, courses) {
  const items = [];
  (tasks || []).forEach((t) => {
    const sub = t.submissions?.[student.id];
    if (!sub) return;
    const status = deriveSubmissionStatus(t, sub);
    const folder = status === "approved" ? "approved" : status === "waiting on student" ? "rework" : "awaiting";
    items.push({ id: `task-${t.id}-${student.id}`, kind: "task", student, title: t.isCapstone ? `Capstone: ${t.title}` : t.title, courseId: t.courseId, course: courses.find((c) => c.id === t.courseId)?.title, at: sub.lastActivityAt || sub.submittedAt || 0, status, label: status, score: sub.score, folder, task: t, sub, isCapstone: !!t.isCapstone, formerCapstone: !!t.formerCapstone && !t.isCapstone });
  });
  student.enrollments.forEach((e) => {
    const course = courses.find((c) => c.id === e.courseId);
    const log = [...(e.quickChecks || [])];
    // Submitted before attempts were recorded: it's only in pendingReview.
    const pr = e.pendingReview;
    if (pr && !log.some((q) => q.moduleId === pr.moduleId && q.submittedAt === pr.submittedAt)) log.push({ id: "qc" + pr.submittedAt, moduleId: pr.moduleId, proofs: pr.proofs || [pr.proof], submittedAt: pr.submittedAt, score: pr.autoScore, outcome: "pending" });
    const latest = {};
    log.forEach((q) => { if (!latest[q.moduleId] || q.submittedAt > latest[q.moduleId].submittedAt) latest[q.moduleId] = q; });
    log.forEach((q) => {
      const mod = course?.modules.find((m) => m.id === q.moduleId);
      const isLatest = latest[q.moduleId] === q;
      const folder = !isLatest ? null : q.outcome === "pending" ? "awaiting" : q.outcome === "sent back" ? "rework" : q.outcome === "not passed" ? null : "approved";
      items.push({ id: `qc-${e.id}-${q.id}`, kind: "quick", student, title: mod?.title || "Quick check", courseId: e.courseId, course: course?.title, at: q.decidedAt || q.submittedAt, status: q.outcome, label: { pending: "awaiting review", "not passed": "try again", passed: "passed ✓" }[q.outcome] || q.outcome,
        // Quick checks are shown in words only (approved / passed / sent back), never as a percentage. The one number kept is the
        // computer's keyword match against the marking guide (0% when there's no guide or no matching words), and only as an
        // admin-side hint.
        score: null,
        autoCheck: typeof q.score === "number" && q.outcome !== "passed" && q.outcome !== "not passed" ? q.score : null, folder, mod, q, enrollmentId: e.id, awaiting: q.outcome === "pending" && e.pendingReview && e.pendingReview.moduleId === q.moduleId && e.pendingReview.submittedAt === q.submittedAt });
    });
  });
  return items.sort((a, b) => b.at - a.at);
}
export const submissionStatusColor = (st) => st === "approved" || st === "passed" ? "var(--good)" : st === "sent back" || st === "not passed" || st === "waiting on student" ? "var(--warn)" : "var(--mut)";
// One answer, shown the way it was given: a picture as a picture, a link as a
// link, written text as text.
export function AnswerValue({ module, q, value }) {
  const kind = module ? questionKind(module, q) : "written";
  if (kind === "picture" && /^https?:\/\//i.test(value || "")) return <a href={value} target="_blank" rel="noreferrer"><img src={value} alt="Uploaded picture" style={{ maxWidth: "100%", maxHeight: 320, borderRadius: 12, border: "1px solid var(--line)", display: "block" }} /></a>;
  if (kind === "link" && /^https?:\/\//i.test((value || "").trim())) return <a href={value.trim()} target="_blank" rel="noreferrer" className="text-[14px] accent-text rounded-lg px-3 py-2.5 block" style={{ background: "var(--card)", border: "1px solid var(--line)", overflowWrap: "anywhere" }}>{value.trim()} ↗</a>;
  return <RichText html={value || ""} className="rich-content text-[14px] rounded-lg px-3 py-2.5" style={{ background: "var(--card)", border: "1px solid var(--line)", overflowWrap: "anywhere" }} />;
}
// The answer itself, shared by the per-student list (as a dropdown) and the
// full-page view in the Submissions inbox.
export function SubmissionBody({ it, viewer = "admin" }) {
  if (it.kind === "quick") {
    // Show the questions as they were worded when this was answered (if saved), else today's.
    const list = it.q.qs?.length ? it.q.qs.map((s, k) => ({ id: "s" + k, prompt: s.prompt, kind: s.kind })) : it.mod ? normalizeQuestions(it.mod) : null;
    return list ? <>{list.map((qn, qi) => (
      <div key={qn.id || qi}>
        {qn.prompt && <RichText html={qn.prompt} className="rich-content text-[12px] mb-1.5" style={{ color: "var(--mut)" }} />}
        <AnswerValue module={it.mod || { testType: "written" }} q={qn} value={(it.q.proofs || [])[qi]} />
      </div>
    ))}{viewer !== "student" && it.q.hints && <div className="text-[12.5px] rounded-lg px-3 py-2.5" style={{ background: "#F0EEF6", color: "var(--ink2)", lineHeight: 1.7 }}><strong>Timed attempt {it.q.hints.attempt || ""}</strong> — {(it.q.hints.took || []).map((s, k) => `Q${k + 1}: ${s}s${it.q.hints.limit?.[k] ? ` of ${it.q.hints.limit[k]}s` : ""}${it.q.hints.pasted?.[k] ? " (pasted)" : ""}`).join(" · ")}{it.q.hints.leftPage ? ` · left the page ${it.q.hints.leftPage}×` : ""}</div>}{it.q.remark && <div className="text-[13px] rounded-lg px-3 py-2.5" style={{ background: "var(--warn-bg)", color: "var(--ink2)", overflowWrap: "anywhere" }}><strong>{viewer === "student" ? "Fidelia's remark" : "Your remark"}:</strong> {it.q.remark}</div>}</> : <div className="text-[13px]" style={{ color: "var(--mut2)" }}>This module no longer exists, so the questions can't be shown.</div>;
  }
  return (
    <>
      {it.task.requiredLinks?.length > 0 ? it.task.requiredLinks.map((r, i) => {
        const url = it.sub.links?.[i], g = it.sub.linkGrades?.[i];
        return (
          <div key={i} className="rounded-lg px-3 py-2.5" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
            <div className="text-[13px]" style={{ fontWeight: 600 }}>{r.label || r.type}</div>
            {url ? <a href={url} target="_blank" rel="noreferrer" className="text-[12.5px] accent-text break-all">{url} ↗</a> : <span className="text-[12.5px]" style={{ color: "var(--mut2)" }}>Not submitted</span>}
            {g?.decision && <div className="text-[12px] mt-1" style={{ color: submissionStatusColor(g.decision === "approved" ? "approved" : "sent back") }}>{g.decision === "approved" ? `Approved${g.score != null ? ` · ${g.score}%` : ""}` : "Sent back for resubmission"}{g.feedback ? ` — ${g.feedback}` : ""}</div>}
          </div>
        );
      }) : <>
        {(it.sub.history || []).map((h, i) => <div key={i} className="text-[13px] rounded-lg px-3 py-2.5 whitespace-pre-wrap" style={{ overflowWrap: "anywhere", background: "var(--tint)", color: "var(--mut)" }}><div className="f-label text-[10px] mb-1">Earlier answer</div>{h.note}{h.feedback && <div className="mt-1.5" style={{ color: "var(--warn)" }}>{viewer === "student" ? "Fidelia said" : "You said"}: {h.feedback}</div>}</div>)}
        <div className="text-[14px] rounded-lg px-3 py-2.5 whitespace-pre-wrap" style={{ overflowWrap: "anywhere", background: "var(--card)", border: "1px solid var(--line)" }}>{it.sub.note || "No written answer."}</div>
      </>}
      {it.sub.comment && <div className="text-[13px]" style={{ color: "var(--ink2)" }}><strong>{viewer === "student" ? "Fidelia's comment" : "Your comment"}:</strong> {it.sub.comment}</div>}
    </>
  );
}
export function SubmissionBadges({ it, viewer = "admin" }) {
  return <>
    <span className="f-code text-[9px] px-2 py-0.5 rounded-full tint-badge" style={{ fontWeight: 600 }}>{it.kind === "task" ? "Task" : "Quick check"}</span>
    {it.kind === "quick" && it.q?.outcome === "passed" && viewer !== "student" && <span className="f-code text-[9px] px-2 py-0.5 rounded-full" style={{ background: "var(--good-bg)", color: "var(--good)", fontWeight: 600 }}>Auto-passed</span>}
    {it.isCapstone && <span className="f-code text-[9px] px-2 py-0.5 rounded-full" style={{ background: "var(--warn-bg)", color: "var(--warn)", fontWeight: 600 }}>Capstone</span>}
    {it.formerCapstone && <span className="f-code text-[9px] px-2 py-0.5 rounded-full" style={{ background: "var(--tint)", color: "var(--mut)", fontWeight: 600 }}>Former capstone</span>}
  </>;
}

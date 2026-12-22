import React, { useRef } from "react";
import { X } from "lucide-react";
import "./landing.css";

// What visitors see: a small card, always the same size, with the student's picture, name and
// a preview of their words. The full words open on top. (The designed testimonial template
// stays in the admin's Testimonials tab, for downloading and sharing.)
export function ReviewCard({ t }) {
  const ref = useRef(null);
  const name = String(t.name || "").trim();
  const quote = String(t.quote || "").trim();
  const photo = t.photo?.dataUrl;
  const about = [t.programme, t.cohort].filter(Boolean).join(", ");
  const head = (
    <div className="wh">
      {photo ? <img className="ph" src={photo} alt="" loading="lazy" /> : <span className="ph" aria-hidden="true">{name[0]}</span>}
      <div style={{ minWidth: 0 }}><div className="nm">{name}</div>{about && <div className="sb">{about}</div>}</div>
    </div>
  );
  return (
    <article className="fj-rv">
      {head}
      <p className="qu" style={{ margin: 0 }}>{quote}</p>
      {quote.length > 135 && <button className="mr" style={{ textAlign: "left" }} onClick={() => ref.current?.showModal()} aria-label={`Read all of ${name}'s words`}>Read more</button>}
      <dialog ref={ref} className="fj-dlg fj-rvd" onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
        <div className="dl">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
            {head}
            <button onClick={() => ref.current?.close()} aria-label="Close" style={{ width: 44, height: 44, display: "grid", placeItems: "center", flexShrink: 0 }}><X size={20} /></button>
          </div>
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.65, whiteSpace: "pre-wrap" }}>{quote}</p>
        </div>
      </dialog>
    </article>
  );
}

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Lock, CheckCircle2, Circle, ArrowRight, ArrowLeft, BookOpen, Users,
  MessageCircle, ListChecks, Settings, LogOut, Library, ChevronRight,
  ChevronDown, Sparkles, Plus, Check, Send, X, Heart, MessageSquare,
  FileText, Download, GraduationCap, Mail, Phone, Award,
  UserCircle, FolderPlus, Folder, UploadCloud, ClipboardCheck, HelpCircle as HelpIcon,
  Clock, Trash2, Eye, Star, Pencil, PlayCircle, Bell, Megaphone, Layers, AtSign, Menu
} from "lucide-react";
import { LOGO_SRC, HERO_SRC, CREATOR_SRC, HOWITWORKS_01ACCOUNT_SRC, HOWITWORKS_02COURSE_SRC, HOWITWORKS_03REVIEW_SRC, HOWITWORKS_04EMAIL_SRC, HOWITWORKS_05CODE_SRC, HOWITWORKS_PHONEFRAME_SRC } from "./assets/brandImages.js";
import { moduleStatus, formatRelativeTime, formatWhen, formatDayLabel } from "./lib/data.js";
import { changePassword } from "./lib/auth.js";
import { uploadFile } from "./lib/storage.js";
import { compressImage } from "./lib/imageCompress.js";
import { getSavedLeadEmail, saveLeadEmail, isValidEmail, recordFreeResourceEmail } from "./lib/leads.js";
import { renderTestimonialCard } from "./lib/testimonial.js";
import { useEditor, EditorContent, NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { Node as TiptapNode, Extension as TiptapExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Link from "@tiptap/extension-link";

// lucide-react dropped trademarked brand marks — small inline stand-ins so the footer keeps working.
export function Instagram({ size = 16, color = "currentColor" }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill={color} stroke="none" /></svg>; }
export function Twitter({ size = 16, color = "currentColor" }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4.01c-.9.5-1.9.85-2.9 1a4.4 4.4 0 0 0-7.5 4v1A10.66 10.66 0 0 1 3 4.5s-4 9 5 13a11.6 11.6 0 0 1-7 2c9 5 20 0 20-11.5 0-.28 0-.55-.05-.83A7.7 7.7 0 0 0 22 4.01z" /></svg>; }

export function Node({ status, size = 30 }) {
  const base = { width: size, height: size };
  if (status === "complete") return <div className="rounded-full flex items-center justify-center shrink-0" style={{ ...base, background: "var(--accent)" }}><CheckCircle2 size={size * .6} color="#FAF6EC" strokeWidth={2.4} /></div>;
  if (status === "current") return <div className="rounded-full flex items-center justify-center shrink-0 pulse-ring" style={{ ...base, background: "#FAF6EC", border: "2.5px solid var(--accent)" }}><Circle size={size * .32} fill="var(--accent)" color="var(--accent)" /></div>;
  return <div className="rounded-full flex items-center justify-center shrink-0" style={{ ...base, background: "#F0E7D6", border: "1.5px dashed #C9BFAE" }}><Lock size={size * .42} color="#A79B84" /></div>;
}
export function Spine({ course, enrollment, onOpen, compact }) {
  return (
    <div className="relative">
      {course.modules.map((m, i) => {
        const status = onOpen ? moduleStatus(course, enrollment, m.id) : "locked";
        const clickable = onOpen && status !== "locked";
        const Wrap = clickable ? "button" : "div";
        return (
          <div key={m.id} className="flex items-start gap-4 relative" style={{ paddingBottom: i === course.modules.length - 1 ? 0 : compact ? 20 : 30 }}>
            {i !== course.modules.length - 1 && <div className={`absolute rounded-full ${status === "complete" ? "node-line-done grow-line" : "node-line-locked"}`} style={{ left: compact ? 14 : 17, top: compact ? 30 : 34, width: 2.5, height: compact ? 20 : 30 }} />}
            <Node status={status} size={compact ? 30 : 34} />
            <Wrap onClick={clickable ? () => onOpen(m.id) : undefined} className="pt-1 text-left" style={clickable ? { cursor: "pointer" } : {}}>
              <div className="f-code text-[11px] mb-0.5" style={{ color: status === "locked" ? "#A79B84" : "var(--accent)" }}>{m.testType === "milestone" ? "MILESTONE" : "MODULE"} {String(i + 1).padStart(2, "0")}</div>
              <div className={compact ? "text-[14px]" : "text-[17px]"} style={{ color: status === "locked" ? "#A79B84" : "#262019", fontWeight: status === "current" ? 700 : 600, maxWidth: 340 }}>{m.title}</div>
              {status === "current" && !compact && <div className="f-code text-[10px] mt-1.5 flex items-center gap-1" style={{ color: "#B8912E" }}><ArrowRight size={11} /> YOU ARE HERE</div>}
              {onOpen && !compact && status === "complete" && enrollment.redo?.[m.id] && <div className="f-code text-[10px] mt-1.5 px-2 py-0.5 rounded-full inline-block" style={{ background: "#FBF3DC", color: "#8A6A1F", fontWeight: 700 }}>UPDATED QUICK CHECK — PLEASE REDO</div>}
              {clickable && !compact && <div className="text-[12px] mt-1 flex items-center gap-1" style={{ color: "var(--accent)", fontWeight: 600 }}><PlayCircle size={13} /> {status === "complete" ? "Review lesson" : "Open lesson"}</div>}
            </Wrap>
          </div>
        );
      })}
    </div>
  );
}
export function LogoMark({ height = 72 }) { return <img src={LOGO_SRC} alt="FJ Room" style={{ height, width: "auto", display: "block" }} />; }
// Shows the full image, uncropped, with a soft blurred fill behind it so there's no dead space — a nicer, more balanced frame than a tall letterboxed strip.
export function CourseImage({ src, ratio = "16/9", radius = 20, icon: Icon = GraduationCap, iconSize = 34 }) {
  return (
    <div className="relative overflow-hidden" style={{ aspectRatio: ratio, borderRadius: radius, background: src ? "#EDE4CF" : "linear-gradient(135deg, color-mix(in srgb, var(--accent) 18%, white), #F0E7D6)" }}>
      {src ? (
        <>
          <img src={src} alt="" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(24px) saturate(1.1) brightness(.85)", transform: "scale(1.2)" }} />
          <img src={src} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />
        </>
      ) : (
        <div className="w-full h-full flex items-center justify-center"><Icon size={iconSize} color="var(--accent)" strokeWidth={1.3} /></div>
      )}
    </div>
  );
}
export function Field({ label, ...props }) { return <label className="block">{label && <div className="f-label text-[12px] mb-1.5" style={{ color: "#71675A" }}>{label}</div>}<input className="input-field rounded-lg px-3.5 py-2.5" {...props} /></label>; }

// Real WYSIWYG editing for lecture notes/briefs: select text and press the
// toolbar buttons (or the browser's native Ctrl+B / Ctrl+I, which just work
// inside a contentEditable box) and it visibly bolds/italicizes/etc right
// there while typing -- not a markdown shorthand you have to remember and
// only see rendered later. Stores real HTML. Old plain-text notes still
// display fine, since plain text with no tags in it renders identically as
// "HTML" with none of the elements a browser would treat as markup.
const ALLOWED_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "H1", "H2", "H3", "UL", "OL", "LI", "P", "DIV", "BR", "BLOCKQUOTE", "SPAN", "IMG", "FIGURE", "FIGCAPTION", "A"]);
// Each style attribute (on a text span or an image figure) is split into
// individual declarations and rebuilt from only these patterns -- so two
// safe declarations together (a font size AND a color on the same run of
// text, which now happens routinely) survive, while anything not on this
// list -- including a third, unrecognized declaration smuggled in next to
// a real one -- is dropped rather than letting one bad entry void the
// whole attribute or, worse, let something unsafe through with it. Color
// allows both hex and rgb() because the browser itself rewrites a picked
// hex value to rgb() when the attribute is read back.
const SAFE_STYLE_PATTERNS = [
  /^color:\s*(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/,
  /^font-size:\s*\d{1,3}px$/,
  /^font-family:\s*[A-Za-z0-9 ,'"\-]{3,90}$/,
  /^width:\s*(100|[1-9]?[0-9])%$/,
];
function sanitizeStyle(style) {
  return (style || "").split(";").map((d) => d.trim()).filter((d) => d && SAFE_STYLE_PATTERNS.some((p) => p.test(d))).join("; ");
}
function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  (function clean(node) {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType !== 1) return;
      if (!ALLOWED_TAGS.has(child.tagName)) { const text = document.createTextNode(child.textContent); node.replaceChild(text, child); return; }
      if (child.tagName === "IMG") {
        // Only a data: image or an http(s) URL is a real image -- anything
        // else (javascript:, etc.) drops the image entirely rather than
        // risk rendering it.
        const src = child.getAttribute("src") || "";
        const alt = child.getAttribute("alt") || "";
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        if (/^(data:image\/|https?:\/\/)/i.test(src)) { child.setAttribute("src", src); if (alt) child.setAttribute("alt", alt); }
        else { child.remove(); return; }
      } else if (child.tagName === "FIGURE") {
        const safeStyle = sanitizeStyle(child.getAttribute("style"));
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        child.setAttribute("class", "rt-figure");
        if (safeStyle) child.setAttribute("style", safeStyle);
      } else if (child.tagName === "SPAN") {
        const safeStyle = sanitizeStyle(child.getAttribute("style"));
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        if (safeStyle) child.setAttribute("style", safeStyle);
      } else if (child.tagName === "A") {
        // Only a real http(s)/mailto link survives -- anything else
        // (javascript:, data:, etc.) is a real XSS vector on a clickable
        // element, so the link wrapper is dropped and just the text stays.
        const href = child.getAttribute("href") || "";
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        if (/^(https?:\/\/|mailto:)/i.test(href)) {
          child.setAttribute("href", href);
          child.setAttribute("target", "_blank");
          child.setAttribute("rel", "noopener noreferrer");
        } else {
          const text = document.createTextNode(child.textContent);
          node.replaceChild(text, child);
          return;
        }
      } else {
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
      }
      clean(child);
    });
  })(doc.body);
  return doc.body.innerHTML;
}
// Tiptap has no official font-size extension -- this follows the same
// shape @tiptap/extension-color uses (a global attribute riding on the
// existing textStyle mark), so both a color and a size can live on the
// same span instead of needing two separate marks.
const FontSize = TiptapExtension.create({
  name: "fontSize",
  addOptions() { return { types: ["textStyle"] }; },
  addGlobalAttributes() {
    return [{
      types: this.options.types,
      attributes: {
        fontSize: {
          default: null,
          parseHTML: (el) => el.style.fontSize || null,
          renderHTML: (attrs) => attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {},
        },
      },
    }];
  },
  addCommands() {
    return {
      setFontSize: (size) => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
      unsetFontSize: () => ({ chain }) => chain().setMark("textStyle", { fontSize: null }).run(),
    };
  },
});
// Same idea as FontSize, for the typeface. Only offered in the email editor,
// and only email-safe faces (ones every inbox already has).
const FontFamily = TiptapExtension.create({
  name: "fontFamily",
  addOptions() { return { types: ["textStyle"] }; },
  addGlobalAttributes() {
    return [{
      types: this.options.types,
      attributes: {
        fontFamily: {
          default: null,
          parseHTML: (el) => el.style.fontFamily || null,
          renderHTML: (attrs) => attrs.fontFamily ? { style: `font-family: ${attrs.fontFamily}` } : {},
        },
      },
    }];
  },
  addCommands() {
    return {
      setFontFamily: (f) => ({ chain }) => chain().setMark("textStyle", { fontFamily: f }).run(),
      unsetFontFamily: () => ({ chain }) => chain().setMark("textStyle", { fontFamily: null }).run(),
    };
  },
});
const FONT_FAMILIES = [
  { label: "Georgia (classic serif)", key: "georgia", value: "Georgia, 'Times New Roman', serif" },
  { label: "Arial (clean sans)", key: "arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Trebuchet (friendly)", key: "trebuchet", value: "'Trebuchet MS', Arial, sans-serif" },
  { label: "Verdana (wide)", key: "verdana", value: "Verdana, Geneva, sans-serif" },
  { label: "Courier (typewriter)", key: "courier", value: "'Courier New', Courier, monospace" },
];
const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48];
const IMAGE_WIDTHS = ["30%", "50%", "70%", "100%"];
// A custom atom node (image + optional caption) instead of the plain Tiptap
// Image extension -- the caption needs its own editable field attached to
// the image, which a plain <img> attribute can't provide.
const ImageFigure = TiptapNode.create({
  name: "imageFigure",
  group: "block",
  atom: true,
  // Not selectable: clicking directly on the image (an easy, likely click
  // target once it's the biggest thing in the box) used to create a node
  // selection, and typing right after that -- the ordinary way anyone
  // resumes writing -- silently replaced the whole image with the typed
  // text. Confirmed by testing this exact click-then-type sequence.
  // Unselectable atoms can't be node-selected, so a click near the image
  // resolves to the nearest real text position instead, and the image can
  // only be removed deliberately (backspace/delete from beside it).
  selectable: false,
  addAttributes() {
    return {
      src: { default: null, renderHTML: () => ({}) },
      alt: { default: "", renderHTML: () => ({}) },
      caption: { default: "", renderHTML: () => ({}) },
      width: { default: null, renderHTML: () => ({}) },
    };
  },
  parseHTML() {
    return [{
      tag: "figure.rt-figure",
      getAttrs: (el) => ({
        src: el.querySelector("img")?.getAttribute("src") || null,
        alt: el.querySelector("img")?.getAttribute("alt") || "",
        caption: el.querySelector("figcaption")?.textContent || "",
        width: el.style.width || null,
      }),
    }];
  },
  renderHTML({ node }) {
    const { src, alt, caption, width } = node.attrs;
    return ["figure", { class: "rt-figure", ...(width ? { style: `width: ${width}` } : {}) }, ["img", { src, alt: alt || "" }], ...(caption ? [["figcaption", {}, caption]] : [])];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageFigureView);
  },
});
// Tapping the image itself toggles a small overlay (delete + resize) via
// plain local state, not ProseMirror's own node selection -- selectable is
// still false above, for the same reason it always was (see the comment
// there), so this can't reintroduce the click-then-type bug that made
// images selectable in the first place.
function ImageFigureView({ node, updateAttributes, deleteNode }) {
  const [active, setActive] = useState(false);
  const wrapRef = useRef(null);
  useEffect(() => {
    if (!active) return;
    function onDocClick(e) { if (wrapRef.current && !wrapRef.current.contains(e.target)) setActive(false); }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [active]);
  function resize(dir) {
    const current = IMAGE_WIDTHS.includes(node.attrs.width) ? IMAGE_WIDTHS.indexOf(node.attrs.width) : IMAGE_WIDTHS.length - 1;
    const next = Math.max(0, Math.min(IMAGE_WIDTHS.length - 1, current + dir));
    updateAttributes({ width: IMAGE_WIDTHS[next] });
  }
  const iconBtn = { width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(38,32,25,.75)", color: "#fff", border: "none", cursor: "pointer" };
  return (
    <NodeViewWrapper ref={wrapRef} className="rt-figure" contentEditable={false} style={{ margin: "16px 0", width: node.attrs.width || "100%" }}>
      <div style={{ position: "relative" }}>
        <img
          src={node.attrs.src} alt={node.attrs.alt || ""}
          onClick={() => setActive((a) => !a)}
          style={{ width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 10, display: "block", outline: active ? "2px solid var(--accent)" : "none", cursor: "pointer" }}
        />
        {active && (
          <>
            <button type="button" onClick={() => deleteNode()} title="Remove image" style={{ ...iconBtn, position: "absolute", top: 8, right: 8 }}>×</button>
            <div style={{ position: "absolute", bottom: 8, left: 8, display: "flex", gap: 4 }}>
              <button type="button" onClick={() => resize(-1)} title="Smaller" disabled={node.attrs.width === IMAGE_WIDTHS[0]} style={{ ...iconBtn, opacity: node.attrs.width === IMAGE_WIDTHS[0] ? 0.4 : 1 }}>−</button>
              <button type="button" onClick={() => resize(1)} title="Bigger" disabled={!node.attrs.width || node.attrs.width === IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1]} style={{ ...iconBtn, opacity: (!node.attrs.width || node.attrs.width === IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1]) ? 0.4 : 1 }}>+</button>
            </div>
          </>
        )}
      </div>
      <input
        value={node.attrs.caption || ""}
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        placeholder="Add a caption (optional)"
        className="f-code"
        style={{ width: "100%", marginTop: 6, fontSize: 13, color: "#71675A", fontStyle: "italic", border: "none", outline: "none", background: "transparent", padding: 0 }}
      />
    </NodeViewWrapper>
  );
}
// Built on Tiptap/ProseMirror rather than raw contentEditable + execCommand.
// The first version used execCommand directly, which turned out to corrupt
// content whenever two block types were combined in one session (a list
// after a heading, a quote after a list, etc.) -- a known, long-standing
// unreliability of that browser API, confirmed by testing it directly.
// Tiptap edits a real document model with proper transactions instead of
// raw DOM selection hacks, so combining formats behaves predictably.
export function RichTextEditor({ value, onChange, minRows = 8, onEditorReady, fonts = false }) {
  const wrapRef = useRef(null);
  const imageInputRef = useRef(null);
  const [slashMenu, setSlashMenu] = useState(null);
  const [linkMenu, setLinkMenu] = useState(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }), TextStyle, Color, FontSize, FontFamily, ImageFigure,
      Link.configure({ openOnClick: false, autolink: false, HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" } }),
    ],
    content: value || "",
    onUpdate: ({ editor }) => { onChange(sanitizeHtml(editor.getHTML())); checkSlash(editor); },
    onSelectionUpdate: ({ editor }) => checkSlash(editor),
  });
  // Uploads to real Storage and inserts a real URL, same fix as slide decks
  // in storage.js -- embedding the picked file as a base64 "data:" src
  // directly in the note's HTML made every module's saved size balloon by
  // the full size of every image ever inserted into it (worse than the
  // slide-deck case, since notes can hold several images each), so a course
  // with many modules would hit the exact same slow-save/bloat problem this
  // was meant to prevent.
  const [imageError, setImageError] = useState("");
  async function insertImage(file) {
    if (!file) return;
    setImageUploading(true); setImageError("");
    try {
      const url = await uploadFile(await compressImage(file, { maxDim: 1600 }));
      editor.chain().focus().insertContent({ type: "imageFigure", attrs: { src: url, alt: "", caption: "" } }).run();
    } catch (err) {
      console.error("image upload failed", err);
      setImageError("Image upload failed — check your connection and try again.");
    } finally {
      setImageUploading(false);
    }
  }
  useEffect(() => {
    if (editor && !editor.isFocused && value !== editor.getHTML()) editor.commands.setContent(value || "", false);
  }, [value, editor]);
  useEffect(() => () => editor?.destroy(), [editor]);
  // Lets a caller that needs to insert text programmatically (e.g. a
  // "click to insert {{token}}" button next to the editor) reach the real
  // TipTap instance -- nothing else here needs this, so it's opt-in.
  useEffect(() => { if (editor && onEditorReady) onEditorReady(editor); }, [editor]);

  // Notion-style "/" menu: typing "/" right after whitespace or at the
  // start of a block opens a list of block types.
  function checkSlash(ed) {
    const { state } = ed; const { $from } = state.selection;
    const charBefore = $from.nodeBefore?.isText ? $from.nodeBefore.text.slice(-1) : "";
    if (charBefore === "/" && ed.view.hasFocus()) {
      const coords = ed.view.coordsAtPos($from.pos); const wrapRect = wrapRef.current.getBoundingClientRect();
      setSlashMenu({ top: coords.bottom - wrapRect.top + 4, left: coords.left - wrapRect.left });
    } else setSlashMenu(null);
  }
  // Deleting the "/" and applying the format as two separate .run() calls
  // left a stale position behind for the wrap-style commands (blockquote
  // wraps the block rather than just relabeling it, which shifts positions
  // downstream) -- doing both in one continuous chain, one transaction,
  // fixed it, confirmed by testing this exact case directly.
  function applySlash(chainFn) {
    const pos = editor.state.selection.$from.pos;
    chainFn(editor.chain().focus().deleteRange({ from: pos - 1, to: pos })).run();
    setSlashMenu(null);
  }
  // Image needs an actual file picker, not a synchronous editor command --
  // clears the "/" immediately (same as every other option) but the insert
  // itself happens later, once a file's been chosen and read.
  function applySlashImage() {
    const pos = editor.state.selection.$from.pos;
    editor.chain().focus().deleteRange({ from: pos - 1, to: pos }).run();
    setSlashMenu(null);
    imageInputRef.current?.click();
  }
  // Highlight text, click Link, paste a URL -- exactly the Google Docs
  // flow. Needs a real selection to attach the link mark to; opening it
  // with the cursor collapsed (nothing highlighted) would silently do
  // nothing on Apply, so that case gets a short message instead of the
  // URL field.
  function openLinkMenu() {
    setLinkUrl(editor.getAttributes("link").href || "");
    setLinkMenu((open) => !open);
  }
  function applyLink() {
    const url = linkUrl.trim();
    if (!url) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setLinkMenu(false); return; }
    const href = /^(https?:\/\/|mailto:)/i.test(url) ? url : `https://${url}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    setLinkMenu(false);
  }
  function removeLink() { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setLinkMenu(false); }
  function stepFontSize(dir) {
    const current = parseInt(editor.getAttributes("textStyle").fontSize, 10) || 16;
    const idx = FONT_SIZES.reduce((closest, s, i) => Math.abs(s - current) < Math.abs(FONT_SIZES[closest] - current) ? i : closest, 0);
    const next = FONT_SIZES[Math.max(0, Math.min(FONT_SIZES.length - 1, idx + dir))];
    editor.chain().focus().setFontSize(`${next}px`).run();
  }
  const slashOptions = [
    { label: "Heading 1", chain: (c) => c.toggleHeading({ level: 1 }) },
    { label: "Heading 2", chain: (c) => c.toggleHeading({ level: 2 }) },
    { label: "Heading 3", chain: (c) => c.toggleHeading({ level: 3 }) },
    { label: "Bullet list", chain: (c) => c.toggleBulletList() },
    { label: "Numbered list", chain: (c) => c.toggleOrderedList() },
    { label: "Quote", chain: (c) => c.toggleBlockquote() },
    { label: "Bold text", chain: (c) => c.toggleBold() },
    { label: "Image", onClick: applySlashImage },
    { label: "Normal text", chain: (c) => c.setParagraph() },
  ];
  if (!editor) return null;
  const btn = "f-code text-[12px] px-2.5 py-1.5 rounded";
  const btnStyle = (active) => ({ background: active ? "var(--accent)" : "#fff", color: active ? "#FAF6EC" : "#262019", border: "1px solid #E7DEC9" });
  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <div className="flex items-center gap-1.5 mb-2 p-1.5 rounded-lg flex-wrap" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}>
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btn} style={{ ...btnStyle(editor.isActive("bold")), fontWeight: 800 }}>B</button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn} style={{ ...btnStyle(editor.isActive("italic")), fontStyle: "italic" }}>I</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={btn} style={btnStyle(editor.isActive("heading", { level: 1 }))}>H1</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn} style={btnStyle(editor.isActive("heading", { level: 2 }))}>H2</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btn} style={btnStyle(editor.isActive("heading", { level: 3 }))}>H3</button>
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn} style={btnStyle(editor.isActive("bulletList"))}>• List</button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn} style={btnStyle(editor.isActive("orderedList"))}>1. List</button>
        <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn} style={btnStyle(editor.isActive("blockquote"))}>" Quote</button>
        <button type="button" onClick={() => editor.chain().focus().setParagraph().run()} className={btn} style={btnStyle(editor.isActive("paragraph") && !editor.isActive("bulletList") && !editor.isActive("orderedList"))}>Normal</button>
        <label className={btn} style={{ ...btnStyle(!!editor.getAttributes("textStyle").color), display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
          Color
          <input type="color" value={editor.getAttributes("textStyle").color || "#262019"} onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} style={{ width: 16, height: 16, padding: 0, border: "none", background: "none", cursor: "pointer" }} />
        </label>
        {editor.getAttributes("textStyle").color && <button type="button" onClick={() => editor.chain().focus().unsetColor().run()} className={btn} style={btnStyle(false)}>Clear color</button>}
        {fonts && (() => { const cur = (editor.getAttributes("textStyle").fontFamily || "").toLowerCase(); const active = FONT_FAMILIES.find((f) => cur.includes(f.key === "trebuchet" ? "trebuchet" : f.key))?.value || ""; return (
          <select value={active} onChange={(e) => e.target.value ? editor.chain().focus().setFontFamily(e.target.value).run() : editor.chain().focus().unsetFontFamily().run()} className={btn} style={{ ...btnStyle(false), padding: "5px 4px", maxWidth: 150 }} title="Font">
            <option value="">Font: default</option>
            {FONT_FAMILIES.map((f) => <option key={f.key} value={f.value}>{f.label}</option>)}
          </select>); })()}
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => stepFontSize(-1)} className={btn} style={btnStyle(false)} title="Smaller text">A−</button>
          <select
            value={parseInt(editor.getAttributes("textStyle").fontSize, 10) || 16}
            onChange={(e) => editor.chain().focus().setFontSize(`${e.target.value}px`).run()}
            className={btn} style={{ ...btnStyle(false), padding: "5px 2px" }}
          >
            {FONT_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" onClick={() => stepFontSize(1)} className={btn} style={btnStyle(false)} title="Bigger text">A+</button>
        </div>
        <button type="button" onClick={openLinkMenu} className={btn} style={btnStyle(editor.isActive("link") || linkMenu)}>Link</button>
        <button type="button" disabled={imageUploading} onClick={() => imageInputRef.current?.click()} className={btn} style={btnStyle(false)}>{imageUploading ? "Uploading…" : "+ Image"}</button>
        <input ref={imageInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { insertImage(e.target.files?.[0]); e.target.value = ""; }} />
        {imageError && <span className="text-[12px]" style={{ color: "#B04A3A" }}>{imageError}</span>}
      </div>
      {linkMenu && (
        <div className="flex items-center gap-2 mb-2 p-2 rounded-lg" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}>
          {editor.state.selection.empty && !editor.isActive("link") ? (
            <span className="text-[12px]" style={{ color: "#A79B84" }}>Highlight some text first, then add a link.</span>
          ) : (
            <>
              <input
                autoFocus value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyLink(); } if (e.key === "Escape") setLinkMenu(false); }}
                className="input-field rounded px-2.5 py-1.5 text-[13px]" style={{ flex: 1 }}
              />
              <button type="button" onClick={applyLink} className={btn} style={btnStyle(true)}>Apply</button>
              {editor.isActive("link") && <button type="button" onClick={removeLink} className={btn} style={btnStyle(false)}>Remove</button>}
            </>
          )}
        </div>
      )}
      <EditorContent editor={editor} className="input-field rich-content rounded-lg px-3.5 py-2.5" style={{ minHeight: minRows * 22 }} onKeyDown={(e) => { if (e.key === "Escape") setSlashMenu(null); }} />
      {slashMenu && (
        <div style={{ position: "absolute", top: slashMenu.top, left: slashMenu.left, zIndex: 50, background: "#fff", border: "1px solid #E7DEC9", borderRadius: 10, boxShadow: "0 14px 30px -10px rgba(0,0,0,.25)", minWidth: 160, overflow: "hidden" }}>
          {slashOptions.map((opt) => (
            <button key={opt.label} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => opt.onClick ? opt.onClick() : applySlash(opt.chain)} className="block w-full text-left px-3.5 py-2 text-[13px]" style={{ borderBottom: "1px solid #F0E7D6" }}>{opt.label}</button>
          ))}
        </div>
      )}
      <div className="text-[11px] mt-1.5" style={{ color: "#A79B84" }}>Type / for more formatting options.</div>
    </div>
  );
}
// For short plain-text previews (card summaries, list rows) where rendering
// full rich HTML would look wrong at that size -- strips tags down to the
// plain words, so a rich-text field doesn't leak raw "<div>" markup into a
// caption that was never meant to render HTML.
export function stripHtml(html) {
  if (!html) return "";
  return new DOMParser().parseFromString(html, "text/html").body.textContent.trim();
}
// The student-facing display side -- just renders that same sanitized HTML,
// growing with however much content is there instead of a fixed-height box.
export function RichText({ html, className = "", style = {} }) {
  if (!html) return null;
  return <div className={className} style={style} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}

// Shared by both the student and admin profile pages -- same "old password,
// new password" re-verification flow either way.
export function ChangePasswordCard({ email }) {
  const [oldPw, setOldPw] = useState(""); const [newPw, setNewPw] = useState("");
  const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [done, setDone] = useState(false);
  async function submit() {
    if (newPw.length < 6) { setError("New password needs at least 6 characters."); return; }
    setSaving(true); setError(""); setDone(false);
    const { error: err } = await changePassword(email, oldPw, newPw);
    setSaving(false);
    if (err) { setError(err === "wrong-password" ? "Your current password doesn't match." : err); return; }
    setOldPw(""); setNewPw(""); setDone(true);
  }
  return (
    <div className="card rounded-2xl p-8 mt-6">
      <div className="f-label text-[12px] mb-4" style={{ color: "#71675A" }}>CHANGE PASSWORD</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Current password" type="password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
        <Field label="New password" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="At least 6 characters" />
      </div>
      {error && <div className="text-[13px] mt-3" style={{ color: "#B04A3A" }}>{error}</div>}
      <div className="flex items-center gap-3 mt-4">
        <button disabled={saving || !oldPw || newPw.length < 6} onClick={submit} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">{saving ? "Updating…" : "Update password"}</button>
        {done && <span className="text-[13px] accent-text" style={{ fontWeight: 700 }}>Password updated.</span>}
      </div>
    </div>
  );
}
// Generic file upload (PDF, slides, documents, images) — stored as { name, dataUrl }. In-browser only until Supabase is wired up.
export function FileField({ label, value, onChange, accept }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  async function pick(e) {
    const f = e.target.files?.[0]; if (!f) return;
    setUploading(true); setError("");
    try {
      const url = await uploadFile(f);
      onChange({ name: f.name, dataUrl: url });
    } catch (err) {
      console.error("uploadFile failed", err);
      setError("Upload failed — check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }
  return (
    <div>
      {label && <div className="f-label text-[12px] mb-1.5" style={{ color: "#71675A" }}>{label}</div>}
      <div className="flex items-center gap-3 flex-wrap">
        {value && <div className="flex items-center gap-2 text-[13px] rounded-lg px-3 py-2" style={{ background: "#F0E7D6" }}><FileText size={14} color="#71675A" /> {value.name}<button onClick={() => onChange(null)}><X size={13} color="#A79B84" /></button></div>}
        <label className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600, cursor: uploading ? "default" : "pointer", opacity: uploading ? 0.7 : 1 }}>{uploading ? "Uploading…" : value ? "Replace file" : "Upload file"}<input type="file" accept={accept} onChange={pick} style={{ display: "none" }} disabled={uploading} /></label>
      </div>
      {error && <div className="text-[12px] mt-1.5" style={{ color: "#B04A3A" }}>{error}</div>}
    </div>
  );
}
// Shared between the admin's task view and the student's -- a video file
// plays inline, an image shows inline, anything else (PDF, doc, etc.) is
// just a clear download link. Same files, same component, so they never
// drift apart.
function taskFileKind(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["mp4", "mov", "webm", "m4v"].includes(ext)) return "video";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return "image";
  return "file";
}
export function TaskFileList({ files }) {
  if (!files || files.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {files.map((row) => {
        const file = row.file || row;
        const kind = taskFileKind(file.name);
        return (
          <div key={row.id || file.name} className="rounded-lg overflow-hidden" style={{ border: "1px solid #E7DEC9" }}>
            {kind === "video" && <video controls src={file.dataUrl} className="w-full" style={{ maxHeight: 320, display: "block", background: "#000" }} />}
            {kind === "image" && <img src={file.dataUrl} alt={file.name} style={{ maxWidth: "100%", maxHeight: 320, display: "block" }} />}
            <a href={file.dataUrl} download={file.name} target={kind === "file" ? undefined : "_blank"} rel="noreferrer" className="flex items-center gap-2 px-3 py-2.5 text-[13px]" style={{ color: "var(--accent)", fontWeight: 700 }}><Download size={14} /> {row.label || file.name}</a>
          </div>
        );
      })}
    </div>
  );
}
export function TextArea({ label, ...props }) { return <label className="block">{label && <div className="f-label text-[12px] mb-1.5" style={{ color: "#71675A" }}>{label}</div>}<textarea className="input-field rounded-lg px-3.5 py-2.5 resize-y leading-relaxed" rows={3} {...props} /></label>; }
export function SelectF({ label, options, ...props }) { return <label className="block">{label && <div className="f-label text-[12px] mb-1.5" style={{ color: "#71675A" }}>{label}</div>}<select className="input-field rounded-lg px-3.5 py-2.5" {...props}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>; }
export function ImgField({ label, value, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  // Same fix as slide decks (storage.js) and rich-text images -- a course
  // photo straight off a phone can be several MB, and embedding it as
  // base64 bloated the course's saved size by that much every time.
  async function pick(e) {
    const f = e.target.files?.[0]; if (!f) return;
    setUploading(true); setError("");
    try {
      const url = await uploadFile(await compressImage(f, { maxDim: 1600 }));
      onChange(url);
    } catch (err) {
      console.error("image upload failed", err);
      setError("Upload failed — check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }
  return <div><div className="f-label text-[12px] mb-1.5" style={{ color: "#71675A" }}>{label}</div><div className="flex items-center gap-3"><div className="rounded-lg overflow-hidden flex items-center justify-center shrink-0" style={{ width: 68, height: 68, background: "#F0E7D6" }}>{value ? <img src={value} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <FolderPlus size={20} color="#A79B84" />}</div><label className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600, cursor: uploading ? "default" : "pointer", opacity: uploading ? 0.7 : 1 }}>{uploading ? "Uploading…" : "Upload image"}<input type="file" accept="image/*" onChange={pick} style={{ display: "none" }} disabled={uploading} /></label>{error && <span className="text-[12px]" style={{ color: "#B04A3A" }}>{error}</span>}</div></div>;
}
// Shared shell for every sidebar+content dashboard screen (admin, and both
// student dashboards). The sidebar was a fixed 250px column with no mobile
// behavior at all -- on a real phone width that alone left almost no room
// for the actual content, which is what "everything jam-packed" was. Below
// the md breakpoint the sidebar becomes a slide-out drawer behind a
// hamburger button instead of a permanent column; at md and above it's
// exactly the same fixed sidebar as before. sidebar is passed as already-
// built JSX (unchanged from each screen) so nothing about the existing
// nav items, active-tab logic, or WelcomeTour's data-tour targeting has to
// change -- only how it's positioned/hidden does.
export function DashboardShell({ sidebar, children, maxWidth = 1040 }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen md:flex">
      <div className="flex md:hidden items-center gap-3 px-4 py-3 sticky top-0 z-30" style={{ background: "#FAF6EC", borderBottom: "1px solid #E7DEC9" }}>
        <button onClick={() => setMobileOpen(true)} className="p-2 -ml-2" aria-label="Open menu"><Menu size={22} color="#4A4237" /></button>
        <LogoMark height={30} />
      </div>
      {mobileOpen && <div className="md:hidden fixed inset-0 z-40" style={{ background: "rgba(38,32,25,.35)" }} onClick={() => setMobileOpen(false)} />}
      <div
        className={`w-[250px] shrink-0 px-5 py-6 flex flex-col overflow-y-auto fixed md:static inset-y-0 left-0 z-50 transition-transform duration-200 ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
        style={{ borderRight: "1px solid #E7DEC9", background: "#FAF6EC" }}
        onClick={(e) => { if (e.target.closest("button")) setMobileOpen(false); }}
      >
        {sidebar}
      </div>
      <main className="flex-1 px-4 md:px-10 lg:px-16 py-6 md:py-12 w-full" style={{ maxWidth }}>
        {children}
      </main>
    </div>
  );
}
export function SectionHeader({ eyebrow, title, action }) { return <div className="flex items-center justify-between mb-8 flex-wrap gap-4"><div><div className="f-label text-[13px] mb-2 accent-text">{eyebrow}</div><h1 className="f-display text-[32px]" style={{ fontWeight: 800 }}>{title}</h1></div>{action}</div>; }
export function SidebarLink({ icon: Icon, label, active, onClick }) { return <button onClick={onClick} className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-[15px] w-full text-left transition-colors ${active ? "side-active" : ""}`} style={{ color: active ? undefined : "#4A4237", fontWeight: active ? 700 : 500 }}><Icon size={18} strokeWidth={1.8} /> {label}</button>; }
export function ProgressBar({ pct }) { return <div className="progress-track" style={{ height: 8, width: "100%" }}><div className="progress-fill" style={{ width: `${pct}%` }} /></div>; }

// ---------------- Notification bell (shared shape) ----------------
// The chat screen for both the admin and students. On a laptop it's the
// usual split: names on the left, the open conversation on the right. On a
// phone it behaves like a messaging app instead: the list of people fills the
// screen, tapping one opens that conversation full-width with a Back arrow.
// `mobileOpen` is what a phone is showing (a conversation vs. the list);
// `activeId` is which conversation the laptop view has selected.
export function ChatLayout({ people, activeId, mobileOpen, onSelect, onBack, messages, msg, setMsg, onSend, placeholder = "Write a message…", noMessagesText = "No messages yet — say hello.", pickText = "Select a conversation to open it." }) {
  const active = people.find((p) => p.id === activeId);
  const scroller = useRef(null);
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }, [activeId, messages.length, mobileOpen]);
  return (
    <div className="card rounded-2xl flex overflow-hidden" style={{ height: "min(560px, 74vh)", minHeight: 380 }}>
      <div className={`${mobileOpen ? "hidden sm:block" : "block"} w-full sm:w-[220px] sm:shrink-0 overflow-y-auto`} style={{ borderRight: "1px solid #E7DEC9" }}>
        {people.map((pp) => (
          <button key={pp.id} onClick={() => onSelect(pp.id)} className="w-full text-left px-5 py-4 sm:py-3.5 text-[15px] sm:text-[14px] flex items-center justify-between gap-2" style={{ background: activeId === pp.id ? "color-mix(in srgb, var(--accent) 14%, white)" : "transparent", fontWeight: pp.strong || activeId === pp.id ? 700 : 500, borderBottom: "1px solid #F0E7D6" }}>
            <span className="min-w-0 truncate">{pp.name}</span>
            {pp.unread > 0 && <span className="f-code text-[10px] rounded-full px-2 py-0.5 shrink-0" style={{ background: "var(--accent)", color: "#FAF6EC" }}>{pp.unread}</span>}
            <ChevronRight size={15} color="#C9BFAE" className="sm:hidden shrink-0" />
          </button>
        ))}
      </div>
      <div className={`${mobileOpen ? "flex" : "hidden sm:flex"} flex-1 flex-col min-w-0`}>
        {!active ? <div className="flex-1 flex items-center justify-center text-[14px] px-6 text-center" style={{ color: "#A79B84" }}>{pickText}</div> : (
          <>
            <div className="sm:hidden flex items-center gap-2 px-3 py-3" style={{ borderBottom: "1px solid #E7DEC9" }}>
              <button onClick={onBack} aria-label="Back to all chats" className="rounded-full flex items-center justify-center shrink-0" style={{ width: 40, height: 40, background: "#F0E7D6" }}><ArrowLeft size={18} color="#4A4237" /></button>
              <span className="text-[16px] truncate" style={{ fontWeight: 700 }}>{active.name}</span>
            </div>
            <div ref={scroller} className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-3">
              {messages.length === 0 && <div className="text-[14px]" style={{ color: "#A79B84" }}>{noMessagesText}</div>}
              {messages.map((m, i) => {
                const dayChanged = m.at && (i === 0 || !messages[i - 1].at || new Date(messages[i - 1].at).toDateString() !== new Date(m.at).toDateString());
                return (
                  <React.Fragment key={i}>
                    {dayChanged && <div className="self-center f-code text-[10px] px-3 py-1 rounded-full my-1" style={{ background: "#F0E7D6", color: "#71675A" }}>{formatDayLabel(m.at).toUpperCase()}</div>}
                    <div className="max-w-[82%] sm:max-w-[75%] px-4 py-2.5 rounded-xl text-[15px] sm:text-[14px]" style={{ alignSelf: m.mine ? "flex-end" : "flex-start", background: m.mine ? "var(--accent)" : "#F0E7D6", color: m.mine ? "#FAF6EC" : "#262019", overflowWrap: "anywhere" }}>
                      {m.text}
                      {m.at && <div className="f-code text-[9.5px] mt-1 text-right" style={{ opacity: 0.65 }}>{new Date(m.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</div>}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
            <div className="flex items-center gap-2 p-3 sm:p-4" style={{ borderTop: "1px solid #E7DEC9" }}>
              <input className="input-field rounded-full px-4 py-2.5 flex-1 min-w-0" style={{ fontSize: 16 }} placeholder={placeholder} value={msg} onChange={(e) => setMsg(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onSend()} />
              <button onClick={onSend} aria-label="Send" className="btn-primary rounded-full shrink-0 flex items-center justify-center" style={{ width: 44, height: 44 }}><Send size={16} /></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function NotifBell({ items, seen, onMarkSeen, cleared, onClear }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  // "Seen" only ever drops the red badge -- it never removed anything from
  // the list, which is exactly why the list only ever grew. "Cleared" is
  // the deliberate action that actually removes one, permanently, until
  // whatever caused it happens again under a fresh id.
  const visible = items.filter((n) => !cleared.includes(n.id));
  const unseen = visible.filter((n) => !seen.includes(n.id));
  const PANEL_WIDTH = 300;

  function toggle() {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 8, left: Math.max(12, Math.min(r.right - PANEL_WIDTH, window.innerWidth - PANEL_WIDTH - 12)) });
    }
    setOpen((o) => !o);
    // Merge into whatever was already marked seen -- never replace it.
    // Right after a page reload, tasks/students/community all start empty
    // and fill in moments later from their real fetch, so `items` can be
    // briefly incomplete; replacing the saved seen-list with that partial
    // snapshot would permanently "unsee" notifications that were already
    // read, and they'd reappear as new on the next reload.
    if (!open && unseen.length) onMarkSeen((prev) => [...new Set([...prev, ...visible.map((n) => n.id)])]);
  }
  function clearOne(id) { onClear((prev) => [...new Set([...prev, id])]); }
  function clearAll() { onClear((prev) => [...new Set([...prev, ...visible.map((n) => n.id)])]); }

  useEffect(() => {
    if (!open) return;
    // The panel is portaled onto document.body, outside btnRef's own DOM
    // subtree -- without also checking panelRef, every click inside the
    // panel (Clear all, a per-item x) reads as "outside" and closes it on
    // mousedown before the click (and its onClear) ever fires.
    function onDocClick(e) {
      if (btnRef.current?.contains(e.target)) return;
      if (panelRef.current?.contains(e.target)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  return (
    <div className="relative">
      <button ref={btnRef} onClick={toggle} className="rounded-full flex items-center justify-center relative" style={{ width: 42, height: 42, background: "#F0E7D6" }}>
        <Bell size={18} color="#4A4237" className={unseen.length ? "bell-ring" : ""} />
        {unseen.length > 0 && <span className="f-code rounded-full absolute flex items-center justify-center" style={{ width: 17, height: 17, background: "#B04A3A", color: "#fff", fontSize: 9, top: 3, right: 3 }}>{unseen.length}</span>}
      </button>
      {open && createPortal(
        <div ref={panelRef} className="card modal-in rounded-xl p-4 fixed z-[999]" style={{ width: PANEL_WIDTH, top: pos.top, left: pos.left, maxHeight: "70vh", overflowY: "auto" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="f-label text-[11px]" style={{ color: "#71675A" }}>NOTIFICATIONS</div>
            {visible.length > 0 && <button onClick={clearAll} className="text-[11px]" style={{ color: "#A79B84" }}>Clear all</button>}
          </div>
          {visible.length === 0 ? <div className="text-[13px]" style={{ color: "#A79B84" }}>Nothing new.</div> : visible.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map((n, i) => (
            <div key={n.id} className="py-2.5 flex items-start justify-between gap-2" style={{ borderTop: i > 0 ? "1px solid #F0E7D6" : "none" }}>
              <div className="min-w-0">
                <div className="text-[13px]">{n.t}</div>
                {n.at && <div className="f-code text-[10.5px] mt-1" style={{ color: "#A79B84" }}>{formatWhen(n.at)}</div>}
              </div>
              <button onClick={() => clearOne(n.id)} title="Clear" className="shrink-0 mt-0.5" style={{ color: "#C9BFAE" }}><X size={13} /></button>
            </div>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}

// ---------------- Guide button ----------------
export function GuideButton({ onViewCourses, onSignUp, onViewResources, brand }) {
  const [open, setOpen] = useState(false);
  const links = [
    { t: "Want to apply to a course?", d: "Jump straight to the application.", action: () => { onSignUp(); setOpen(false); } },
    { t: "Want to see what's on offer?", d: "Browse every course in the Room.", action: () => { onViewCourses(); setOpen(false); } },
    { t: "Just want free resources?", d: "No account needed for these.", action: () => { onViewResources(); setOpen(false); } },
  ];
  return (
    <div style={{ position: "fixed", bottom: 26, right: 26, zIndex: 50 }}>
      {open && <div className="card modal-in rounded-2xl p-5 mb-4" style={{ width: 300, boxShadow: "0 24px 50px -20px rgba(38,32,25,.3)" }}><div className="f-display text-[18px] mb-1" style={{ fontWeight: 700 }}>Where do you want to go?</div><div className="text-[13px] mb-4" style={{ color: "#71675A" }}>A quick guide to the Room.</div><div className="flex flex-col gap-2 mb-4">{links.map((l, i) => <button key={i} onClick={l.action} className="text-left rounded-xl p-3.5" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}><div className="text-[14px]" style={{ fontWeight: 700 }}>{l.t}</div><div className="text-[12px] mt-0.5" style={{ color: "#71675A" }}>{l.d}</div></button>)}</div><div className="pt-4" style={{ borderTop: "1px solid #E7DEC9" }}><div className="text-[12px] mb-2" style={{ color: "#71675A" }}>Still stuck? Reach us directly.</div><div className="flex gap-2"><a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer" className="btn-primary rounded-lg py-2 flex-1 text-[12px] text-center flex items-center justify-center gap-1.5"><Phone size={12} /> WhatsApp</a><a href={`mailto:${brand.email}`} className="btn-soft rounded-lg py-2 flex-1 text-[12px] text-center flex items-center justify-center gap-1.5"><Mail size={12} /> Email</a></div></div></div>}
      <button onClick={() => setOpen((o) => !o)} className="btn-primary help-pulse rounded-full flex items-center justify-center" style={{ width: 60, height: 60, marginLeft: "auto" }}>{open ? <X size={22} /> : <Layers size={26} />}</button>
    </div>
  );
}

// =========================================================
// LANDING
// =========================================================
// Renders a testimonial exactly the way the admin's own template preview
// does, so what's shown here is never a separate approximation. Falls back
// to a plain quote-in-a-box (the original look) until a template's been
// uploaded, so the landing page never ends up with an empty-looking
// section just because the template step hasn't happened yet.
function TestimonialCard({ t, template, theme = "dark", maxWidth, onViewFull }) {
  const [url, setUrl] = useState(null);
  const light = theme === "light";
  useEffect(() => {
    if (!template) return;
    let cancelled = false; let objectUrl = null;
    renderTestimonialCard(template.file.dataUrl, t.photo?.dataUrl || null, {
      name: t.name, studentId: t.studentId, quote: t.quote,
      photoBox: template.photoBox, namePos: template.namePos, idPos: template.idPos, quoteBox: template.quoteBox,
      fontSizePct: template.fontSizePct, quoteFontSizePct: template.quoteFontSizePct, photoZoom: t.photoZoom, photoPanXPct: t.photoPanXPct, photoPanYPct: t.photoPanYPct,
    }).then((u) => { if (cancelled) { URL.revokeObjectURL(u); return; } objectUrl = u; setUrl(u); }).catch((e) => console.error("renderTestimonialCard failed", e));
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [template, t.photo?.dataUrl, t.name, t.studentId, t.quote, t.photoZoom, t.photoPanXPct, t.photoPanYPct]);
  if (template) {
    // The card image is a compact teaser -- it bakes in the photo, name
    // and ID fine (always short), and does its best with the quote, but
    // a picture can't reflow text the way a page can, so a long story
    // either shrinks to the point of being unreadable or gets cut off.
    // Rather than fight that inside the card itself (an in-place
    // dropdown made for a long, awkward reveal), "Read full story" is a
    // plain link to the dedicated testimonials page, where the complete
    // quote sits next to the card as normal text -- see TestimonialsPage.
    return (
      <div className="card-pop rounded-2xl overflow-hidden h-full flex flex-col mx-auto" style={{ border: light ? "1px solid #E7DEC9" : "1px solid rgba(250,246,236,.2)", maxWidth: maxWidth ? `min(100%, ${maxWidth}px)` : "100%" }}>
        {url ? <img src={url} alt="" style={{ width: "100%", display: "block" }} /> : <div style={{ aspectRatio: "4/3", background: light ? "#F0E7D6" : "rgba(250,246,236,.09)" }} />}
        {onViewFull && (
          <button onClick={onViewFull} className="w-full text-left px-5 py-3 text-[12px] mt-auto flex items-center justify-between gap-2" style={light ? { color: "#71675A", background: "#FAF6EC" } : { color: "#CDE8F5", background: "rgba(250,246,236,.09)" }}>
            <span style={{ fontWeight: 700 }}>Read full story</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-2xl p-8 h-full" style={light ? { background: "#fff", border: "1px solid #E7DEC9" } : { background: "rgba(250,246,236,.09)", border: "1px solid rgba(250,246,236,.2)" }}>
      <div className="flex gap-1 mb-4">{[...Array(5)].map((_, si) => <Star key={si} size={13} fill="#B8912E" color="#B8912E" />)}</div>
      <div className="text-[17px] leading-relaxed mb-6" style={{ color: light ? "#4A4237" : "#FAF6EC", fontStyle: "italic" }}>"{t.quote}"</div>
      <div className="text-[14px]" style={{ color: light ? "var(--accent)" : "#CDE8F5", fontWeight: 700 }}>{t.name}</div>
    </div>
  );
}
const HOWITWORKS_STEPS = [
  { n: "01", t: "Create Account", d: "Sign up with your basic information.", src: HOWITWORKS_01ACCOUNT_SRC },
  { n: "02", t: "Choose Your Course", d: "Pick a course and answer its application questions.", src: HOWITWORKS_02COURSE_SRC },
  { n: "03", t: "Application Review", d: "Reviewed by the Room. Status shows Pending Review.", src: HOWITWORKS_03REVIEW_SRC },
  { n: "04", t: "Receive Your Code", d: "Once approved, keep an eye on your email for your code — check spam too, just in case.", src: HOWITWORKS_04EMAIL_SRC },
  { n: "05", t: "Enter Code & Join", d: "Verify your code and step straight into your dashboard.", src: HOWITWORKS_05CODE_SRC },
];
// A phone mockup that tracks the real "How It Works" screenshots to
// whichever step card is nearest the middle of the viewport, recomputed
// on every scroll frame (not a fixed trigger line) so the phone never
// feels like it's lagging a beat behind the actual scroll.
function HowItWorksSection() {
  const [active, setActive] = useState(0);
  const stepRefs = useRef([]);
  useEffect(() => {
    let ticking = false;
    function update() {
      ticking = false;
      const mid = window.innerHeight / 2;
      let best = 0, bestDist = Infinity;
      stepRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dist = Math.abs((r.top + r.bottom) / 2 - mid);
        if (dist < bestDist) { bestDist = dist; best = i; }
      });
      setActive(best);
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);
  return (
    <section id="how" className="px-8 md:px-16 py-28" style={{ background: "#F0E7D6" }}>
      <div className="max-w-[1500px] mx-auto grid md:grid-cols-2 gap-16">
        {/* The extra bottom padding at md/lg isn't decorative -- it's buffer
            for the sticky phone opposite. A sticky element can only stay
            pinned for (this column's height minus the phone's own height)
            of scrolling before it runs out of room and detaches early,
            scrolling off partially cut-off. Making the phone bigger for
            desktop shrank that margin enough that it detached around step
            3-4 instead of after step 5. Padding this column back out
            restores the buffer the bigger phone eats into. */}
        <div className="md:order-1 md:pb-56 lg:pb-64">
          <Reveal><div className="f-label text-[13px] mb-4 accent-text">GET STARTED</div><h2 className="f-display text-[44px] mb-10" style={{ fontWeight: 800 }}>How you actually get into the Room.</h2></Reveal>
          <div className="flex flex-col gap-4">
            {HOWITWORKS_STEPS.map((s, i) => (
              <div
                key={i}
                ref={(el) => { stepRefs.current[i] = el; }}
                className="card rounded-2xl p-6 flex items-start gap-4"
                style={{
                  opacity: active === i ? 1 : 0.55,
                  transform: active === i ? "scale(1)" : "scale(.98)",
                  borderColor: active === i ? "color-mix(in srgb, var(--accent) 35%, #E7DEC9)" : "#E7DEC9",
                  boxShadow: active === i ? "0 16px 32px -20px rgba(38,32,25,.22)" : "none",
                  transition: "opacity .3s ease, transform .3s ease, border-color .3s ease, box-shadow .3s ease",
                }}
              >
                <div className="f-code text-[15px] shrink-0" style={{ color: active === i ? "var(--accent)" : "#B8912E", fontWeight: 600, transition: "color .3s ease" }}>{s.n}</div>
                <div><div className="f-display text-[19px] mb-1" style={{ fontWeight: 700 }}>{s.t}</div><div className="text-[14px]" style={{ color: "#71675A" }}>{s.d}</div></div>
              </div>
            ))}
          </div>
        </div>
        <div className="order-first md:order-2">
          <div style={{ position: "sticky", top: 40 }}>
          <div className="mx-auto w-[220px] md:w-[300px] lg:w-[330px]" style={{ position: "relative", aspectRatio: "360/726", filter: "drop-shadow(0 30px 50px rgba(38,32,25,.3))" }}>
            <div style={{ position: "absolute", left: "7.5%", top: "4.4%", width: "85.3%", height: "91.9%", borderRadius: 17, overflow: "hidden", background: "#FAF6EC" }}>
              {HOWITWORKS_STEPS.map((s, i) => (
                <img key={i} src={s.src} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center", opacity: active === i ? 1 : 0, transition: "opacity .18s ease" }} />
              ))}
            </div>
            <img src={HOWITWORKS_PHONEFRAME_SRC} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 2, pointerEvents: "none" }} />
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export function Landing({ waitlistBanner, courses, resources, testimonials, faqs, brand, onSignIn, onSignUp, onViewCourses, onViewResources, onViewCourseDetail, onViewTestimonials }) {
  const publishedTestimonials = testimonials.filter((t) => t.published !== false);
  const visibleTestimonials = publishedTestimonials.slice(0, 3);
  const publicResources = resources.filter((r) => r.isPublic);
  const liveCourses = courses.filter((c) => c.status === "live").slice(0, 2);
  const [faqOpen, setFaqOpen] = useState(null);
  return (
    <div className="min-h-screen">
      {/* overflow-hidden scoped to just the hero (not the whole page) --
          on the page root it was silently breaking position:sticky for
          every descendant, including the How It Works phone, which
          needs its sticky containing block to not have overflow set
          anywhere above it. The hero's own full-bleed image/gradient
          are already contained by its own position:relative, so moving
          the clip here changes nothing about how the hero looks. */}
      {/* Dark fallback background so the hero reads as "dark photo, still
          loading" instead of a flash of plain white -- now that the hero
          image is its own file (for speed) rather than baked into the JS
          bundle, there's a brief real network gap before it paints, and an
          un-backgrounded header showed through to white during that gap. */}
      <header className="relative overflow-hidden" style={{ minHeight: "92vh", background: "#1E2A38" }}>
        {/* fetchPriority tells the browser to fetch this ahead of
            lower-priority requests competing for bandwidth at the same
            moment (icons, fonts, etc.), since this is the very first thing
            anyone sees -- shrinks the window the dark fallback above is
            visible for. */}
        <img src={HERO_SRC} alt="" fetchPriority="high" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(100deg, rgba(30,42,56,.82) 0%, rgba(30,42,56,.58) 42%, rgba(30,42,56,.16) 70%, rgba(30,42,56,0) 100%)" }} />
        <nav className="relative flex items-center justify-between px-8 md:px-16 py-6 max-w-[1500px] mx-auto">
          <LogoMark height={84} />
          <div className="hidden md:flex items-center gap-8 text-[14px]" style={{ color: "#F3EEE1", fontWeight: 700 }}><button onClick={onViewCourses} style={{ color: "#F3EEE1" }}>Courses</button><a href="#how" style={{ color: "#F3EEE1" }}>How It Works</a><a href="#about" style={{ color: "#F3EEE1" }}>About</a><button onClick={onViewResources} style={{ color: "#F3EEE1" }}>Resources</button><a href="#faq" style={{ color: "#F3EEE1" }}>FAQ</a></div>
          <div className="flex items-center gap-3"><button onClick={onSignIn} className="text-[14px] px-3 py-2" style={{ color: "#F3EEE1", fontWeight: 700 }}>Sign In</button><button onClick={() => onSignUp()} className="btn-primary px-6 py-3 rounded-full text-[15px]" style={{ fontWeight: 700 }}>Join the Room</button></div>
        </nav>
        <div className="relative px-8 md:px-16 pt-14 md:pt-20 pb-28 max-w-[700px]">
          <div className="reveal in f-label text-[13px] mb-6" style={{ color: "#CDE8F5" }}>WELCOME TO FJ ROOM</div>
          <h1 className="reveal in f-display text-[58px] md:text-[88px] leading-[1.0] mb-8" style={{ fontWeight: 800, color: "#FAF6EC", animationDelay: "100ms" }}>Learn with<br /><span style={{ fontStyle: "italic" }}>purpose.</span></h1>
          <p className="reveal in text-[19px] md:text-[21px] leading-relaxed mb-10" style={{ color: "#EDF1F3", animationDelay: "200ms", maxWidth: 520 }}>A space to learn practical skills, build confidence, and turn what you learn into something you can actually use.</p>
          <div className="reveal in flex items-center gap-4 flex-wrap" style={{ animationDelay: "300ms" }}><button onClick={onViewCourses} className="btn-primary px-8 py-4 rounded-full text-[16px] flex items-center gap-2" style={{ fontWeight: 700 }}>Explore Courses <ArrowRight size={18} /></button><a href="#how" className="px-8 py-4 rounded-full text-[16px]" style={{ fontWeight: 700, border: "1.5px solid rgba(250,246,236,.65)", color: "#FAF6EC" }}>How It Works</a></div>
        </div>
      </header>

      {waitlistBanner}

      <section className="max-w-[1500px] mx-auto px-8 md:px-16 pt-24 pb-20">
        <Reveal><div className="flex items-end justify-between mb-12 flex-wrap gap-4"><div><div className="f-label text-[13px] mb-4 accent-text">EXPLORE</div><h2 className="f-display text-[42px]" style={{ fontWeight: 800 }}>Our Courses</h2></div><button onClick={onViewCourses} className="text-[14px] accent-text shrink-0" style={{ fontWeight: 700 }}>View All Courses →</button></div></Reveal>
        <div className="grid md:grid-cols-2 gap-6">
          {liveCourses.map((c, i) => (
            <Reveal key={c.id} delay={i * 90}>
              <button onClick={() => onViewCourseDetail(c.id)} className="card card-pop rounded-2xl overflow-hidden flex flex-col h-full w-full text-left">
                <CourseImage src={c.image} radius={0} />
                <div className="p-6 flex flex-col flex-1"><div className="f-display text-[20px] mb-2" style={{ fontWeight: 700 }}>{c.title}</div><div className="text-[14px] mb-4 flex-1" style={{ color: "#71675A" }}>{c.tagline}</div><span className="btn-soft rounded-full px-4 py-2 text-[12px] self-start" style={{ fontWeight: 700 }}>Apply →</span></div>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <HowItWorksSection />

      <section className="max-w-[1500px] mx-auto px-8 md:px-16 py-28">
        <div className="grid md:grid-cols-2 gap-16 items-center mb-16">
          <Reveal><div className="f-label text-[13px] mb-4 accent-text">OUR WHY</div><h2 className="f-display text-[38px] mb-6" style={{ fontWeight: 800 }}>Why our courses are created.</h2><p className="text-[16px] leading-relaxed mb-5" style={{ color: "#4A4237" }}>You shouldn't have to spend time learning a skill only to finish the course and wonder what to do next. FJ Room exists to help people learn skills they can apply, practise, and build real opportunities with.</p><p className="f-display text-[22px]" style={{ fontStyle: "italic", color: "var(--accent)", fontWeight: 700 }}>Learn it. Practise it. Use it. Grow with it.</p></Reveal>
          <Reveal delay={100}><div className="rounded-2xl p-10 flex items-center justify-center" style={{ background: "linear-gradient(155deg, color-mix(in srgb, var(--accent) 16%, white), #F0E7D6)", minHeight: 260 }}><div className="f-display text-center text-[26px] leading-snug" style={{ fontStyle: "italic", color: "var(--accent)", fontWeight: 700 }}>"You don't just take courses here. You grow."</div></div></Reveal>
        </div>
        <Reveal><div className="rounded-2xl p-10 grid md:grid-cols-2 gap-10" style={{ background: "var(--accent)" }}><div><div className="f-label text-[13px] mb-3" style={{ color: "#CDE8F5" }}>OUR MISSION</div><p className="text-[17px] leading-relaxed" style={{ color: "#FAF6EC" }}>To help people build practical digital skills through intentional learning, real world practice, and meaningful support.</p></div><div><div className="f-label text-[13px] mb-3" style={{ color: "#CDE8F5" }}>OUR VISION</div><p className="text-[17px] leading-relaxed" style={{ color: "#FAF6EC" }}>A world where learning is practical, accessible, and personal.</p></div></div></Reveal>
      </section>

      <section id="about" className="px-8 md:px-16 py-28" style={{ background: "#F3E9D6" }}>
        <div className="max-w-[1500px] mx-auto grid md:grid-cols-5 gap-16 items-center">
        <Reveal className="md:col-span-2 flex justify-center"><div className="rounded-3xl overflow-hidden" style={{ width: 280, height: 280 }}><img src={CREATOR_SRC} alt="Fidelia Joseph" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div></Reveal>
        <Reveal delay={100} className="md:col-span-3">
          <div className="f-label text-[13px] mb-4 accent-text">MEET THE CREATOR</div><h2 className="f-display text-[40px] mb-6" style={{ fontWeight: 800 }}>Fidelia Joseph.</h2>
          <p className="f-display text-[20px] leading-relaxed mb-5" style={{ fontStyle: "italic", color: "#4A4237" }}>"You're not in this room by mistake. You're here to learn. I've been coaching for over two years now, and I kept seeing the same thing: people finishing a course and still not knowing what to actually do with it. So I asked myself: what if it wasn't just an LMS. What if it was a room. Somewhere that feels cozy, somewhere homely, where you can learn freely, ask your questions, and get all the clarity and guidance you need, to stay positioned, and to actually make the money you set out to make."</p>
          <div className="text-[14px]" style={{ color: "#71675A", fontWeight: 600 }}>— The Creator</div>
        </Reveal>
        </div>
      </section>

      <section className="px-8 md:px-16 py-28" style={{ background: "#FFFDF6" }}>
        <div className="max-w-[1500px] mx-auto">
        <Reveal><div className="flex items-end justify-between mb-10 flex-wrap gap-4"><div><div className="f-label text-[13px] mb-4 accent-text">FREE RESOURCES</div><h2 className="f-display text-[34px]" style={{ fontWeight: 800 }}>Templates, guides & checklists.</h2></div><button onClick={onViewResources} className="btn-ghost rounded-full px-5 py-2.5 text-[13px]" style={{ fontWeight: 700 }}>Browse Resources</button></div></Reveal>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">{publicResources.slice(0, 4).map((r, i) => <Reveal key={r.id} delay={i * 80}><div className="card card-pop rounded-xl p-5 flex flex-col h-full"><FileText size={22} color="var(--accent)" className="mb-3" /><div className="text-[15px] mb-1" style={{ fontWeight: 700, lineHeight: 1.3, height: "2.6em", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.title}</div><div className="text-[13px] mb-3 flex-1" style={{ color: "#71675A", lineHeight: 1.5, height: "4.5em", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.description}</div><div className="flex items-center gap-1.5 text-[12px] accent-text" style={{ fontWeight: 700 }}><Download size={13} /> FREE {r.kind === "file" ? "DOWNLOAD" : "RESOURCE"}</div></div></Reveal>)}</div>
        </div>
      </section>

      <section className="px-8 md:px-16 py-28" style={{ background: "var(--accent)" }}>
        <div className="max-w-[1500px] mx-auto"><Reveal><div className="f-label text-[13px] mb-4" style={{ color: "#CDE8F5" }}>FROM THE ROOM</div><h2 className="f-display text-[36px] mb-16 max-w-[640px]" style={{ fontWeight: 800, color: "#FAF6EC" }}>Real words from real students.</h2></Reveal>
          <div className="grid md:grid-cols-3 gap-6">{visibleTestimonials.map((t, i) => <Reveal key={t.id} delay={i * 90}><TestimonialCard t={t} template={brand.testimonialTemplate} maxWidth={290} onViewFull={onViewTestimonials} /></Reveal>)}</div>
          {publishedTestimonials.length > 3 && <div className="text-center mt-10"><button onClick={onViewTestimonials} className="rounded-full px-6 py-3 text-[14px]" style={{ background: "rgba(250,246,236,.14)", color: "#FAF6EC", fontWeight: 700 }}>View all testimonials</button></div>}
        </div>
      </section>

      <section id="faq" className="max-w-[1000px] mx-auto px-8 md:px-16 py-28">
        <Reveal><div className="f-label text-[13px] mb-4 accent-text">FAQ</div><h2 className="f-display text-[38px] mb-12" style={{ fontWeight: 800 }}>Frequently asked questions.</h2></Reveal>
        <div className="flex flex-col gap-3 mb-10">{faqs.map((f, i) => <Reveal key={f.id} delay={i * 50}><div className="card rounded-xl overflow-hidden"><button onClick={() => setFaqOpen(faqOpen === i ? null : i)} className="w-full flex items-center justify-between px-6 py-5 text-left"><span className="text-[16px]" style={{ fontWeight: 700 }}>{f.q}</span><ChevronDown size={18} color="#A79B84" style={{ transform: faqOpen === i ? "rotate(180deg)" : "none", transition: "transform .2s", flexShrink: 0 }} /></button>{faqOpen === i && <div className="px-6 pb-5 text-[14px]" style={{ color: "#71675A" }}>{f.a}</div>}</div></Reveal>)}</div>
        <Reveal><div className="rounded-2xl p-10 text-center" style={{ background: "color-mix(in srgb, var(--accent) 10%, white)" }}><div className="f-display text-[22px] mb-2" style={{ fontWeight: 800 }}>Still have questions?</div><a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer" className="btn-primary rounded-full px-7 py-3.5 text-[15px] inline-block mt-4" style={{ fontWeight: 700 }}>Message us on WhatsApp</a></div></Reveal>
      </section>

      <footer className="px-8 md:px-16 py-16" style={{ background: "#262019" }}>
        <div className="max-w-[1500px] mx-auto">
          <div className="f-display text-[28px] mb-1" style={{ color: "#FAF6EC", fontStyle: "italic", fontWeight: 700 }}>This is more than learning.</div>
          <div className="f-display text-[28px] mb-12" style={{ color: "#FAF6EC", fontStyle: "italic", fontWeight: 700 }}>This is your growth room.</div>
          <div className="grid md:grid-cols-3 gap-10 pt-10" style={{ borderTop: "1px solid rgba(250,246,236,.14)" }}>
            <LogoMark height={50} />
            <div className="flex flex-col gap-3 text-[15px]" style={{ color: "#F3EEE1", fontWeight: 700 }}><button onClick={onViewCourses} style={{ color: "#F3EEE1", textAlign: "left" }}>Courses</button><a href="#how" style={{ color: "#F3EEE1" }}>How It Works</a><a href="#about" style={{ color: "#F3EEE1" }}>About</a><button onClick={onViewResources} style={{ color: "#F3EEE1", textAlign: "left" }}>Resources</button><a href="#faq" style={{ color: "#F3EEE1" }}>FAQ</a></div>
            <div className="flex flex-col gap-3"><a href={`mailto:${brand.email}`} className="flex items-center gap-3 text-[15px]" style={{ color: "#F3EEE1" }}><span className="rounded-full flex items-center justify-center" style={{ width: 36, height: 36, background: "rgba(250,246,236,.1)" }}><Mail size={16} /></span> {brand.email}</a><a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 text-[15px]" style={{ color: "#F3EEE1" }}><span className="rounded-full flex items-center justify-center" style={{ width: 36, height: 36, background: "rgba(250,246,236,.1)" }}><Phone size={16} /></span> WhatsApp us</a><div className="flex items-center gap-3 mt-1"><a href={`https://instagram.com/${brand.instagram}`} target="_blank" rel="noreferrer" className="rounded-full flex items-center justify-center" style={{ width: 36, height: 36, background: "rgba(250,246,236,.1)", color: "#F3EEE1" }}><Instagram size={16} /></a><a href={`https://twitter.com/${brand.twitter}`} target="_blank" rel="noreferrer" className="rounded-full flex items-center justify-center" style={{ width: 36, height: 36, background: "rgba(250,246,236,.1)", color: "#F3EEE1" }}><Twitter size={16} /></a></div></div>
          </div>
          <div className="f-code text-[11px] mt-12" style={{ color: "#615748" }}>© 2026 FJ ROOM. ALL RIGHTS RESERVED.</div>
        </div>
      </footer>
      <GuideButton onViewCourses={onViewCourses} onSignUp={onSignUp} onViewResources={onViewResources} brand={brand} />
    </div>
  );
}
export function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null); const [visible, setVisible] = useState(false);
  useEffect(() => { const el = ref.current; if (!el) return; const obs = new IntersectionObserver((entries) => { entries.forEach((e) => { if (e.isIntersecting) { setVisible(true); obs.unobserve(el); } }); }, { threshold: 0.15 }); obs.observe(el); return () => obs.disconnect(); }, []);
  return <div ref={ref} className={`reveal ${visible ? "in" : ""} ${className}`} style={{ animationDelay: `${delay}ms` }}>{children}</div>;
}

// =========================================================
// COURSES INDEX / DETAIL / RESOURCES
// =========================================================
export function BackBar({ onBack }) { return <nav className="flex items-center justify-between px-8 md:px-16 py-6 max-w-[1500px] mx-auto"><button onClick={onBack} className="flex items-center gap-3 text-[14px]" style={{ color: "#4A4237", fontWeight: 700 }}><ArrowLeft size={17} /> Back to FJ Room</button><LogoMark height={56} /></nav>; }
export function CoursesIndex({ courses, onBack, onOpen }) {
  const [levelFilter, setLevelFilter] = useState("all");
  const liveCourses = courses.filter((c) => c.status === "live" && (levelFilter === "all" || c.level === levelFilter));
  return (
    <div className="min-h-screen">
      <BackBar onBack={onBack} />
      <header className="max-w-[900px] mx-auto px-8 text-center pt-8 pb-14"><div className="f-label text-[13px] mb-4 accent-text">ALL COURSES</div><h1 className="f-display text-[46px] mb-4" style={{ fontWeight: 800 }}>Find your course.</h1><p className="text-[16px]" style={{ color: "#71675A" }}>Every course in FJ Room is built to help you gain real skills, solve real problems, and stand out in the real world.</p></header>
      <div className="max-w-[1200px] mx-auto px-8 flex items-center gap-2 mb-10 flex-wrap">{["all", "Beginner", "Intermediate", "Advanced"].map((l) => <button key={l} onClick={() => setLevelFilter(l)} className="rounded-full px-4 py-2 text-[13px]" style={{ background: levelFilter === l ? "var(--accent)" : "#F0E7D6", color: levelFilter === l ? "#FAF6EC" : "#71675A", fontWeight: 700 }}>{l === "all" ? "All levels" : l}</button>)}</div>
      <div className="max-w-[1200px] mx-auto px-8 pb-14 grid md:grid-cols-3 gap-6">{liveCourses.map((c, i) => <Reveal key={c.id} delay={i * 90}><button onClick={() => onOpen(c.id)} className="card card-pop rounded-2xl overflow-hidden w-full text-left flex flex-col h-full"><CourseImage src={c.image} radius={0} /><div className="p-6"><div className="f-display text-[20px] mb-2" style={{ fontWeight: 700 }}>{c.title}</div><div className="text-[14px] mb-2" style={{ color: "#71675A" }}>{c.tagline}</div>{c.showPrice && c.price && <PriceBadge price={c.price} />}</div></button></Reveal>)}</div>
      <div className="max-w-[1200px] mx-auto px-8 pb-28 text-center text-[13px]" style={{ color: "#A79B84" }}>More courses are on the way.</div>
    </div>
  );
}
export function CourseDetail({ course, testimonials, brand, onBack, onApply, onViewTestimonials }) {
  const related = testimonials.filter((t) => course.testimonialIds?.includes(t.id) && t.published !== false);
  return (
    <div className="min-h-screen">
      <BackBar onBack={onBack} />
      <div className="max-w-[1000px] mx-auto px-8 pb-28">
        <Reveal><div className="mb-10"><CourseImage src={course.image} ratio="21/9" iconSize={60} /></div></Reveal>
        <Reveal delay={80}><div className="f-code text-[13px] mb-3 accent-text">{course.level?.toUpperCase()} · {course.durationWeeks} WEEKS · {course.modules.length} MODULES</div>{course.showPrice && course.price && <div className="mb-4"><PriceBadge price={course.price} large /></div>}<h1 className="f-display text-[42px] mb-3" style={{ fontWeight: 800 }}>{course.title}</h1><p className="f-display text-[20px] mb-6" style={{ fontStyle: "italic", color: "var(--accent)" }}>{course.tagline}</p><p className="text-[16px] leading-relaxed mb-10 whitespace-pre-wrap" style={{ color: "#4A4237", maxWidth: 640 }}>{course.description}</p></Reveal>
        {course.outcomes?.length > 0 && <Reveal delay={140}><div className="card rounded-2xl p-8 mb-8"><div className="f-display text-[20px] mb-5" style={{ fontWeight: 700 }}>What you'll learn</div><div className="grid md:grid-cols-2 gap-3">{course.outcomes.map((o, i) => <div key={i} className="flex items-start gap-2.5 text-[15px]" style={{ color: "#4A4237" }}><CheckCircle2 size={16} color="var(--accent)" className="mt-0.5 shrink-0" /> {o}</div>)}</div></div></Reveal>}
        {related.length > 0 && <Reveal delay={180}><div className="mb-10"><div className="f-label text-[12px] mb-4" style={{ color: "#71675A" }}>WHAT STUDENTS SAY</div><div className="grid md:grid-cols-2 gap-4">{related.map((t) => <TestimonialCard key={t.id} t={t} template={brand?.testimonialTemplate} theme="light" maxWidth={260} onViewFull={onViewTestimonials} />)}</div></div></Reveal>}
        <Reveal delay={220}><button onClick={() => onApply(course.id)} className="btn-primary rounded-full px-8 py-4 text-[16px]" style={{ fontWeight: 700 }}>Apply for Course</button></Reveal>
      </div>
    </div>
  );
}
// A dedicated page for every published testimonial -- the compact card
// (photo, name, ID, a teaser of the quote) sits beside the complete quote
// as plain, normal text, one row per student, stacked down the page. The
// card image still can't grow to fit a long story without either
// shrinking the text unreadably or cutting it off, so this is where the
// whole thing is always readable regardless of length, with no click or
// drop-down needed to get there.
export function TestimonialsPage({ testimonials, brand, onBack }) {
  const published = testimonials.filter((t) => t.published !== false);
  return (
    <div className="min-h-screen">
      <BackBar onBack={onBack} />
      <header className="max-w-[800px] mx-auto px-8 text-center pt-8 pb-16">
        <div className="f-label text-[13px] mb-4 accent-text">FROM THE ROOM</div>
        <h1 className="f-display text-[42px] mb-4" style={{ fontWeight: 800 }}>Real words from real students.</h1>
      </header>
      <div className="max-w-[980px] mx-auto px-8 pb-28 flex flex-col">
        {published.map((t, i) => {
          const details = [t.programme, t.cohort].filter(Boolean).join(" · ");
          return (
            <Reveal key={t.id} delay={Math.min(i, 6) * 70}>
              <div className="flex flex-col sm:flex-row gap-7 sm:gap-10 items-start py-10" style={{ borderTop: i > 0 ? "1px solid #E7DEC9" : "none" }}>
                <div className="shrink-0 w-full sm:w-[240px]">
                  <TestimonialCard t={t} template={brand?.testimonialTemplate} theme="light" />
                </div>
                <div className="flex-1 min-w-0">
                  {details && <div className="f-label text-[11px] mb-3 accent-text">{details.toUpperCase()}</div>}
                  <div className="f-display text-[21px] leading-relaxed" style={{ fontStyle: "italic", color: "#262019" }}>"{t.quote}"</div>
                  <div className="text-[14px] mt-4" style={{ fontWeight: 700, color: "var(--accent)" }}>{t.name}</div>
                </div>
              </div>
            </Reveal>
          );
        })}
        {published.length === 0 && <div className="text-center py-20 text-[15px]" style={{ color: "#A79B84" }}>No testimonials yet.</div>}
      </div>
    </div>
  );
}
// Shown when a student clicks "View" on a resource — full details before deciding to download.
// An uploaded HTML file shown as a real, working web page. The storage bucket
// won't serve an .html file as a page (it hands it back as plain text, which is
// a deliberate safety rule), so the file is fetched and run inside a
// sandboxed frame instead. The sandbox leaves out "allow-same-origin", so the
// page runs as a stranger to FJ Room: its scripts work (buttons, copy, tabs)
// but it can't read the site's logins, storage or anything else.
function InteractivePageViewer({ resource, onClose, onBrowseMore }) {
  const [html, setHtml] = useState(null);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setHtml(null); setError(false);
    fetch(resource.file?.dataUrl || "")
      .then((r) => { if (!r.ok) throw new Error("bad response"); return r.text(); })
      .then((t) => { if (!cancelled) setHtml(t); })
      .catch((e) => { console.error("interactive page failed to load", e); if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [resource.file?.dataUrl]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  function copyLink() {
    navigator.clipboard?.writeText(`${window.location.origin}/?r=${resource.id}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});
  }
  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: "#FAF6EC", zIndex: 999 }}>
      <div className="flex items-center justify-between gap-3 px-3 sm:px-6 py-3 shrink-0" style={{ background: "#FFFDF6", borderBottom: "1px solid #E7DEC9" }}>
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={onClose} aria-label="Back" className="rounded-full flex items-center justify-center shrink-0" style={{ width: 40, height: 40, background: "#F0E7D6" }}><ArrowLeft size={18} color="#4A4237" /></button>
          <div className="min-w-0"><div className="text-[15px] truncate" style={{ fontWeight: 700 }}>{resource.title}</div><div className="f-code text-[10px]" style={{ color: "#A79B84" }}>FJ ROOM · FREE RESOURCE</div></div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {resource.isPublic && <button onClick={copyLink} className="btn-soft rounded-full px-4 py-2 text-[12px] hidden sm:block" style={{ fontWeight: 700 }}>{copied ? "Link copied!" : "Copy link"}</button>}
          {onBrowseMore && <button onClick={onBrowseMore} className="btn-primary rounded-full px-4 py-2 text-[12px] flex items-center gap-1.5" style={{ fontWeight: 700 }}>More free resources <ArrowRight size={13} /></button>}
        </div>
      </div>
      <div className="flex-1 min-h-0 relative">
        {html == null && !error && <div className="absolute inset-0 flex items-center justify-center text-[14px]" style={{ color: "#A79B84" }}>Opening…</div>}
        {error && <div className="absolute inset-0 flex items-center justify-center text-center px-6 text-[14px]" style={{ color: "#B04A3A" }}>This page couldn't be opened right now. Please check your connection and try again.</div>}
        {html != null && <iframe title={resource.title} srcDoc={html} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads" allow="clipboard-write" style={{ width: "100%", height: "100%", border: "none", background: "#fff", display: "block" }} />}
      </div>
    </div>
  );
}
export function ResourceDetail({ resource, onClose, onBrowseMore }) {
  const [copied, setCopied] = useState(false);
  // An interactive page gets the same preview card as every other resource
  // first (title, description, a nudge toward the rest of the site); the page
  // itself only opens when they choose to.
  const [pageOpen, setPageOpen] = useState(false);
  const isPage = resource.kind === "page" && !!resource.file;
  // Free (public) resources ask for an email first -- once per device -- then
  // open straight away. It never blocks: saving the email is fire-and-forget.
  const [askEmail, setAskEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  function doAction() {
    if (isPage) { setPageOpen(true); return; }
    if (resource.kind === "file" && resource.file) {
      const a = document.createElement("a");
      a.href = resource.file.dataUrl; a.download = resource.file.name; a.target = "_blank"; a.rel = "noreferrer";
      document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    window.open(resource.url, "_blank", "noopener");
  }
  function start() {
    const saved = getSavedLeadEmail();
    if (saved) { recordFreeResourceEmail(saved, resource.title); doAction(); return; }
    setAskEmail(true);
  }
  function submitEmail(e) {
    e?.preventDefault();
    if (!isValidEmail(email)) { setEmailError("That email doesn't look right — please check it."); return; }
    saveLeadEmail(email); recordFreeResourceEmail(email, resource.title);
    setAskEmail(false); setEmailError("");
    doAction();
  }
  if (isPage && pageOpen) return <InteractivePageViewer resource={resource} onClose={() => setPageOpen(false)} onBrowseMore={onBrowseMore} />;
  function copyLink() {
    const link = `${window.location.origin}/?r=${resource.id}`;
    navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }
  return (
    <div className="fixed inset-0 flex items-center justify-center p-6" style={{ background: "rgba(38,32,25,.5)", zIndex: 999 }} onClick={onClose}>
      <div className="card modal-in rounded-2xl p-8 max-w-[520px] w-full" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><div className="rounded-full flex items-center justify-center" style={{ width: 44, height: 44, background: "color-mix(in srgb, var(--accent) 14%, white)" }}><FileText size={20} color="var(--accent)" /></div><button onClick={onClose}><X size={18} color="#A79B84" /></button></div>
        <div className="f-display text-[22px] mb-2" style={{ fontWeight: 800 }}>{resource.title}</div>
        <div className="f-label text-[11px] mb-5" style={{ color: "#A79B84" }}>{(resource.type || "RESOURCE").toUpperCase()} · {resource.folder}</div>
        <p className="text-[14px] leading-relaxed mb-7 whitespace-pre-wrap" style={{ color: "#4A4237" }}>{resource.description}</p>
        <div className="flex items-center gap-3 flex-wrap">
          {resource.isPublic && askEmail ? (
            <form onSubmit={submitEmail} noValidate className="w-full">
              <div className="text-[13.5px] mb-3" style={{ color: "#4A4237" }}>Pop your email in and it's yours straight away. We'll only reach out when there's more free stuff.</div>
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="free-resource-email" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Your email</label>
                <input id="free-resource-email" type="email" autoFocus autoComplete="email" inputMode="email" placeholder="you@email.com" value={email} onChange={(e) => { setEmail(e.target.value); setEmailError(""); }} className="input-field rounded-full px-4 py-2.5 flex-1 min-w-0" style={{ fontSize: 16, minWidth: 180 }} />
                <button type="submit" className="btn-primary rounded-full px-6 py-3 text-[14px] inline-flex items-center gap-2 shrink-0" style={{ fontWeight: 700 }}>{isPage ? <Eye size={15} /> : <Download size={15} />} {isPage ? "Open it now" : resource.kind === "file" ? "Download" : "Go to link"}</button>
              </div>
              {emailError && <div className="text-[12.5px] mt-2" style={{ color: "#B04A3A" }}>{emailError}</div>}
            </form>
          ) : resource.isPublic ? (
            <button onClick={start} className="btn-primary rounded-full px-6 py-3 text-[14px] inline-flex items-center gap-2">{isPage ? <Eye size={15} /> : <Download size={15} />} {isPage ? "Open it now" : resource.kind === "file" && resource.file ? `Download ${resource.file.name}` : "Go to link"}</button>
          ) : isPage ? (
            <button onClick={() => setPageOpen(true)} className="btn-primary rounded-full px-6 py-3 text-[14px] inline-flex items-center gap-2"><Eye size={15} /> Open it now</button>
          ) : resource.kind === "file" && resource.file ? (
            <a href={resource.file.dataUrl} download={resource.file.name} className="btn-primary rounded-full px-6 py-3 text-[14px] inline-flex items-center gap-2"><Download size={15} /> Download {resource.file.name}</a>
          ) : (
            <a href={resource.url} target="_blank" rel="noreferrer" className="btn-primary rounded-full px-6 py-3 text-[14px] inline-flex items-center gap-2"><Download size={15} /> Go to link</a>
          )}
          {resource.isPublic && <button onClick={copyLink} className="btn-soft rounded-full px-5 py-3 text-[14px] inline-flex items-center gap-2" style={{ fontWeight: 700 }}>{copied ? "Link copied!" : "Copy shareable link"}</button>}
        </div>
        {onBrowseMore && <button onClick={onBrowseMore} className="text-[13px] mt-6 flex items-center gap-1.5 accent-text" style={{ fontWeight: 700 }}>Check our other free resources <ArrowRight size={13} /></button>}
      </div>
    </div>
  );
}
export function ResourcesPage({ resources, onBack }) {
  const [viewing, setViewing] = useState(null);
  const [activeFolder, setActiveFolder] = useState("all");
  const publicResources = resources.filter((r) => r.isPublic);
  const categories = [...new Set(publicResources.map((r) => r.folder))];
  // "All" lists every resource together in one grid rather than a section
  // per folder -- a folder with only one or two items still claimed a
  // whole row of its own that way, so "All" read as a tall, mostly-empty
  // vertical stack instead of a dense grid. Picking one folder below still
  // narrows it down to just that folder's resources.
  const visibleResources = activeFolder === "all" ? publicResources : publicResources.filter((r) => r.folder === activeFolder);
  const viewingResource = viewing ? resources.find((r) => r.id === viewing) : null;
  return (
    <div className="min-h-screen">
      <BackBar onBack={onBack} />
      <header className="max-w-[800px] mx-auto px-8 text-center pt-8 pb-16"><div className="f-label text-[13px] mb-4 accent-text">HELPFUL RESOURCES</div><h1 className="f-display text-[42px] mb-4" style={{ fontWeight: 800 }}>Free tools & templates.</h1></header>
      {categories.length > 1 && (
        <div className="max-w-[1200px] mx-auto px-8 flex items-center justify-center gap-2 mb-12 flex-wrap">
          <button onClick={() => setActiveFolder("all")} className="f-label text-[12px] px-5 py-2.5 rounded-full" style={{ background: activeFolder === "all" ? "var(--accent)" : "#F0E7D6", color: activeFolder === "all" ? "#FAF6EC" : "#71675A" }}>ALL</button>
          {categories.map((cat) => (
            <button key={cat} onClick={() => setActiveFolder(cat)} className="f-label text-[12px] px-5 py-2.5 rounded-full" style={{ background: activeFolder === cat ? "var(--accent)" : "#F0E7D6", color: activeFolder === cat ? "#FAF6EC" : "#71675A" }}>{cat.toUpperCase()}</button>
          ))}
        </div>
      )}
      <div className="max-w-[1200px] mx-auto px-8 pb-28">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
          {visibleResources.map((r, i) => (
            <Reveal key={r.id} delay={i * 40}>
              <div className="card card-pop rounded-xl p-5 flex flex-col h-full">
                <FileText size={20} color="var(--accent)" className="mb-3" />
                {/* Clamped to a fixed number of lines rather than truncated by
                    character count -- a character limit still let different
                    descriptions wrap to a different number of visual lines
                    (a short word-heavy line looks nothing like a long one at
                    the same character count), so cards ended up different
                    heights depending on what was typed. A clamp alone caps the
                    longest case but still lets a short title/description take
                    less room than a long one, which is the same unevenness
                    again -- an explicit height reserves that space regardless,
                    so every card is identically shaped whether its text fills
                    it or not. */}
                <div className="text-[15px] mb-1.5" style={{ fontWeight: 700, lineHeight: 1.3, height: "2.6em", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.title}</div>
                <div className="text-[13px] mb-4" style={{ color: "#71675A", lineHeight: 1.5, height: "4.5em", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.description}</div>
                <button onClick={() => setViewing(r.id)} className="btn-soft rounded-full px-3 py-2 text-[11px] flex items-center gap-1 self-start" style={{ fontWeight: 700 }}><Eye size={12} /> View details</button>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
      {viewingResource && <ResourceDetail resource={viewingResource} onClose={() => setViewing(null)} />}
    </div>
  );
}

// =========================================================
// APPLICATION FORM
// =========================================================
export function ApplicationForm({ courses, cohorts, presetCourseId, existingUser, onSubmit, onCancel }) {
  const [step, setStep] = useState(existingUser ? 1 : 0);
  const [name, setName] = useState(existingUser?.name || ""); const [email, setEmail] = useState(existingUser?.email || ""); const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false); const [submitError, setSubmitError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [courseId, setCourseId] = useState(presetCourseId || courses.find((c) => c.status === "live")?.id);
  const course = courses.find((c) => c.id === courseId);
  const questions = course?.applicationQuestions || [];
  const [answers, setAnswers] = useState(questions.map(() => ""));
  useEffect(() => { setAnswers(questions.map(() => "")); }, [courseId]);
  // courses starts empty and loads a moment after the page opens -- if
  // someone reaches this form before that fetch finishes, the useState
  // initializer above already ran with an empty list and never gets a
  // second chance to pick a default. This catches that: the moment a live
  // course actually becomes available, auto-select it (but never override
  // a course they already chose for themselves).
  useEffect(() => {
    if (!courseId && !presetCourseId) {
      const firstLive = courses.find((c) => c.status === "live");
      if (firstLive) setCourseId(firstLive.id);
    }
  }, [courses]);
  const userCohort = existingUser ? cohorts.find((co) => co.id === existingUser.cohortId) : null;
  const liveCourses = courses.filter((c) => c.status === "live" && !(existingUser?.enrollments || []).some((e) => e.courseId === c.id) && (!userCohort || userCohort.courseIds.includes(c.id)));
  const steps = existingUser ? ["Choose a course", "A few questions", "Review"] : ["Your details", "Choose a course", "A few questions", "Review"];
  const stepOffset = existingUser ? 1 : 0;
  // Phone keyboards and voice typing often add a space or capital letters to an email;
  // the sign-up service rejects those ("invalid format"), so clean it before checking or sending.
  const cleanEmail = String(email || "").replace(/\s+/g, "").toLowerCase();
  const emailOk = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(cleanEmail);
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-10">
      <div className="reveal in w-full max-w-[560px]">
        <button onClick={onCancel} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "#71675A" }}><ArrowLeft size={14} /> Back</button>
        <div className="flex items-center gap-2 mb-8">{steps.map((s, i) => <div key={i} className="flex-1"><div className="h-1 rounded-full mb-2" style={{ background: (i + stepOffset) <= step ? "var(--accent)" : "#E7DEC9" }} /><div className="f-label text-[10px]" style={{ color: (i + stepOffset) <= step ? "var(--accent)" : "#A79B84" }}>{s.toUpperCase()}</div></div>)}</div>
        <div className="card rounded-2xl p-8" style={{ boxShadow: "0 20px 50px -24px rgba(38,32,25,0.16)" }}>
          {step === 0 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 800 }}>Let's start with you.</h2><Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} /><div><Field label="Email address" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />{email.trim() && !emailOk && <div className="text-[12px] mt-1.5" style={{ color: "#B04A3A" }}>That email doesn't look right — check it for a typo (it needs an @ and a dot, like name@gmail.com).</div>}</div><Field label="Phone / WhatsApp (required, so we can always reach you)" value={phone} onChange={(e) => setPhone(e.target.value)} /><div><Field label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />{password.length > 0 && password.length < 6 && <div className="text-[12px] mt-1.5" style={{ color: "#B04A3A" }}>Needs at least 6 characters ({password.length}/6 so far).</div>}</div><button disabled={!name.trim() || !emailOk || !phone.trim() || password.length < 6} onClick={() => setStep(1)} className="btn-primary rounded-lg py-3 text-[15px] mt-2">Continue</button></div>}
          {step === 1 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 800 }}>Which course?</h2><div className="flex flex-col gap-3">{liveCourses.map((c) => <button key={c.id} onClick={() => setCourseId(c.id)} className="text-left rounded-xl p-4" style={{ border: courseId === c.id ? "2px solid var(--accent)" : "1px solid #E7DEC9", background: courseId === c.id ? "color-mix(in srgb, var(--accent) 10%, white)" : "#fff" }}><div className="text-[16px]" style={{ fontWeight: 700 }}>{c.title}</div><div className="text-[13px] mt-1" style={{ color: "#71675A" }}>{c.tagline}</div></button>)}{liveCourses.length === 0 && courses.length === 0 && <div className="text-[14px]" style={{ color: "#A79B84" }}>Loading courses — one moment…</div>}{liveCourses.length === 0 && courses.length > 0 && <div className="text-[14px]" style={{ color: "#A79B84" }}>You're already enrolled in everything available right now.</div>}</div><div className="flex gap-3 mt-2">{!existingUser && <button onClick={() => setStep(0)} className="text-[13px]" style={{ color: "#A79B84" }}>Back</button>}<button disabled={!courseId || liveCourses.length === 0} onClick={() => setStep(2)} className="btn-primary rounded-lg py-3 text-[15px] flex-1">Continue</button></div></div>}
          {step === 2 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 800 }}>A few questions.</h2>{questions.map((q, i) => <TextArea key={i} label={q} value={answers[i]} onChange={(e) => setAnswers((a) => a.map((x, idx) => idx === i ? e.target.value : x))} />)}{questions.length > 0 && answers.some((a) => !a.trim()) && <div className="text-[12px]" style={{ color: "#B04A3A" }}>Please answer every question before continuing.</div>}<div className="flex gap-3 mt-1"><button onClick={() => setStep(1)} className="text-[13px]" style={{ color: "#A79B84" }}>Back</button><button disabled={answers.some((a) => !a.trim())} onClick={() => setStep(3)} className="btn-primary rounded-lg py-3 text-[15px] flex-1">Review application</button></div></div>}
          {step === 3 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 800 }}>Ready to submit?</h2><div className="rounded-xl p-4 text-[13px] flex flex-col gap-1.5" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9" }}><div><strong>{name}</strong> · {cleanEmail}</div><div style={{ color: "#71675A" }}>Applying to: {course?.title}</div></div><div><div className="f-label text-[11px] mb-1.5" style={{ color: "#71675A" }}>HAVE A COUPON CODE? (OPTIONAL)</div><input className="input-field rounded-lg px-3.5 py-2.5 w-full" style={{ textTransform: "uppercase", letterSpacing: ".05em", fontSize: 16 }} placeholder="Enter it here if you have one" value={couponCode} onChange={(e) => setCouponCode(e.target.value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24))} /><div className="text-[12px] mt-1.5" style={{ color: "#A79B84" }}>If you're accepted, your discount is applied on the payment page.</div></div><div className="text-[13px]" style={{ color: "#71675A" }}>Your application is reviewed by the Room. Keep an eye on your email for your code — including your spam/junk folder, just in case.</div>{submitError && <div className="text-[13px]" style={{ color: "#B04A3A" }}>{submitError}</div>}<div className="flex gap-3 mt-1"><button onClick={() => setStep(2)} className="text-[13px]" style={{ color: "#A79B84" }}>Back</button><button disabled={submitting} onClick={async () => { setSubmitting(true); setSubmitError(""); const err = await onSubmit({ name, email: cleanEmail, phone, courseId, answers: couponCode.trim() ? [...answers, "COUPON:" + couponCode.trim().toUpperCase()] : answers, password }); setSubmitting(false); if (err) setSubmitError(err); }} className="btn-primary rounded-lg py-3 text-[15px] flex-1">{submitting ? "Submitting…" : "Submit application"}</button></div></div>}
        </div>
      </div>
    </div>
  );
}

export function SignInScreen({ students, applicants, onBack, onEnterStudent, onEnterApplicant, onEnterAdmin, onSignIn, onForgotPassword }) {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [submitting, setSubmitting] = useState(false); const [error, setError] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  async function submit() {
    if (!email.trim() || !pw) return;
    setSubmitting(true); setError("");
    const result = await onSignIn(email.trim(), pw);
    setSubmitting(false);
    if (result === "not-found") setError("We don't recognize that email or Student ID.");
    else if (result === "wrong-password") setError("That password doesn't match.");
    else if (result === "network") setError("Couldn't reach the server — check your connection and try again.");
    else if (result) setError(`Something went wrong: ${result}`);
  }
  async function forgotPassword() {
    if (!email.trim() || !email.includes("@")) { setError("Enter your email above first, then tap \"Forgot password?\" again."); return; }
    setError(""); setForgotSent(false);
    const err = await onForgotPassword(email.trim());
    // The real reason was being thrown away in favor of one generic
    // message -- which made "it just doesn't work" impossible to diagnose.
    // Supabase's own built-in mailer (the default, before a real SMTP
    // provider is connected) caps out at only a handful of emails per
    // hour, so a rate-limit message here is the single most likely cause
    // in practice, not a bug in this flow.
    if (err) setError(/rate limit|too many/i.test(err) ? "Too many reset emails have been sent recently — please wait about an hour and try again." : err === "network" ? "Couldn't reach the server — check your connection and try again." : `Couldn't send the reset email: ${err}`);
    else setForgotSent(true);
  }
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="reveal in w-full max-w-[420px]">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-8" style={{ color: "#71675A" }}><ArrowLeft size={14} /> Back</button>
        <div className="flex flex-col items-center text-center mb-8"><LogoMark height={80} /><div className="f-label text-[13px] mt-5 mb-1 accent-text">WELCOME BACK</div><h2 className="f-display text-[26px]" style={{ fontWeight: 800 }}>Sign in</h2></div>
        <div className="card rounded-2xl p-7 flex flex-col gap-4" style={{ boxShadow: "0 20px 50px -24px rgba(38,32,25,0.16)" }}>
          <Field label="Email address or Student ID" value={email} onChange={(e) => setEmail(e.target.value)} /><Field label="Password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
          {error && <div className="text-[13px]" style={{ color: "#B04A3A" }}>{error}</div>}
          {forgotSent && <div className="text-[13px] accent-text">Check your email for a reset link.</div>}
          <button disabled={submitting} onClick={submit} className="btn-primary rounded-lg py-3 text-[15px] mt-1">{submitting ? "Signing in…" : "Sign in"}</button>
          <button onClick={forgotPassword} className="text-[12px] mx-auto" style={{ color: "#A79B84" }}>Forgot password?</button>
          {import.meta.env.DEV && (
            <>
              <div className="f-label text-[11px] mt-2" style={{ color: "#A79B84" }}>QUICK DEMO ACCESS (dev only)</div>
              <div className="flex flex-col gap-2">
                <button onClick={onEnterAdmin} className="text-left rounded-lg px-4 py-2.5 text-[14px]" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9", fontWeight: 600 }}>Fidelia <span className="f-code text-[10px]" style={{ color: "#A79B84" }}>· admin</span></button>
                {students.map((s) => <button key={s.id} onClick={() => onEnterStudent(s)} className="text-left rounded-lg px-4 py-2.5 text-[14px]" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9", fontWeight: 600 }}>{s.name}</button>)}
                {applicants.filter((a) => a.status === "pending").map((a) => <button key={a.id} onClick={() => onEnterApplicant(a)} className="text-left rounded-lg px-4 py-2.5 text-[14px]" style={{ background: "#FAF6EC", border: "1px solid #E7DEC9", fontWeight: 600 }}>{a.name} <span className="f-code text-[10px]" style={{ color: "#A79B84" }}>· pending</span></button>)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
// The fee, set in the site's own body font (the old monospace one drew the
// naira sign in a mismatched fallback face) with even-width digits.
export function PriceBadge({ price, large }) {
  return <span className="inline-flex items-baseline gap-2 rounded-full" style={{ background: "color-mix(in srgb, var(--accent) 10%, white)", color: "var(--accent)", padding: large ? "7px 16px" : "4px 12px", fontFamily: "'Work Sans', sans-serif" }}><span style={{ fontWeight: 700, fontSize: large ? 20 : 15, fontVariantNumeric: "tabular-nums", letterSpacing: 0 }}>{price}</span><span style={{ fontWeight: 600, fontSize: large ? 11.5 : 10.5, letterSpacing: ".07em" }}>TRAINING FEE</span></span>;
}
export function InReviewScreen({ applicant, onExit, exitLabel = "SIGN OUT", onApplyAgain }) {
  const first = applicant.name.split(" ")[0];
  const copy = applicant.status === "declined"
    ? { tag: "APPLICATION UPDATE", title: `Thanks for applying, ${first}.`, body: "This application wasn't accepted this time. You're welcome to apply again whenever you're ready." }
    : applicant.status === "reviewed"
    ? { tag: "APPLICATION REVIEWED", title: `Good news, ${first}.`, body: "Your application has been reviewed. Check your email for the next steps and your code — including your spam/junk folder, just in case." }
    : { tag: "APPLICATION IN REVIEW", title: `Thanks, ${first}.`, body: "Your application is being reviewed by the Room. Keep an eye on your email for your code — including your spam/junk folder, just in case." };
  return <div className="min-h-screen flex items-center justify-center px-6 text-center"><div className="reveal in max-w-[420px]"><LogoMark height={64} /><div className="f-label text-[13px] mt-6 mb-3 accent-text">{copy.tag}</div><h1 className="f-display text-[30px] mb-4" style={{ fontWeight: 800 }}>{copy.title}</h1><p className="text-[15px] leading-relaxed mb-8" style={{ color: "#71675A" }}>{copy.body}</p>{onApplyAgain && <button onClick={onApplyAgain} className="btn-primary rounded-full px-7 py-3 text-[14px] mb-5" style={{ fontWeight: 700 }}>{applicant.status === "declined" ? "Apply again" : "Apply for another course"}</button>}<div><button onClick={onExit} className="f-label text-[12px]" style={{ color: "#A79B84" }}>{exitLabel}</button></div></div></div>;
}
export function CodeRedeemScreen({ student, enrollment, onRedeem, onExit }) {
  const [code, setCode] = useState(""); const [error, setError] = useState("");
  return (
    <div className="min-h-screen flex items-center justify-center px-6 text-center">
      <div className="reveal in max-w-[400px] w-full">
        <LogoMark height={64} /><div className="f-label text-[13px] mt-6 mb-3 accent-text">YOU'RE ACCEPTED</div><h1 className="f-display text-[30px] mb-4" style={{ fontWeight: 800 }}>Enter your access code.</h1>
        <div className="card rounded-2xl p-6 text-left"><div className="f-code text-[11px] mb-4" style={{ color: "#A79B84" }}>STUDENT ID: {student.studentId}</div><Field label="Access code" placeholder="FJ-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} />{error && <div className="text-[12px] mt-2" style={{ color: "#B04A3A" }}>{error}</div>}<button onClick={() => code.trim().toLowerCase() === enrollment.code.toLowerCase() ? onRedeem() : setError("That code doesn't match.")} className="btn-primary rounded-lg py-3 text-[15px] w-full mt-4">Unlock my course</button></div>
        <button onClick={onExit} className="f-label text-[12px] mt-4 block mx-auto" style={{ color: "#A79B84" }}>SIGN OUT</button>
      </div>
    </div>
  );
}
const STUDENT_TOUR_STEPS = [
  { target: null, t: "Welcome to the Room.", d: "Quick tour of where everything actually lives — 30 seconds." },
  { target: "nav-courses", t: "My Courses", d: "Every course you're enrolled in. Click one to resume right where you left off." },
  { target: "nav-explore", t: "Explore More Courses", d: "Apply for another course here, up to two per cohort." },
  { target: "nav-profile", t: "Profile", d: "Your photo, bio, and details — edit them any time." },
  { target: "notif-bell", t: "Notifications", d: "Grading updates, replies, and anything else that needs your attention shows up here." },
];
// Shown to a team member the first time they sign in -- their sidebar only
// ever shows whatever tabs they've actually been given, so this points at
// the stable things that are always there instead of any specific tab.
export const TEAM_TOUR_STEPS = [
  { target: null, t: "Welcome to the Room.", d: "You're in — here's where everything is, 30 seconds." },
  { target: "nav-sidebar", t: "Your dashboard", d: "This only shows the tabs you've actually been given access to. If something's missing, ask whoever added you." },
  { target: "notif-bell", t: "Notifications", d: "New applicants, submissions, and anything else that needs attention shows up here." },
  { target: "nav-account", t: "My Account", d: "Your photo, bio, and password live here — update them any time." },
];
// A real spotlight tour: dims the page and cuts a highlighted hole around the actual sidebar element for each step,
// with a tooltip anchored next to it — rather than a generic centered "Next, Next, Next" modal.
export function WelcomeTour({ onDone, steps = STUDENT_TOUR_STEPS }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const s = steps[step];

  useEffect(() => {
    function measure() {
      if (!s.target) { setRect(null); return; }
      const el = document.querySelector(`[data-tour="${s.target}"]`);
      if (el) setRect(el.getBoundingClientRect());
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [step]);

  const pad = 8;
  const spotStyle = rect ? { position: "fixed", top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, borderRadius: 14, boxShadow: "0 0 0 9999px rgba(38,32,25,.65)", zIndex: 100, pointerEvents: "none", transition: "all .25s cubic-bezier(.22,1,.36,1)" } : { position: "fixed", inset: 0, background: "rgba(38,32,25,.65)", zIndex: 100 };

  const cardTop = rect ? Math.min(rect.bottom + 16, window.innerHeight - 220) : null;
  const cardLeft = rect ? Math.min(rect.left, window.innerWidth - 360) : null;
  const cardStyle = rect
    ? { position: "fixed", top: cardTop, left: cardLeft, zIndex: 101, maxWidth: 340 }
    : { position: "fixed", inset: 0, zIndex: 101, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 24px" };

  return (
    <>
      <div style={spotStyle} />
      <div style={cardStyle}>
        <div className="card modal-in rounded-2xl p-7" style={{ maxWidth: 340 }}>
          <div className="f-label text-[11px] mb-3 accent-text">STEP {step + 1} OF {steps.length}</div>
          <div className="f-display text-[21px] mb-2" style={{ fontWeight: 800 }}>{s.t}</div>
          <div className="text-[14px] mb-6" style={{ color: "#71675A" }}>{s.d}</div>
          <div className="flex items-center justify-between">
            <button onClick={onDone} className="text-[13px]" style={{ color: "#A79B84" }}>Skip tour</button>
            <button onClick={() => step < steps.length - 1 ? setStep(step + 1) : onDone()} className="btn-primary rounded-full px-6 py-2.5 text-[14px]" style={{ fontWeight: 700 }}>{step < steps.length - 1 ? "Next" : "Let's go"}</button>
          </div>
        </div>
      </div>
    </>
  );
}

// =========================================================
// LESSON VIEW
// =========================================================

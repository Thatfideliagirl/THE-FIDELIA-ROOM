import { copyText } from "./lib/copy.js";
import { SearchBox, finds } from "./search.jsx";
import { getMode, setMode } from "./lib/mode.js";
import { sent, tidyCase } from "./lib/words.js";
import { Safe } from "./safe.jsx";
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Lock, CheckCircle2, Circle, ArrowRight, ArrowLeft, BookOpen, Users,
  MessageCircle, ListChecks, Settings, LogOut, Library, ChevronRight,
  ChevronDown, Sparkles, Plus, Check, Send, X, Heart, MessageSquare,
  FileText, Download, GraduationCap, Mail, Phone, Award,
  UserCircle, FolderPlus, Folder, UploadCloud, ClipboardCheck, HelpCircle as HelpIcon,
  Clock, Trash2, Eye, EyeOff, AlignLeft, AlignCenter, AlignRight, AlignJustify, Star, Pencil, PlayCircle, Bell, Megaphone, Layers, AtSign, Menu, Moon, Sun,
} from "lucide-react";
import { LOGO_SRC, HERO_SRC } from "./assets/brandImages.js";
import { ReviewCard } from "./reviews.jsx";
import { moduleStatus, formatRelativeTime, formatWhen, formatDayLabel } from "./lib/data.js";
import { changePassword } from "./lib/auth.js";
import { uploadFile } from "./lib/storage.js";
import { compressImage } from "./lib/imageCompress.js";
import { getSavedLeadEmail, saveLeadEmail, isValidEmail, recordFreeResourceEmail } from "./lib/leads.js";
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
  if (status === "complete") return <div className="rounded-full flex items-center justify-center shrink-0" style={{ ...base, background: "var(--fill)" }}><CheckCircle2 size={size * .6} color="#FAF6EC" strokeWidth={2.4} /></div>;
  if (status === "current") return <div className="rounded-full flex items-center justify-center shrink-0 pulse-ring" style={{ ...base, background: "var(--panel)", border: "2.5px solid var(--accent)" }}><Circle size={size * .32} fill="var(--accent)" color="var(--accent)" /></div>;
  return <div className="rounded-full flex items-center justify-center shrink-0" style={{ ...base, background: "var(--tint)", border: "1.5px dashed var(--line2)" }}><Lock size={size * .42} color="var(--mut2)" /></div>;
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
              <div className="f-code text-[11px] mb-0.5" style={{ color: status === "locked" ? "var(--mut2)" : "var(--accent)" }}>{m.testType === "milestone" ? "Milestone" : "Module"} {String(i + 1).padStart(2, "0")}</div>
              <div className={compact ? "text-[14px]" : "text-[17px]"} style={{ color: status === "locked" ? "var(--mut2)" : "var(--ink)", fontWeight: status === "current" ? 700 : 600, maxWidth: 340 }}>{m.title}</div>
              {status === "current" && !compact && <div className="f-code text-[10px] mt-1.5 flex items-center gap-1" style={{ color: "#B8912E" }}><ArrowRight size={11} /> YOU ARE HERE</div>}
              {onOpen && !compact && status === "complete" && enrollment.redo?.[m.id] && <div className="f-code text-[10px] mt-1.5 px-2 py-0.5 rounded-full inline-block" style={{ background: "var(--warn-bg)", color: "var(--warn)", fontWeight: 600 }}>Updated quick check — please redo</div>}
              {clickable && !compact && <div className="text-[12px] mt-1 flex items-center gap-1" style={{ color: "var(--accent)", fontWeight: 600 }}><PlayCircle size={13} /> {status === "complete" ? "Review lesson" : "Open lesson"}</div>}
            </Wrap>
          </div>
        );
      })}
    </div>
  );
}
export function LogoMark({ height = 72 }) { return <img src={LOGO_SRC} alt="FJ Room" className="fj-logo" style={{ height, width: "auto", display: "block" }} />; }
// Shows the full image, uncropped, with a soft blurred fill behind it so there's no dead space — a nicer, more balanced frame than a tall letterboxed strip.
export function CourseImage({ src, ratio = "16/9", radius = 20, icon: Icon = GraduationCap, iconSize = 34 }) {
  return (
    <div className="w-full flex items-center justify-center" style={{ aspectRatio: ratio, borderRadius: radius, overflow: "hidden", background: "var(--tint)" }}>
      {src ? <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 28%", display: "block" }} /> : <Icon size={iconSize} color="var(--accent)" strokeWidth={1.4} />}
    </div>
  );
}
// Every password box has a Show / Hide button, so people can check what they typed.
function PasswordField({ label, ...props }) {
  const id = React.useId(); const [seen, setSeen] = useState(false);
  return (
    <div>{label && <label htmlFor={id} className="f-label block text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</label>}
      <div className="relative"><input id={id} className="input-field rounded-lg px-3.5 py-2.5" autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} type={seen ? "text" : "password"} style={{ paddingRight: 92 }} />
        <button type="button" aria-pressed={seen} aria-controls={id} onMouseDown={(e) => e.preventDefault()} onClick={() => setSeen((v) => !v)} className="absolute inline-flex items-center gap-1.5 text-[14px] rounded-lg px-3" style={{ right: 1, top: 1, bottom: 1, minHeight: 44, color: "var(--accent)", fontWeight: 500 }}>{seen ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}{seen ? "Hide" : "Show"}</button></div></div>);
}
export function Field({ label, ...props }) { if (props.type === "password") return <PasswordField label={label} {...props} />; return <label className="block">{label && <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</div>}<input className="input-field rounded-lg px-3.5 py-2.5" {...props} /></label>; }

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
const ALIGN_STYLE = /^text-align:\s*(center|right|justify)$/;
const SAFE_STYLE_PATTERNS = [
  /^color:\s*(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/,
  /^font-size:\s*\d{1,3}px$/,
  /^font-family:\s*[A-Za-z0-9 ,'"\-]{3,90}$/,
  /^width:\s*(100|[1-9]?[0-9])%$/,
  ALIGN_STYLE,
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
        // A paragraph or heading keeps only its alignment.
        const align = /^(P|H1|H2|H3)$/.test(child.tagName) ? (child.getAttribute("style") || "").split(";").map((d) => d.trim()).find((d) => ALIGN_STYLE.test(d)) : null;
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        if (align) child.setAttribute("style", align);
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
// Left, middle, right, or straight on both sides, for paragraphs and headings. Left is the normal one, so nothing is stored for it.
const TextAlign = TiptapExtension.create({
  name: "textAlign",
  addGlobalAttributes() {
    return [{ types: ["paragraph", "heading"], attributes: { textAlign: {
      default: null,
      parseHTML: (el) => /^(center|right|justify)$/.test(el.style.textAlign) ? el.style.textAlign : null,
      renderHTML: (attrs) => attrs.textAlign ? { style: `text-align: ${attrs.textAlign}` } : {},
    } } }];
  },
  addCommands() { return { setTextAlign: (to) => ({ commands }) => ["paragraph", "heading"].map((t) => commands.updateAttributes(t, { textAlign: to })).some(Boolean) }; },
  addKeyboardShortcuts() { const go = (to) => () => this.editor.commands.setTextAlign(to); return { "Mod-Shift-l": go(null), "Mod-Shift-e": go("center"), "Mod-Shift-r": go("right"), "Mod-Shift-j": go("justify") }; },
});
const ALIGNS = [[null, "Align left", AlignLeft], ["center", "Align to the middle", AlignCenter], ["right", "Align right", AlignRight], ["justify", "Straight on both sides", AlignJustify]];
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
      align: { default: null, renderHTML: () => ({}) },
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
        align: /^(center|right)$/.test(el.style.textAlign) ? el.style.textAlign : null,
      }),
    }];
  },
  renderHTML({ node }) {
    const { src, alt, caption, width, align } = node.attrs; const look = [width && `width: ${width}`, align && `text-align: ${align}`].filter(Boolean).join("; ");
    return ["figure", { class: "rt-figure", ...(look ? { style: look } : {}) }, ["img", { src, alt: alt || "" }], ...(caption ? [["figcaption", {}, caption]] : [])];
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
    <NodeViewWrapper ref={wrapRef} className="rt-figure" contentEditable={false} style={{ margin: `16px ${node.attrs.align === "right" ? "0" : node.attrs.align === "center" ? "auto" : "0"} 16px ${node.attrs.align ? "auto" : "0"}`, width: node.attrs.width || "100%" }}>
      <div style={{ position: "relative" }}>
        <img
          src={node.attrs.src} alt={node.attrs.alt || ""}
          onClick={() => setActive((a) => !a)}
          style={{ width: "100%", maxHeight: 420, objectFit: "contain", objectPosition: node.attrs.align || "left", borderRadius: 10, display: "block", outline: active ? "2px solid var(--accent)" : "none", cursor: "pointer" }}
        />
        {active && (
          <>
            <button type="button" onClick={() => deleteNode()} title="Remove image" style={{ ...iconBtn, position: "absolute", top: 8, right: 8 }}>×</button>
            <div style={{ position: "absolute", bottom: 8, left: 8, display: "flex", gap: 4 }}>
              {[[null, "Picture on the left", AlignLeft], ["center", "Picture in the middle", AlignCenter], ["right", "Picture on the right", AlignRight]].map(([to, name, Icon]) => <button key={name} type="button" title={name} aria-label={name} aria-pressed={(node.attrs.align || null) === to} onClick={() => updateAttributes({ align: to })} style={{ ...iconBtn, background: (node.attrs.align || null) === to ? "#54408F" : iconBtn.background }}><Icon size={14} /></button>)}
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
        style={{ width: "100%", marginTop: 6, fontSize: 13, color: "var(--mut)", fontStyle: "italic", border: "none", outline: "none", background: "transparent", padding: 0 }}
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
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }), TextStyle, Color, FontSize, FontFamily, TextAlign, ImageFigure,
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
  const btnStyle = (active) => ({ background: active ? "var(--fill)" : "var(--card)", color: active ? "#FAF6EC" : "var(--ink)", border: "1px solid var(--line)" });
  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <div className="flex items-center gap-1.5 mb-2 p-1.5 rounded-lg flex-wrap" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btn} style={{ ...btnStyle(editor.isActive("bold")), fontWeight: 600 }}>B</button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn} style={{ ...btnStyle(editor.isActive("italic")), fontStyle: "italic" }}>I</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={btn} style={btnStyle(editor.isActive("heading", { level: 1 }))}>H1</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn} style={btnStyle(editor.isActive("heading", { level: 2 }))}>H2</button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btn} style={btnStyle(editor.isActive("heading", { level: 3 }))}>H3</button>
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn} style={btnStyle(editor.isActive("bulletList"))}>• List</button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn} style={btnStyle(editor.isActive("orderedList"))}>1. List</button>
        <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn} style={btnStyle(editor.isActive("blockquote"))}>" Quote</button>
        <button type="button" onClick={() => editor.chain().focus().setParagraph().run()} className={btn} style={btnStyle(editor.isActive("paragraph") && !editor.isActive("bulletList") && !editor.isActive("orderedList"))}>Normal</button>
        <div className="flex items-center gap-0.5" role="group" aria-label="Alignment">{ALIGNS.map(([to, name, Icon]) => { const on = to ? editor.isActive({ textAlign: to }) : !["center", "right", "justify"].some((x) => editor.isActive({ textAlign: x })); return <button key={name} type="button" title={name} aria-label={name} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().setTextAlign(to).run()} className={`${btn} inline-flex items-center`} style={{ ...btnStyle(on), minHeight: 31 }}><Icon size={16} aria-hidden="true" /></button>; })}</div>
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
        {imageError && <span className="text-[12px]" style={{ color: "var(--bad)" }}>{imageError}</span>}
      </div>
      {linkMenu && (
        <div className="flex items-center gap-2 mb-2 p-2 rounded-lg" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
          {editor.state.selection.empty && !editor.isActive("link") ? (
            <span className="text-[12px]" style={{ color: "var(--mut2)" }}>Highlight some text first, then add a link.</span>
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
        <div style={{ position: "absolute", top: slashMenu.top, left: slashMenu.left, zIndex: 50, background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10, boxShadow: "0 14px 30px -10px rgba(0,0,0,.25)", minWidth: 160, overflow: "hidden" }}>
          {slashOptions.map((opt) => (
            <button key={opt.label} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => opt.onClick ? opt.onClick() : applySlash(opt.chain)} className="block w-full text-left px-3.5 py-2 text-[13px]" style={{ borderBottom: "1px solid var(--tint)" }}>{opt.label}</button>
          ))}
        </div>
      )}
      <div className="text-[11px] mt-1.5" style={{ color: "var(--mut2)" }}>Type / for more formatting options.</div>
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
      <div className="f-label text-[12px] mb-4" style={{ color: "var(--mut)" }}>Change password</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Current password" type="password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
        <Field label="New password" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="At least 6 characters" />
      </div>
      {error && <div className="text-[13px] mt-3" style={{ color: "var(--bad)" }}>{error}</div>}
      <div className="flex items-center gap-3 mt-4">
        <button disabled={saving || !oldPw || newPw.length < 6} onClick={submit} className="btn-primary rounded-lg px-6 py-2.5 text-[14px]">{saving ? "Updating…" : "Update password"}</button>
        {done && <span className="text-[13px] accent-text" style={{ fontWeight: 600 }}>Password updated.</span>}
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
      {label && <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</div>}
      <div className="flex items-center gap-3 flex-wrap">
        {value && <div className="flex items-center gap-2 text-[13px] rounded-lg px-3 py-2" style={{ background: "var(--tint)" }}><FileText size={14} color="var(--mut)" /> {value.name}<button onClick={() => onChange(null)}><X size={13} color="var(--mut2)" /></button></div>}
        <label className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600, cursor: uploading ? "default" : "pointer", opacity: uploading ? 0.7 : 1 }}>{uploading ? "Uploading…" : value ? "Replace file" : "Upload file"}<input type="file" accept={accept} onChange={pick} style={{ display: "none" }} disabled={uploading} /></label>
      </div>
      {error && <div className="text-[12px] mt-1.5" style={{ color: "var(--bad)" }}>{error}</div>}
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
          <div key={row.id || file.name} className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--line)" }}>
            {kind === "video" && <video controls src={file.dataUrl} className="w-full" style={{ maxHeight: 320, display: "block", background: "#000" }} />}
            {kind === "image" && <img src={file.dataUrl} alt={file.name} style={{ maxWidth: "100%", maxHeight: 320, display: "block" }} />}
            <a href={file.dataUrl} download={file.name} target={kind === "file" ? undefined : "_blank"} rel="noreferrer" className="flex items-center gap-2 px-3 py-2.5 text-[13px]" style={{ color: "var(--accent)", fontWeight: 600 }}><Download size={14} /> {row.label || file.name}</a>
          </div>
        );
      })}
    </div>
  );
}
export function TextArea({ label, ...props }) { return <label className="block">{label && <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</div>}<textarea className="input-field rounded-lg px-3.5 py-2.5 resize-y leading-relaxed" rows={3} {...props} /></label>; }
export function SelectF({ label, options, ...props }) { return <label className="block">{label && <div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</div>}<select className="input-field rounded-lg px-3.5 py-2.5" {...props}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>; }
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
  return <div><div className="f-label text-[12px] mb-1.5" style={{ color: "var(--mut)" }}>{label}</div><div className="flex items-center gap-3"><div className="rounded-lg overflow-hidden flex items-center justify-center shrink-0" style={{ width: 68, height: 68, background: "var(--tint)" }}>{value ? <img src={value} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <FolderPlus size={20} color="var(--mut2)" />}</div><label className="btn-soft rounded-full px-4 py-2 text-[13px]" style={{ fontWeight: 600, cursor: uploading ? "default" : "pointer", opacity: uploading ? 0.7 : 1 }}>{uploading ? "Uploading…" : "Upload image"}<input type="file" accept="image/*" onChange={pick} style={{ display: "none" }} disabled={uploading} /></label>{error && <span className="text-[12px]" style={{ color: "var(--bad)" }}>{error}</span>}</div></div>;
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
export function DashboardShell({ page, sidebar, children, maxWidth = 1040 }) {
  const [mobileOpen, setMobileOpen] = useState(false); const [mode, setModeState] = useState(getMode);
  return (
    <div className="app-ui min-h-screen md:flex">
      <div className="flex md:hidden items-center gap-3 px-4 py-3 app-side sticky top-0 z-30">
        <button onClick={() => setMobileOpen(true)} className="p-2 -ml-2" aria-label="Open menu"><Menu size={22} color="var(--ink2)" /></button>
        <LogoMark height={30} />
      </div>
      {mobileOpen && <div className="md:hidden fixed inset-0 z-40" style={{ background: "rgba(38,32,25,.35)" }} onClick={() => setMobileOpen(false)} />}
      <div
        className={`app-side w-[250px] shrink-0 md:sticky md:top-0 md:h-screen px-5 py-6 flex flex-col overflow-y-auto fixed inset-y-0 left-0 z-50 transition-transform duration-200 ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
        onClick={(e) => { if (e.target.closest("button")) setMobileOpen(false); }}
      >
        {sidebar}
        <button onClick={(e) => { e.stopPropagation(); const next = mode === "dark" ? "light" : "dark"; setMode(next); setModeState(next); }} className="flex items-center gap-2 px-4 py-2.5 text-[14px] rounded-lg" style={{ color: "var(--mut2)", fontWeight: 600 }}>{mode === "dark" ? <Sun size={16} /> : <Moon size={16} />} {mode === "dark" ? "Light mode" : "Dark mode"}</button>
      </div>
      <main className="flex-1 min-w-0 px-4 md:px-10 lg:px-16 py-6 md:py-12 w-full" style={{ maxWidth }}>
        <Safe page={page}>{children}</Safe>
      </main>
    </div>
  );
}
export function SectionHeader({ eyebrow, title, action }) { return <div className="flex items-center justify-between mb-8 flex-wrap gap-4"><div><h1 className="f-display text-[32px]" style={{ fontWeight: 600 }}>{title}</h1></div>{action}</div>; }
export function SidebarLink({ icon: Icon, label, active, onClick }) { return <button onClick={onClick} className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-[15px] w-full text-left transition-colors ${active ? "side-active" : ""}`} style={{ color: active ? undefined : "var(--ink2)", fontWeight: active ? 700 : 500 }}><Icon size={18} strokeWidth={1.8} /> {label}</button>; }
export function ProgressBar({ pct }) { return <div className="progress-track" style={{ height: 8, width: "100%" }}><div className="progress-fill" style={{ width: `${pct}%` }} /></div>; }

// ---------------- Notification bell (shared shape) ----------------
// The chat screen for both the admin and students. On a laptop it's the
// usual split: names on the left, the open conversation on the right. On a
// phone it behaves like a messaging app instead: the list of people fills the
// screen, tapping one opens that conversation full-width with a Back arrow.
// `mobileOpen` is what a phone is showing (a conversation vs. the list);
// `activeId` is which conversation the laptop view has selected.
export function ChatLayout({ people, activeId, mobileOpen, onSelect, onBack, messages, msg, setMsg, onSend, placeholder = "Write a message…", noMessagesText = "No messages yet — say hello.", pickText = "Select a conversation to open it." }) {
  const active = people.find((p) => p.id === activeId); const [find, setFind] = useState("");
  const listed = people.filter((p) => finds(find, [p.name, p.email]));
  const scroller = useRef(null);
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }, [activeId, messages.length, mobileOpen]);
  return (
    <div className="card rounded-2xl flex overflow-hidden" style={{ height: "min(560px, 74vh)", minHeight: 380 }}>
      <div className={`${mobileOpen ? "hidden sm:block" : "block"} w-full sm:w-[250px] sm:shrink-0 overflow-y-auto`} style={{ borderRight: "1px solid var(--line)" }}>
        {people.length > 6 && <div className="p-3 sticky top-0 z-10" style={{ background: "var(--card)", borderBottom: "1px solid var(--tint)" }}><SearchBox value={find} onChange={setFind} placeholder={people.some((p) => p.email) ? "Name or email" : "Search a name"} /></div>}
        {listed.length === 0 && <div className="px-5 py-4 text-[14px]" style={{ color: "var(--mut)" }}>Nobody found.</div>}
        {listed.map((pp) => (
          <button key={pp.id} onClick={() => onSelect(pp.id)} className="w-full text-left px-5 py-4 sm:py-3.5 text-[15px] sm:text-[14px] flex items-center justify-between gap-2" style={{ background: activeId === pp.id ? "color-mix(in srgb, var(--accent) 14%, var(--card))" : "transparent", fontWeight: pp.strong || activeId === pp.id ? 700 : 500, borderBottom: "1px solid var(--tint)" }}>
            <span className="min-w-0 truncate">{pp.name}</span>
            {pp.unread > 0 && <span className="f-code text-[10px] rounded-full px-2 py-0.5 shrink-0" style={{ background: "var(--fill)", color: "#FAF6EC" }}>{pp.unread}</span>}
            <ChevronRight size={15} color="var(--line2)" className="sm:hidden shrink-0" />
          </button>
        ))}
      </div>
      <div className={`${mobileOpen ? "flex" : "hidden sm:flex"} flex-1 flex-col min-w-0`}>
        {!active ? <div className="flex-1 flex items-center justify-center text-[14px] px-6 text-center" style={{ color: "var(--mut2)" }}>{pickText}</div> : (
          <>
            <div className="sm:hidden flex items-center gap-2 px-3 py-3" style={{ borderBottom: "1px solid var(--line)" }}>
              <button onClick={onBack} aria-label="Back to all chats" className="rounded-full flex items-center justify-center shrink-0" style={{ width: 40, height: 40, background: "var(--tint)" }}><ArrowLeft size={18} color="var(--ink2)" /></button>
              <span className="text-[16px] truncate" style={{ fontWeight: 600 }}>{active.name}</span>
            </div>
            <div ref={scroller} className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-3">
              {messages.length === 0 && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>{noMessagesText}</div>}
              {messages.map((m, i) => {
                const dayChanged = m.at && (i === 0 || !messages[i - 1].at || new Date(messages[i - 1].at).toDateString() !== new Date(m.at).toDateString());
                return (
                  <React.Fragment key={i}>
                    {dayChanged && <div className="self-center f-code text-[10px] px-3 py-1 rounded-full my-1" style={{ background: "var(--tint)", color: "var(--mut)" }}>{formatDayLabel(m.at)}</div>}
                    <div className="max-w-[82%] sm:max-w-[75%] px-4 py-2.5 rounded-xl text-[15px] sm:text-[14px]" style={{ alignSelf: m.mine ? "flex-end" : "flex-start", background: m.mine ? "var(--fill)" : "var(--tint)", color: m.mine ? "#FAF6EC" : "var(--ink)", overflowWrap: "anywhere" }}>
                      {m.text}
                      {m.at && <div className="f-code text-[9.5px] mt-1 text-right" style={{ opacity: 0.65 }}>{new Date(m.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</div>}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
            <div className="flex items-center gap-2 p-3 sm:p-4" style={{ borderTop: "1px solid var(--line)" }}>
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
      <button ref={btnRef} onClick={toggle} className="rounded-full flex items-center justify-center relative" style={{ width: 42, height: 42, background: "var(--tint)" }}>
        <Bell size={18} color="var(--ink2)" className={unseen.length ? "bell-ring" : ""} />
        {unseen.length > 0 && <span className="f-code rounded-full absolute flex items-center justify-center" style={{ width: 17, height: 17, background: "var(--bad-fill)", color: "#fff", fontSize: 9, top: 3, right: 3 }}>{unseen.length}</span>}
      </button>
      {open && createPortal(
        <div ref={panelRef} className="card modal-in rounded-xl p-4 fixed z-[999]" style={{ width: PANEL_WIDTH, top: pos.top, left: pos.left, maxHeight: "70vh", overflowY: "auto" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="f-label text-[11px]" style={{ color: "var(--mut)" }}>Notifications</div>
            {visible.length > 0 && <button onClick={clearAll} className="text-[11px]" style={{ color: "var(--mut2)" }}>Clear all</button>}
          </div>
          {visible.length === 0 ? <div className="text-[13px]" style={{ color: "var(--mut2)" }}>Nothing new.</div> : visible.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map((n, i) => (
            <div key={n.id} className="py-2.5 flex items-start justify-between gap-2" style={{ borderTop: i > 0 ? "1px solid var(--tint)" : "none" }}>
              <div className="min-w-0">
                <div className="text-[13px]">{n.t}</div>
                {n.at && <div className="f-code text-[10.5px] mt-1" style={{ color: "var(--mut2)" }}>{formatWhen(n.at)}</div>}
              </div>
              <button onClick={() => clearOne(n.id)} title="Clear" className="shrink-0 mt-0.5" style={{ color: "var(--line2)" }}><X size={13} /></button>
            </div>
          ))}
        </div>,
        btnRef.current?.closest(".app-ui") || document.body
      )}
    </div>
  );
}

// ---------------- Guide button ----------------
export function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null); const [visible, setVisible] = useState(false);
  useEffect(() => { const el = ref.current; if (!el) return; const obs = new IntersectionObserver((entries) => { entries.forEach((e) => { if (e.isIntersecting) { setVisible(true); obs.unobserve(el); } }); }, { threshold: 0.15 }); obs.observe(el); return () => obs.disconnect(); }, []);
  return <div ref={ref} className={`reveal ${visible ? "in" : ""} ${className}`} style={{ animationDelay: `${delay}ms` }}>{children}</div>;
}

// =========================================================
// COURSES INDEX / DETAIL / RESOURCES
// =========================================================
export function BackBar({ onBack }) { return <nav className="flex items-center justify-between px-8 md:px-16 py-6 max-w-[1500px] mx-auto"><button onClick={onBack} className="flex items-center gap-3 text-[14px]" style={{ color: "var(--ink2)", fontWeight: 600 }}><ArrowLeft size={17} /> Back to FJ Room</button><LogoMark height={56} /></nav>; }
export function CoursesIndex({ courses, onBack, onOpen }) {
  const [levelFilter, setLevelFilter] = useState("all");
  const liveCourses = courses.filter((c) => c.status === "live" && (levelFilter === "all" || c.level === levelFilter));
  return (
    <div className="min-h-screen">
      <BackBar onBack={onBack} />
      <header className="max-w-[900px] mx-auto px-8 text-center pt-8 pb-14"><h1 className="f-display text-[46px] mb-4" style={{ fontWeight: 600 }}>Find your course.</h1><p className="text-[16px]" style={{ color: "var(--mut)" }}>Every course in FJ Room is built to help you gain real skills, solve real problems, and stand out in the real world.</p></header>
      <div className="max-w-[1200px] mx-auto px-8 flex items-center gap-2 mb-10 flex-wrap">{["all", "Beginner", "Intermediate", "Advanced"].map((l) => <button key={l} onClick={() => setLevelFilter(l)} className="rounded-full px-4 py-2 text-[13px]" style={{ background: levelFilter === l ? "var(--fill)" : "var(--tint)", color: levelFilter === l ? "#FAF6EC" : "var(--mut)", fontWeight: 600 }}>{l === "all" ? "All levels" : l}</button>)}</div>
      <div className="max-w-[1200px] mx-auto px-8 pb-14 grid md:grid-cols-3 gap-6">{liveCourses.map((c, i) => <Reveal key={c.id} delay={i * 90}><button onClick={() => onOpen(c.id)} className="card card-pop rounded-2xl overflow-hidden w-full text-left flex flex-col h-full"><CourseImage src={c.image} radius={0} /><div className="p-6"><div className="f-display text-[20px] mb-2" style={{ fontWeight: 600 }}>{c.title}</div><div className="text-[14px] mb-2" style={{ color: "var(--mut)" }}>{c.tagline}</div>{c.showPrice && c.price && <PriceBadge price={c.price} />}</div></button></Reveal>)}</div>
      <div className="max-w-[1200px] mx-auto px-8 pb-28 text-center text-[13px]" style={{ color: "var(--mut2)" }}>More courses are on the way.</div>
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
        <Reveal delay={80}><div className="f-code text-[13px] mb-3 accent-text">{sent(course.level)} · {course.durationWeeks} WEEKS · {course.modules.length} MODULES</div>{course.showPrice && course.price && <div className="mb-4"><PriceBadge price={course.price} large /></div>}<h1 className="f-display text-[42px] mb-3" style={{ fontWeight: 600 }}>{course.title}</h1><p className="f-display text-[20px] mb-6" style={{ fontStyle: "italic", color: "var(--accent)" }}>{course.tagline}</p><p className="text-[16px] leading-relaxed mb-10 whitespace-pre-wrap" style={{ color: "var(--ink2)", maxWidth: 640 }}>{course.description}</p></Reveal>
        {course.outcomes?.length > 0 && <Reveal delay={140}><div className="card rounded-2xl p-8 mb-8"><div className="f-display text-[20px] mb-5" style={{ fontWeight: 600 }}>What you'll learn</div><div className="grid md:grid-cols-2 gap-3">{course.outcomes.map((o, i) => <div key={i} className="flex items-start gap-2.5 text-[15px]" style={{ color: "var(--ink2)" }}><CheckCircle2 size={16} color="var(--accent)" className="mt-0.5 shrink-0" /> {o}</div>)}</div></div></Reveal>}
        {related.length > 0 && <Reveal delay={180}><div className="mb-10"><div className="f-label text-[12px] mb-4" style={{ color: "var(--mut)" }}>What students say</div><div className="grid md:grid-cols-2 gap-4">{related.map((t) => <ReviewCard key={t.id} t={t} />)}</div></div></Reveal>}
        <Reveal delay={220}><button onClick={() => onApply(course.id)} className="btn-primary rounded-full px-8 py-4 text-[16px]" style={{ fontWeight: 600 }}>Apply for Course</button></Reveal>
      </div>
    </div>
  );
}
// Every published testimonial, as the same small cards the homepage uses. The full words open on click.
export function TestimonialsPage({ testimonials, brand, onBack }) {
  const published = testimonials.filter((t) => t.published !== false);
  return (
    <div className="min-h-screen">
      <BackBar onBack={onBack} />
      <header className="max-w-[800px] mx-auto px-8 text-center pt-8 pb-16">
        <h1 className="f-display text-[42px] mb-4" style={{ fontWeight: 600 }}>Real words from real students.</h1>
      </header>
      <div className="max-w-[1160px] mx-auto px-5 pb-28 grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))" }}>
        {published.map((t, i) => <Reveal key={t.id} delay={Math.min(i, 6) * 70}><ReviewCard t={t} /></Reveal>)}
        {published.length === 0 && <div className="text-center py-20 text-[15px]" style={{ color: "var(--mut2)" }}>No testimonials yet.</div>}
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
    copyText(`${window.location.origin}/?r=${resource.id}`).then((ok) => { if (!ok) return; setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }
  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: "var(--panel)", zIndex: 999 }}>
      <div className="flex items-center justify-between gap-3 px-3 sm:px-6 py-3 shrink-0" style={{ background: "var(--card)", borderBottom: "1px solid var(--line)" }}>
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={onClose} aria-label="Back" className="rounded-full flex items-center justify-center shrink-0" style={{ width: 40, height: 40, background: "var(--tint)" }}><ArrowLeft size={18} color="var(--ink2)" /></button>
          <div className="min-w-0"><div className="text-[15px] truncate" style={{ fontWeight: 600 }}>{resource.title}</div><div className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>FJ Room · free resource</div></div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {resource.isPublic && <button onClick={copyLink} className="btn-soft rounded-full px-4 py-2 text-[12px] hidden sm:block" style={{ fontWeight: 600 }}>{copied ? "Link copied!" : "Copy link"}</button>}
          {onBrowseMore && <button onClick={onBrowseMore} className="btn-primary rounded-full px-4 py-2 text-[12px] flex items-center gap-1.5" style={{ fontWeight: 600 }}>More free resources <ArrowRight size={13} /></button>}
        </div>
      </div>
      <div className="flex-1 min-h-0 relative">
        {html == null && !error && <div className="absolute inset-0 flex items-center justify-center text-[14px]" style={{ color: "var(--mut2)" }}>Opening…</div>}
        {error && <div className="absolute inset-0 flex items-center justify-center text-center px-6 text-[14px]" style={{ color: "var(--bad)" }}>This page couldn't be opened right now. Please check your connection and try again.</div>}
        {html != null && <iframe title={resource.title} srcDoc={html} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads" allow="clipboard-write" style={{ width: "100%", height: "100%", border: "none", background: "var(--card)", display: "block" }} />}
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
    copyText(link).then((ok) => { if (!ok) return; setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }
  return (
    <div className="fixed inset-0 flex items-center justify-center p-6" style={{ background: "rgba(38,32,25,.5)", zIndex: 999 }} onClick={onClose}>
      <div className="card modal-in rounded-2xl p-8 max-w-[520px] w-full" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><div className="rounded-full flex items-center justify-center" style={{ width: 44, height: 44, background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}><FileText size={20} color="var(--accent)" /></div><button onClick={onClose}><X size={18} color="var(--mut2)" /></button></div>
        <div className="f-display text-[22px] mb-2" style={{ fontWeight: 600 }}>{resource.title}</div>
        <div className="f-label text-[11px] mb-5" style={{ color: "var(--mut2)" }}>{sent((resource.type || "Resource"))} · {resource.folder}</div>
        <p className="text-[14px] leading-relaxed mb-7 whitespace-pre-wrap" style={{ color: "var(--ink2)" }}>{resource.description}</p>
        <div className="flex items-center gap-3 flex-wrap">
          {resource.isPublic && askEmail ? (
            <form onSubmit={submitEmail} noValidate className="w-full">
              <div className="text-[13.5px] mb-3" style={{ color: "var(--ink2)" }}>Pop your email in and it's yours straight away. We'll only reach out when there's more free stuff.</div>
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="free-resource-email" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Your email</label>
                <input id="free-resource-email" type="email" autoFocus autoComplete="email" inputMode="email" placeholder="you@email.com" value={email} onChange={(e) => { setEmail(e.target.value); setEmailError(""); }} className="input-field rounded-full px-4 py-2.5 flex-1 min-w-0" style={{ fontSize: 16, minWidth: 180 }} />
                <button type="submit" className="btn-primary rounded-full px-6 py-3 text-[14px] inline-flex items-center gap-2 shrink-0" style={{ fontWeight: 600 }}>{isPage ? <Eye size={15} /> : <Download size={15} />} {isPage ? "Open it now" : resource.kind === "file" ? "Download" : "Go to link"}</button>
              </div>
              {emailError && <div className="text-[12.5px] mt-2" style={{ color: "var(--bad)" }}>{emailError}</div>}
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
          {resource.isPublic && <button onClick={copyLink} className="btn-soft rounded-full px-5 py-3 text-[14px] inline-flex items-center gap-2" style={{ fontWeight: 600 }}>{copied ? "Link copied!" : "Copy shareable link"}</button>}
        </div>
        {onBrowseMore && <button onClick={onBrowseMore} className="text-[13px] mt-6 flex items-center gap-1.5 accent-text" style={{ fontWeight: 600 }}>Check our other free resources <ArrowRight size={13} /></button>}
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
      <header className="max-w-[800px] mx-auto px-5 sm:px-8 text-center pt-6 pb-8"><h1 className="f-display text-[38px]">Free tools and templates</h1></header>
      {categories.length > 1 && (
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 mb-8"><label className="block mx-auto" style={{ maxWidth: 360 }}><span className="block text-[15px] mb-1.5" style={{ fontWeight: 500 }}>What are you looking for?</span>
          <select className="input-field rounded-xl px-4" style={{ minHeight: 52 }} value={activeFolder} onChange={(e) => setActiveFolder(e.target.value)}><option value="all">Everything ({publicResources.length})</option>{categories.map((cat) => <option key={cat} value={cat}>{tidyCase(cat)} ({publicResources.filter((r) => r.folder === cat).length})</option>)}</select></label></div>
      )}
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-28">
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
                <div className="text-[15px] mb-1.5" style={{ fontWeight: 600, lineHeight: 1.3, height: "2.6em", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.title}</div>
                <div className="text-[13px] mb-4" style={{ color: "var(--mut)", lineHeight: 1.5, height: "4.5em", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.description}</div>
                <button onClick={() => setViewing(r.id)} className="btn-soft rounded-full px-3 py-2 text-[11px] flex items-center gap-1 self-start" style={{ fontWeight: 600 }}><Eye size={12} /> View details</button>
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
  const liveCourses = courses.filter((c) => c.status === "live" && !(existingUser?.enrollments || []).some((e) => e.courseId === c.id));
  const steps = existingUser ? ["Choose a course", "A few questions", "Review"] : ["Your details", "Choose a course", "A few questions", "Review"];
  const stepOffset = existingUser ? 1 : 0;
  // Phone keyboards and voice typing often add a space or capital letters to an email;
  // the sign-up service rejects those ("invalid format"), so clean it before checking or sending.
  const cleanEmail = String(email || "").replace(/\s+/g, "").toLowerCase();
  const emailOk = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(cleanEmail);
  return (
    <DoorFrame>
      <div className="reveal in w-full max-w-[560px]">
        <button onClick={onCancel} className="flex items-center gap-1.5 text-[13px] mb-6" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back</button>
        <div className="flex items-center gap-2 mb-8">{steps.map((s, i) => <div key={i} className="flex-1"><div className="h-1 rounded-full mb-2" style={{ background: (i + stepOffset) <= step ? "var(--fill)" : "var(--line)" }} /><div className="f-label text-[10px]" style={{ color: (i + stepOffset) <= step ? "var(--accent)" : "var(--mut2)" }}>{sent(s)}</div></div>)}</div>
        <div className="card rounded-2xl p-8" style={{ boxShadow: "0 20px 50px -24px rgba(38,32,25,0.16)" }}>
          {step === 0 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 600 }}>Let's start with you.</h2><Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} /><div><Field label="Email address" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />{email.trim() && !emailOk && <div className="text-[12px] mt-1.5" style={{ color: "var(--bad)" }}>That email doesn't look right — check it for a typo (it needs an @ and a dot, like name@gmail.com).</div>}</div><Field label="Phone / WhatsApp (required, so we can always reach you)" value={phone} onChange={(e) => setPhone(e.target.value)} /><div><Field label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />{password.length > 0 && password.length < 6 && <div className="text-[12px] mt-1.5" style={{ color: "var(--bad)" }}>Needs at least 6 characters ({password.length}/6 so far).</div>}</div><button disabled={!name.trim() || !emailOk || !phone.trim() || password.length < 6} onClick={() => setStep(1)} className="btn-primary rounded-lg py-3 text-[15px] mt-2">Continue</button></div>}
          {step === 1 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 600 }}>Which course?</h2><div className="flex flex-col gap-3">{liveCourses.map((c) => <button key={c.id} onClick={() => setCourseId(c.id)} className="text-left rounded-xl p-4" style={{ border: courseId === c.id ? "2px solid var(--accent)" : "1px solid var(--line)", background: courseId === c.id ? "color-mix(in srgb, var(--accent) 10%, var(--card))" : "#fff" }}><div className="text-[16px]" style={{ fontWeight: 600 }}>{c.title}</div><div className="text-[13px] mt-1" style={{ color: "var(--mut)" }}>{c.tagline}</div></button>)}{liveCourses.length === 0 && courses.length === 0 && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>Loading courses — one moment…</div>}{liveCourses.length === 0 && courses.length > 0 && <div className="text-[14px]" style={{ color: "var(--mut2)" }}>You're already enrolled in everything available right now.</div>}</div><div className="flex gap-3 mt-2">{!existingUser && <button onClick={() => setStep(0)} className="text-[13px]" style={{ color: "var(--mut2)" }}>Back</button>}<button disabled={!courseId || liveCourses.length === 0} onClick={() => setStep(2)} className="btn-primary rounded-lg py-3 text-[15px] flex-1">Continue</button></div></div>}
          {step === 2 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 600 }}>A few questions.</h2>{questions.map((q, i) => <TextArea key={i} label={q} value={answers[i]} onChange={(e) => setAnswers((a) => a.map((x, idx) => idx === i ? e.target.value : x))} />)}{questions.length > 0 && answers.some((a) => !a.trim()) && <div className="text-[12px]" style={{ color: "var(--bad)" }}>Please answer every question before continuing.</div>}<div className="flex gap-3 mt-1"><button onClick={() => setStep(1)} className="text-[13px]" style={{ color: "var(--mut2)" }}>Back</button><button disabled={answers.some((a) => !a.trim())} onClick={() => setStep(3)} className="btn-primary rounded-lg py-3 text-[15px] flex-1">Review application</button></div></div>}
          {step === 3 && <div className="flex flex-col gap-4"><h2 className="f-display text-[26px] mb-1" style={{ fontWeight: 600 }}>Ready to submit?</h2><div className="rounded-xl p-4 text-[13px] flex flex-col gap-1.5" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}><div><strong>{name}</strong> · {cleanEmail}</div><div style={{ color: "var(--mut)" }}>Applying to: {course?.title}</div></div><div><div className="f-label text-[11px] mb-1.5" style={{ color: "var(--mut)" }}>Have a coupon code? (optional)</div><input className="input-field rounded-lg px-3.5 py-2.5 w-full" style={{ textTransform: "uppercase", letterSpacing: ".05em", fontSize: 16 }} placeholder="Enter it here if you have one" value={couponCode} onChange={(e) => setCouponCode(e.target.value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24))} /><div className="text-[12px] mt-1.5" style={{ color: "var(--mut2)" }}>If you're accepted, your discount is applied on the payment page.</div></div><div className="text-[13px]" style={{ color: "var(--mut)" }}>Your application is reviewed by the Room. Keep an eye on your email for your code — including your spam/junk folder, just in case.</div>{submitError && <div className="text-[13px]" style={{ color: "var(--bad)" }}>{submitError}</div>}<div className="flex gap-3 mt-1"><button onClick={() => setStep(2)} className="text-[13px]" style={{ color: "var(--mut2)" }}>Back</button><button disabled={submitting} onClick={async () => { setSubmitting(true); setSubmitError(""); const err = await onSubmit({ name, email: cleanEmail, phone, courseId, answers: couponCode.trim() ? [...answers, "COUPON:" + couponCode.trim().toUpperCase()] : answers, password }); setSubmitting(false); if (err) setSubmitError(err); }} className="btn-primary rounded-lg py-3 text-[15px] flex-1">{submitting ? "Submitting…" : "Submit application"}</button></div></div>}
        </div>
      </div>
    </DoorFrame>
  );
}

// Sign in and application pages: the open door on one side, the form on the other.
export function DoorFrame({ children }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-2">
      <div className="hidden md:block md:h-screen md:sticky md:top-0" role="img" aria-label="An open door into a study" style={{ background: `#8FA9C4 url(${HERO_SRC}) 72% 45% / cover no-repeat` }} />
      <div className="flex items-start md:items-center justify-center px-5 md:px-10 py-8 md:py-12">{children}</div>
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
    else if (result === "no-match") setError("That Student ID and password don't match. Check both, or use your email address instead.");
    else if (result === "too-many") setError("Too many wrong tries for this Student ID. Wait 15 minutes, or sign in with your email address.");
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
    <DoorFrame>
      <div className="reveal in w-full max-w-[420px]">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[13px] mb-8" style={{ color: "var(--mut)" }}><ArrowLeft size={14} /> Back</button>
        <div className="flex flex-col items-center text-center mb-8"><LogoMark height={80} /><div className="f-label text-[13px] mt-5 mb-1 accent-text">Welcome back</div><h2 className="f-display text-[26px]" style={{ fontWeight: 600 }}>Sign in</h2></div>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label="Email address or Student ID" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /><Field label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          {error && <div className="text-[13px]" style={{ color: "var(--bad)" }}>{error}</div>}
          {forgotSent && <div className="text-[13px] accent-text">Check your email for a reset link. If you asked more than once, open only the newest email.</div>}
          <button type="submit" disabled={submitting} className="btn-primary rounded-full py-3 text-[16px] mt-1" style={{ minHeight: 50 }}>{submitting ? "Signing in…" : "Sign in"}</button>
          <button type="button" onClick={forgotPassword} className="text-[15px] self-start accent-text underline underline-offset-4" style={{ minHeight: 44 }}>Forgot your password?</button>
          {import.meta.env.DEV && (
            <>
              <div className="f-label text-[11px] mt-2" style={{ color: "var(--mut2)" }}>Quick demo access (dev only)</div>
              <div className="flex flex-col gap-2">
                <button type="button" onClick={onEnterAdmin} className="text-left rounded-lg px-4 py-2.5 text-[14px]" style={{ background: "var(--panel)", border: "1px solid var(--line)", fontWeight: 600 }}>Fidelia <span className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>· admin</span></button>
                {students.map((s) => <button type="button" key={s.id} onClick={() => onEnterStudent(s)} className="text-left rounded-lg px-4 py-2.5 text-[14px]" style={{ background: "var(--panel)", border: "1px solid var(--line)", fontWeight: 600 }}>{s.name}</button>)}
                {applicants.filter((a) => a.status === "pending").map((a) => <button type="button" key={a.id} onClick={() => onEnterApplicant(a)} className="text-left rounded-lg px-4 py-2.5 text-[14px]" style={{ background: "var(--panel)", border: "1px solid var(--line)", fontWeight: 600 }}>{a.name} <span className="f-code text-[10px]" style={{ color: "var(--mut2)" }}>· pending</span></button>)}
              </div>
            </>
          )}
        </form>
      </div>
    </DoorFrame>
  );
}
// The fee, set in the site's own body font (the old monospace one drew the
// naira sign in a mismatched fallback face) with even-width digits.
export function PriceBadge({ price, large }) {
  return <span className="inline-flex items-baseline gap-2 rounded-full" style={{ background: "color-mix(in srgb, var(--accent) 10%, var(--card))", color: "var(--accent)", padding: large ? "7px 16px" : "4px 12px", fontFamily: "'Work Sans', sans-serif" }}><span style={{ fontWeight: 600, fontSize: large ? 20 : 15, fontVariantNumeric: "tabular-nums", letterSpacing: 0 }}>{price}</span><span style={{ fontWeight: 600, fontSize: large ? 11.5 : 10.5, letterSpacing: ".07em" }}>Training fee</span></span>;
}
export function InReviewScreen({ applicant, onExit, exitLabel = "Sign out", onApplyAgain }) {
  const first = applicant.name.split(" ")[0];
  const copy = applicant.status === "declined"
    ? { tag: "Application update", title: `Thanks for applying, ${first}.`, body: "This application wasn't accepted this time. You're welcome to apply again whenever you're ready." }
    : applicant.status === "reviewed"
    ? { tag: "Application reviewed", title: `Good news, ${first}.`, body: "Your application has been reviewed. Check your email for the next steps and your code — including your spam/junk folder, just in case." }
    : { tag: "Application in review", title: `Thanks, ${first}.`, body: "Your application is being reviewed by the Room. Keep an eye on your email for your code — including your spam/junk folder, just in case." };
  return <div className="min-h-screen flex items-center justify-center px-6 text-center"><div className="reveal in max-w-[420px]"><LogoMark height={64} /><div className="f-label text-[13px] mt-6 mb-3 accent-text">{copy.tag}</div><h1 className="f-display text-[30px] mb-4" style={{ fontWeight: 600 }}>{copy.title}</h1><p className="text-[15px] leading-relaxed mb-8" style={{ color: "var(--mut)" }}>{copy.body}</p>{onApplyAgain && <button onClick={onApplyAgain} className="btn-primary rounded-full px-7 py-3 text-[14px] mb-5" style={{ fontWeight: 600 }}>{applicant.status === "declined" ? "Apply again" : "Apply for another course"}</button>}<div><button onClick={onExit} className="f-label text-[12px]" style={{ color: "var(--mut2)" }}>{exitLabel}</button></div></div></div>;
}
export function CodeRedeemScreen({ student, enrollment, onRedeem, onExit }) {
  const [code, setCode] = useState(""); const [error, setError] = useState("");
  return (
    <div className="min-h-screen flex items-center justify-center px-6 text-center">
      <div className="reveal in max-w-[400px] w-full">
        <LogoMark height={64} /><div className="f-label text-[13px] mt-6 mb-3 accent-text">You're accepted</div><h1 className="f-display text-[30px] mb-4" style={{ fontWeight: 600 }}>Enter your access code.</h1>
        <div className="card rounded-2xl p-6 text-left"><div className="f-code text-[11px] mb-4" style={{ color: "var(--mut2)" }}>Student ID: {student.studentId}</div><Field label="Access code" placeholder="FJ-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} />{error && <div className="text-[12px] mt-2" style={{ color: "var(--bad)" }}>{error}</div>}<button onClick={() => code.trim().toLowerCase() === enrollment.code.toLowerCase() ? onRedeem() : setError("That code doesn't match.")} className="btn-primary rounded-lg py-3 text-[15px] w-full mt-4">Unlock my course</button></div>
        <button onClick={onExit} className="f-label text-[12px] mt-4 block mx-auto" style={{ color: "var(--mut2)" }}>Sign out</button>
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
          <div className="f-label text-[11px] mb-3 accent-text">Step {step + 1} OF {steps.length}</div>
          <div className="f-display text-[21px] mb-2" style={{ fontWeight: 600 }}>{s.t}</div>
          <div className="text-[14px] mb-6" style={{ color: "var(--mut)" }}>{s.d}</div>
          <div className="flex items-center justify-between">
            <button onClick={onDone} className="text-[13px]" style={{ color: "var(--mut2)" }}>Skip tour</button>
            <button onClick={() => step < steps.length - 1 ? setStep(step + 1) : onDone()} className="btn-primary rounded-full px-6 py-2.5 text-[14px]" style={{ fontWeight: 600 }}>{step < steps.length - 1 ? "Next" : "Let's go"}</button>
          </div>
        </div>
      </div>
    </>
  );
}

// =========================================================
// LESSON VIEW
// =========================================================

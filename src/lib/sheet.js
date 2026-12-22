// Makes a real Excel file in the browser (opens in Excel, Google Sheets and on phones).
// Everything is stored as text except plain numbers, so phone numbers keep their zeros and plus signs.
const esc = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const col = (i) => { let s = ""; for (i += 1; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
let table; const crc = (b) => { table ||= Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  const head = (sig, n) => { const b = new Uint8Array(n); const v = new DataView(b.buffer); v.setUint32(0, sig, true); return [b, v]; };
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), c = crc(d);
    const [h, v] = head(0x04034b50, 30); v.setUint16(4, 20, true); v.setUint16(12, 33, true); v.setUint32(14, c, true); v.setUint32(18, d.length, true); v.setUint32(22, d.length, true); v.setUint16(26, n.length, true);
    const [e, w] = head(0x02014b50, 46); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(14, 33, true); w.setUint32(16, c, true); w.setUint32(20, d.length, true); w.setUint32(24, d.length, true); w.setUint16(28, n.length, true); w.setUint32(42, at, true);
    parts.push(h, n, d); dir.push(e, n); at += 30 + n.length + d.length;
  }
  const size = dir.reduce((t, x) => t + x.length, 0); const [z, v] = head(0x06054b50, 22); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  return new Blob([...parts, ...dir, z], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
export function xlsxBlob(header, rows, sheetName = "FJ Room") {
  const cell = (v, r, c, s) => { const ref = `${col(c)}${r + 1}`; return typeof v === "number" && Number.isFinite(v) ? `<c r="${ref}" s="${s}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(v).slice(0, 32000)}</t></is></c>`; };
  const all = [header, ...rows]; const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006";
  const widths = header.map((h, i) => Math.min(60, Math.max(10, ...all.slice(0, 200).map((r) => String(r[i] ?? "").length + 3))));
  const last = `${col(header.length - 1)}${all.length}`;
  return zip([
    ["[Content_Types].xml", `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${X}<workbook xmlns="${M}" xmlns:r="${O}"><sheets><sheet name="${esc(sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 30))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
    ["xl/worksheets/sheet1.xml", `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${all.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => cell(v, ri, ci, ri ? 0 : 1)).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`],
  ]);
}
export function saveFile(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

import { escapeXml } from "@pathfinder/core/export/atvise.js";
import { newText } from "@pathfinder/core/tools/text.js";
import { LOGO } from "./logo.js";

export const PAPERS = {
  A4: {
    id: "A4", mm: [297, 210], width: 1188, height: 840, gap: 112,
    frame: { left: 36, top: 36, right: 1168, bottom: 748, outer: 20, footer: 820 },
    columns: 9, rows: ["A", "B", "C", "D", "E", "F"],
    cells: [160, 150, 130, 240, 160, 128, 90, 90]
  },
  A3: {
    id: "A3", mm: [420, 297], width: 1680, height: 1188, gap: 120,
    frame: { left: 36, top: 36, right: 1660, bottom: 1096, outer: 20, footer: 1168 },
    columns: 9, rows: ["A", "B", "C", "D", "E", "F"],
    cells: [230, 215, 185, 340, 230, 180, 130, 130]
  }
};

export const DEFAULT_PAPER = "A4";

export function paperOf(id){
  return PAPERS[id] ?? PAPERS[DEFAULT_PAPER];
}

const INK = "#1E293B";
const FONT = "Arial, Helvetica, sans-serif";

function stride(paper){
  return paper.width + paper.gap;
}

export function pageIndex(x, paper = paperOf()){
  return Math.max(0, Math.floor(x / stride(paper)));
}

export function pageLeft(index, paper = paperOf()){
  return index * stride(paper);
}

export function location(x, paper = paperOf()){
  const { frame, columns } = paper;
  const index = pageIndex(x, paper);
  const local = x - pageLeft(index, paper);
  const column = Math.min(columns, Math.max(1, Math.floor((local - frame.left) / ((frame.right - frame.left) / columns)) + 1));
  return `${index + 1}.${column}`;
}

export function usedPages(shapes, paper = paperOf()){
  let last = -1;
  for (const shape of shapes) {
    if (shape.kind === "equipment") last = Math.max(last, pageIndex(shape.x + shape.width / 2, paper));
    if (shape.kind === "pipe") for (const point of [...(shape.points ?? []), shape.from, shape.to]) {
      if (Number.isFinite(point?.x)) last = Math.max(last, pageIndex(point.x, paper));
    }
  }
  return last + 1;
}

export function boardSize(shapes, paper = paperOf()){
  const used = usedPages(shapes, paper);
  const pages = used + 1;
  return { pages, used, width: pages * stride(paper) - paper.gap, height: paper.height };
}

function text(x, y, value, { size = 12, anchor = "start", bold = false, fill = INK } = {}){
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}"${bold ? ` font-weight="bold"` : ""}${anchor === "start" ? "" : ` text-anchor="${anchor}"`} fill="${fill}">${escapeXml(value)}</text>`;
}

function line(x1, y1, x2, y2, width = 1){
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="${width}"/>`;
}

/* The title block from left to right. A cell has one field over its whole height or two above each other. */
const TITLE_CELLS = [
  [],
  [{ key: "content", label: "Vsebina načrta:", size: 13 }],
  [{ key: "page", label: "Opis strani:" }, { key: "date", label: "Datum:" }],
  [{ key: "project", label: "Projekt:", size: 15 }],
  [{ label: "Risal:" }, { label: "Pregledal:" }],
  "logo",
  [{ key: "phase", label: "Faza:" }, { key: "number", label: "Št. načrta:" }],
  [{ key: "sheet", label: "Stran:" }, { key: "count", label: "Vseh strani:" }]
];

const wide = (value, size) => value.length * size * 0.54;

/* The value in as many lines as it needs, in the largest letters that fit its cell. */
function fitValue(value, width, height, size){
  let rows = [];
  for (; size >= 7; size -= 1) {
    rows = [];
    for (const part of String(value).split("\n").map((row) => row.trim()).filter(Boolean)) {
      let current = "";
      for (const word of part.split(/\s+/)) {
        if (current && wide(`${current} ${word}`, size) > width) {
          rows.push(current);
          current = word;
        } else current = current ? `${current} ${word}` : word;
      }
      rows.push(current);
    }
    if (rows.length * size * 1.25 <= height && rows.every((row) => wide(row, size) <= width)) return { rows, size };
  }
  size = 7;
  const most = Math.max(1, Math.floor(height / (size * 1.25)));
  const limit = Math.floor(width / (size * 0.54));
  const cut = rows.slice(0, most).map((row) => row.length > limit ? `${row.slice(0, limit - 1).trimEnd()}…` : row);
  if (rows.length > most && !cut[most - 1].endsWith("…")) cut[most - 1] = `${cut[most - 1].slice(0, limit - 1).trimEnd()}…`;
  return { rows: cut, size };
}

export function sheetDate(date = new Date()){
  const months = ["januar", "februar", "marec", "april", "maj", "junij", "julij", "avgust", "september", "oktober", "november", "december"];
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function sheetSvg(index, count, meta = {}, paper = paperOf()){
  const { frame: FRAME, columns: COLUMNS, rows: ROWS } = paper;
  const COLUMN_WIDTH = (FRAME.right - FRAME.left) / COLUMNS;
  const ROW_HEIGHT = (FRAME.bottom - FRAME.top) / ROWS.length;
  const x0 = pageLeft(index, paper);
  const parts = [];
  parts.push(`<rect x="${x0}" y="0" width="${paper.width}" height="${paper.height}" fill="none" stroke="#CBD5E1" stroke-width="1"/>`);
  parts.push(`<rect x="${x0 + FRAME.outer}" y="${FRAME.outer}" width="${FRAME.right - FRAME.outer}" height="${FRAME.footer - FRAME.outer}" fill="none" stroke="${INK}" stroke-width="2"/>`);
  parts.push(line(x0 + FRAME.left, FRAME.outer, x0 + FRAME.left, FRAME.bottom));
  parts.push(line(x0 + FRAME.outer, FRAME.top, x0 + FRAME.right, FRAME.top));
  for (let column = 0; column < COLUMNS; column += 1) {
    const left = x0 + FRAME.left + column * COLUMN_WIDTH;
    if (column > 0) parts.push(line(left, FRAME.outer, left, FRAME.top));
    parts.push(text(left + COLUMN_WIDTH / 2, FRAME.outer + 12, String(column + 1), { size: 10, anchor: "middle" }));
  }
  ROWS.forEach((row, position) => {
    const top = FRAME.top + position * ROW_HEIGHT;
    if (position > 0) parts.push(line(x0 + FRAME.outer, top, x0 + FRAME.left, top));
    parts.push(text(x0 + FRAME.outer + 8, top + ROW_HEIGHT / 2 + 4, row, { size: 10, anchor: "middle" }));
  });
  parts.push(line(x0 + FRAME.outer, FRAME.bottom, x0 + FRAME.right, FRAME.bottom, 2));
  const note = meta.notes?.[index];
  if (note) parts.push(text(x0 + FRAME.left + 8, FRAME.top + 16, note, { size: 13 }));
  const values = {
    content: meta.content ?? "Vezalna shema krmilja",
    page: meta.pages?.[index] ?? meta.page ?? "KRMILJE",
    project: meta.project ?? "",
    date: meta.date ?? sheetDate(),
    phase: meta.phase ?? "",
    number: meta.number ?? "",
    sheet: index < count ? String(index + 1) : "",
    count: index < count ? String(count) : ""
  };
  let left = x0 + FRAME.outer;
  TITLE_CELLS.forEach((cell, position) => {
    const width = paper.cells[position];
    if (position > 0) parts.push(line(left, FRAME.bottom, left, FRAME.footer));
    if (cell === "logo") {
      const logo = meta.logo ?? LOGO;
      const height = Math.min(46, (width - 12) * logo.height / logo.width);
      const logoWidth = height * logo.width / logo.height;
      parts.push(`<image x="${left + (width - logoWidth) / 2}" y="${FRAME.bottom + 4 + (46 - height) / 2}" width="${logoWidth}" height="${height}" href="${logo.href}"/>`);
      const company = fitValue(meta.company ?? "T3-TECH storitve, d.o.o.", width - 8, 14, 11);
      parts.push(text(left + width / 2, FRAME.bottom + 62, company.rows[0] ?? "", { size: company.size, anchor: "middle" }));
    } else cell.forEach((field, row) => {
      const height = (FRAME.footer - FRAME.bottom) / cell.length;
      const top = FRAME.bottom + row * height;
      if (row > 0) parts.push(line(left, top, left + width, top));
      parts.push(text(left + 5, top + 11, field.label, { size: 9, fill: "#475569" }));
      const { rows, size } = fitValue(values[field.key] ?? "", width - 12, height - 16, field.size ?? 12);
      const middle = top + 13 + (height - 16) / 2;
      rows.forEach((value, number) => parts.push(text(left + width / 2, middle + (number - (rows.length - 1) / 2) * size * 1.25 + size * 0.36, value, { size, anchor: "middle" })));
    });
    left += width;
  });
  return parts.join("");
}

export function sheetsSvg(frames, used, meta = {}, paper = paperOf()){
  const parts = [];
  const count = Math.max(1, used);
  for (let index = 0; index < frames; index += 1) parts.push(sheetSvg(index, count, meta, paper));
  for (let index = 1; index < frames; index += 1) {
    parts.push(`<rect x="${pageLeft(index, paper) - paper.gap}" y="0" width="${paper.gap}" height="${paper.height}" fill="#E2E8F0"/>`);
  }
  return parts.join("");
}

const NOTE_SIZE = 10;
const NOTE_CHAR = 5.8;

function noteRows(description){
  return String(description ?? "").split("\n").map((part) => part.trim()).filter(Boolean);
}

export function noteWidth(description, box){
  const longest = Math.max(0, ...noteRows(description).map((row) => row.length));
  return Math.min(longest * NOTE_CHAR, Math.max(box + 40, 220));
}

function wrapNote(description, limit){
  const lines = [];
  for (const row of noteRows(description)) {
    let current = "";
    for (const word of row.split(/\s+/)) {
      if (current && (current + " " + word).length > limit) {
        lines.push(current);
        current = word;
      } else current = current ? `${current} ${word}` : word;
    }
    if (current) lines.push(current);
  }
  return lines;
}

/* A note that would pass `bottom` gets tighter lines, then smaller letters. What still does not fit is cut with "…". */
export function noteText(description, x, y, width, id, source, bottom = Infinity){
  let lines, fontSize, lineHeight, limit, most;
  for ([fontSize, lineHeight] of [[NOTE_SIZE, 1.5], [NOTE_SIZE, 1.25], [9, 1.25], [8, 1.25]]) {
    limit = Math.max(8, Math.floor(width / (NOTE_CHAR * fontSize / NOTE_SIZE) + 0.001));
    lines = wrapNote(description, limit);
    most = Math.max(1, Math.floor((bottom - y) / (fontSize * lineHeight)));
    if (lines.length <= most) break;
  }
  if (!lines.length) return null;
  if (lines.length > most) {
    lines = lines.slice(0, most);
    lines[most - 1] = `${lines[most - 1].slice(0, limit - 1).trimEnd()}…`;
  }
  return { ...newText(x, y, { text: lines.join("\n"), fontSize, lineHeight, color: "#1E293B" }), id, source };
}

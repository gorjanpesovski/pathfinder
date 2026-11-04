import { HYDRONIC_ELEMENTS, METER_MEASURES } from "@pathfinder/diagram/elements.js";
import { readoutRows } from "@pathfinder/diagram/readout.js";
import { TANK_PROBES } from "@pathfinder/diagram/tank.js";
import { computeRoutes, fittingSpot } from "@pathfinder/diagram/route.js";
import { SWITCH_TYPES } from "@pathfinder/diagram/variables.js";
import { PGD1_TEMPLATE } from "./pgd1Template.js";

const COLUMNS = 22;
const LINES = 7;
const HEADER = "BLACK_ROWS_132X8.BMP";
const MARK = "PF_";
const CHOICE_WIDTH = 6;

const LOOPS = [
  { id: "onoff", name: "ONOFF", letter: "M", x: 0, title: (page) => page },
  { id: "set", name: "SET", letter: "S", x: 1, title: (page) => page },
  { id: "info", name: "INFO", letter: "I", x: 2, title: (page) => `Info ${page}` }
];

const SWITCH_FIELDS = {
  onoff: { class: "Izklop_Vklop", format: "iob", min: "0", max: "1" },
  auto: { class: "IZK_VKL_AVT_URN", format: "io1", min: "0", max: "3" }
};

const BOOLEAN_TYPES = new Set(["pump", "valve", "checkValve", "tempSwitch", "pressureSwitch", "statusLed", "alarm"]);
const TYPE_VALUES = {
  tempProbe: { unit: "°C", decimals: 1 },
  pressureProbe: { unit: "bar", decimals: 1 },
  controlValve: { unit: "%", decimals: 0 },
  threeWayValve: { unit: "%", decimals: 0 },
  energyValve: { unit: "%", decimals: 0 }
};
const DIGITS = { kWh: 6, "l/h": 5, kW: 4 };
const SET_RANGES = { "°C": { min: 0, max: 90 }, bar: { min: 0, max: 10 }, "%": { min: 0, max: 100 }, K: { min: 0, max: 30 } };
const ADDRESS_LABELS = { mode: "Rezim:", operation: "Delovanje:" };
const PROBE_LABELS = { top: "Zgoraj:", middle: "Sredina:", bottom: "Spodaj:" };

export function plainText(text){
  return String(text ?? "")
    .replace(/[Đđ]/g, (letter) => letter === "Đ" ? "D" : "d")
    .replace(/Δ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7e]/g, "")
    .trim();
}

function unitText(unit){
  return unit === "°C" ? "ßC" : plainText(unit);
}

function attr(value){
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function channelOf(variable){
  const match = /^(?:ALM_)?(?:AI|AO|DI|DO)_([A-Z]+\d+)_/.exec(variable ?? "");
  return match ? `${match[1]}:` : null;
}

function isBoolean(type, variable){
  if (/^(?:ALM_|D[IO]_)/.test(variable)) return true;
  if (/^A[IO]_/.test(variable)) return false;
  return BOOLEAN_TYPES.has(type);
}

export function plcName(name, sources = {}){
  if (sources[name]) return sources[name];
  return /^ALM_.+_Active$/.test(name) ? name.replace(/_Active$/, ".Active") : name;
}

function fixed(value, decimals){
  return decimals ? value.toFixed(decimals) : String(value);
}

function booleanField(variable){
  return { variable, class: "ON_OFF_Info", format: "ob", min: "0", max: "1", width: CHOICE_WIDTH, unit: "" };
}

function numberField(variable, { unit = "", decimals = 1, integer = false }){
  const digits = DIGITS[unit] ?? 3;
  const limit = 10 ** digits - 10 ** -decimals;
  return {
    variable,
    class: integer ? "CL_INT" : "CL_REAL_1",
    format: `o+${digits}${decimals ? `.${decimals}` : ""}`,
    min: fixed(-limit, decimals),
    max: fixed(limit, decimals),
    width: 1 + digits + (decimals ? decimals + 1 : 0),
    unit: unitText(unit)
  };
}

function setpointField(variable, { unit = "", decimals = 1 }){
  const range = SET_RANGES[unit];
  const digits = range ? String(range.max).length : 3;
  const limit = 10 ** digits - 10 ** -decimals;
  return {
    variable,
    class: "CL_REAL_1",
    format: `io+${digits}${decimals ? `.${decimals}` : ""}`,
    min: fixed(range ? range.min : -limit, decimals),
    max: fixed(range ? range.max : limit, decimals),
    width: 1 + digits + (decimals ? decimals + 1 : 0),
    unit: unitText(unit)
  };
}

function switchField(variable, mode){
  return { variable, ...(SWITCH_FIELDS[mode] ?? SWITCH_FIELDS.onoff), width: CHOICE_WIDTH, unit: "" };
}

function valueLine(type, variable, label, value){
  const field = isBoolean(type, variable) ? booleanField(variable) : numberField(variable, value);
  return { label: channelOf(variable) ?? label, field };
}

function rowLabel(row, spec){
  if (row.label) return row.label;
  if (row.kind === "value") return spec?.readout?.label || "Vrednost:";
  return METER_MEASURES.find((measure) => measure.id === row.kind)?.label ?? "Vrednost:";
}

function skipped(spec){
  return !spec || spec.device || spec.electric || spec.panel || spec.branch || spec.bar;
}

function variableTitle(variable){
  return String(variable ?? "")
    .replace(/[._]Active$/, "")
    .replace(/^(?:(?:ALM|ERR|AI|AO|DI|DO)_|[A-Z]{1,3}\d+_)+/, "")
    .replace(/_/g, " ");
}

function entryOf(target, x, y){
  const spec = HYDRONIC_ELEMENTS[target.type];
  const name = target.name || (spec?.nameless && variableTitle(target.variable)) || spec?.label || "Element";
  return { name, x, y, info: [], set: [], onoff: [] };
}

function addSwitch(entry, target){
  if (SWITCH_TYPES.includes(target.type) && target.switchVariable) entry.onoff.push({ label: "Rezim:", field: switchField(target.switchVariable, target.switchMode) });
}

function equipmentEntry(element){
  const spec = HYDRONIC_ELEMENTS[element.type];
  const entry = entryOf(element, element.x + (element.width ?? 0) / 2, element.y + (element.height ?? 0) / 2);
  if (spec.addresses) {
    for (const address of spec.addresses) {
      const variable = element.addressVariables?.[address.id];
      if (!variable) continue;
      const label = ADDRESS_LABELS[address.id] ?? `${plainText(address.label)}:`;
      entry.info.push(address.id === "mode" && !channelOf(variable)
        ? { label, field: numberField(variable, { decimals: 0, integer: true }) }
        : valueLine(element.type, variable, label, { decimals: 1 }));
    }
  } else if (element.variable) {
    entry.info.push(valueLine(element.type, element.variable, "Stanje:", { decimals: 1 }));
  }
  for (const probe of TANK_PROBES) {
    const variable = element.probes?.[probe.id] ? element.probeVariables?.[probe.id] : null;
    if (variable) entry.info.push(valueLine(element.type, variable, PROBE_LABELS[probe.id], { unit: "°C", decimals: 1 }));
  }
  addSwitch(entry, element);
  return entry;
}

function fittingEntry(fitting, spot){
  const spec = HYDRONIC_ELEMENTS[fitting.type];
  const entry = entryOf(fitting, spot.x, spot.y);
  const value = TYPE_VALUES[fitting.type] ?? { unit: spec.readout?.unit ?? "", decimals: spec.readout?.decimals ?? 1 };
  const seen = new Set();
  if (fitting.variable) {
    seen.add(fitting.variable);
    entry.info.push(valueLine(fitting.type, fitting.variable, spec.readout?.label || (isBoolean(fitting.type, fitting.variable) ? "Stanje:" : "Y:"), value));
  }
  for (const row of readoutRows(fitting)) {
    const variable = fitting.readoutVariables?.[row.kind];
    if (!variable || seen.has(variable)) continue;
    seen.add(variable);
    const shape = { unit: row.unit ?? "", decimals: row.decimals ?? 1 };
    if (row.kind === "setpoint") entry.set.push({ label: "Stp:", field: setpointField(variable, shape) });
    else entry.info.push(valueLine(fitting.type, variable, rowLabel(row, spec), shape));
  }
  addSwitch(entry, fitting);
  return entry;
}

function pageEntries(shapes){
  let routes = new Map();
  try {
    routes = computeRoutes(shapes);
  } catch {
    routes = new Map();
  }
  const entries = [];
  for (const shape of shapes) {
    if (shape.kind === "equipment" && !skipped(HYDRONIC_ELEMENTS[shape.type])) entries.push(equipmentEntry(shape));
    if (shape.kind !== "pipe") continue;
    const route = routes.get(shape.id);
    for (const fitting of shape.fittings ?? []) {
      if (skipped(HYDRONIC_ELEMENTS[fitting.type])) continue;
      const spot = route ? fittingSpot(route, fitting) : { x: 0, y: 0 };
      entries.push(fittingEntry(fitting, spot));
    }
  }
  const band = (entry) => Math.floor(entry.y / 60);
  return entries.sort((a, b) => band(a) - band(b) || a.x - b.x);
}

function blocksOf(entries, section){
  const blocks = [];
  for (const entry of entries) {
    const lines = entry[section];
    for (let index = 0; index < lines.length; index += LINES - 1) blocks.push({ name: entry.name, lines: lines.slice(index, index + LINES - 1) });
  }
  return blocks;
}

function packBlocks(blocks){
  const masks = [];
  let current = null;
  for (const block of blocks) {
    const need = 1 + block.lines.length;
    if (!current || current.used + need > LINES) {
      current = { blocks: [], used: 0 };
      masks.push(current);
    }
    current.blocks.push(block);
    current.used += need;
  }
  return masks;
}

function slug(text){
  return plainText(text).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "Page";
}

function maskXml({ name, x, y, title, code, blocks }, sources, eol){
  const counters = { Text: 0, Variable: 0, Image: 0 };
  const fields = [];
  const field = (type, row, column, content, extra = "") => {
    counters[type] += 1;
    fields.push(`        <Field Type="${type}" Name="${type}_${counters[type]}" Row="${row}" Column="${column}" Content="${attr(content)}"${extra} />`);
  };
  const variable = (row, column, entry) => field("Variable", row, column, plcName(entry.variable, sources),
    ` Class="${attr(entry.class)}" Format="${attr(entry.format)}" Min="${entry.min}" Max="${entry.max}"`);
  field("Image", 0, 0, HEADER);
  field("Variable", 0, 0, "dummy", ` Class="CL_Move" Format="ib" Min="0" Max="1"`);
  field("Text", 0, 0, plainText(title).slice(0, COLUMNS - code.length - 1));
  field("Text", 0, COLUMNS - code.length, code);
  let row = 1;
  for (const block of blocks) {
    field("Text", row, 0, plainText(block.name).slice(0, COLUMNS) || "-");
    row += 1;
    for (const line of block.lines) {
      const unit = line.field.unit;
      const room = COLUMNS - line.field.width - unit.length - 1;
      const label = plainText(line.label).slice(0, Math.max(0, room));
      const column = label ? label.length + 1 : 0;
      if (label) field("Text", row, 0, label);
      variable(row, column, line.field);
      if (unit) field("Text", row, column + line.field.width, unit);
      row += 1;
    }
  }
  return [
    `    <Mask Name="${attr(name)}" Type="Normal" X="${x}" Y="${y}">`,
    "      <Fields>",
    ...fields,
    "      </Fields>",
    "      <KeyBindings />",
    "    </Mask>"
  ].join(eol);
}

function titleFields(title){
  const words = plainText(title).split(/\s+/).filter(Boolean);
  const lines = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= COLUMNS) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word.slice(0, COLUMNS));
  }
  const shown = lines.slice(0, 3);
  const first = shown.length === 1 ? 4 : 3;
  return shown.map((line, index) => `      <Field Type="Text" Name="${index ? `Text_${index + 4}` : "Text"}" Row="${first + index}" Column="${Math.floor((COLUMNS - line.length) / 2)}" Content="${attr(line)}" />`).join("\n");
}

function loopBlock(text, name){
  const open = new RegExp(`<Loop Name="${name}"[^>]*>`).exec(text);
  if (!open) return null;
  const close = text.indexOf("</Loop>", open.index);
  if (close < 0) return null;
  return { open, close, body: text.slice(open.index, close) };
}

function nextCode(body, letter){
  let highest = 0;
  for (const match of body.matchAll(/<Mask Name="([^"]*)"[\s\S]*?<\/Mask>/g)) {
    for (const code of match[0].matchAll(/Row="0" Column="(?:1[6-9]|2[01])" Content="([A-Za-z])(\d+)[a-z]?"/g)) {
      if (code[1].toUpperCase() === letter) highest = Math.max(highest, Number(code[2]));
    }
  }
  return highest + 1;
}

function nextY(body, loopY){
  let highest = loopY;
  for (const match of body.matchAll(/<Mask Name="[^"]*"[^>]*\bY="(\d+)"/g)) highest = Math.max(highest, Number(match[1]));
  return highest + 1;
}

export function buildMasks(pages, { sources = {}, title = "", template = null } = {}){
  const source = template ?? PGD1_TEMPLATE.replace("{{TITLE}}", titleFields(title || "Pathfinder"));
  const eol = /\r\n/.test(source) ? "\r\n" : "\n";
  let text = source.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  text = text.replace(new RegExp(`^[ \\t]*<Mask Name="${MARK}[^"]*"[\\s\\S]*?<\\/Mask>[ \\t]*\\n`, "gm"), "");
  const entries = pages.map((page) => ({ page: page.name, entries: pageEntries(page.shapes) }));
  const counts = { onoff: 0, set: 0, info: 0 };
  for (const loop of LOOPS) {
    let block = loopBlock(text, loop.name);
    if (!block) {
      const end = text.lastIndexOf("</Worksheet>");
      text = `${text.slice(0, end)}  <Loop Name="${loop.name}" Type="Normal" X="${loop.x}" Y="5">\n  </Loop>\n${text.slice(end)}`;
      block = loopBlock(text, loop.name);
    }
    const x = Number(/\bX="(\d+)"/.exec(block.open[0])?.[1] ?? loop.x);
    let y = nextY(block.body, Number(/\bY="(\d+)"/.exec(block.open[0])?.[1] ?? 5));
    let number = nextCode(block.body, loop.letter);
    const masks = [];
    for (const { page, entries: list } of entries) {
      for (const mask of packBlocks(blocksOf(list, loop.id))) {
        const code = `${loop.letter}${number}`;
        masks.push(maskXml({ name: `${MARK}${code}_${slug(page)}`, x, y, title: loop.title(page), code, blocks: mask.blocks }, sources, "\n"));
        number += 1;
        y += 1;
      }
    }
    counts[loop.id] = masks.length;
    if (!masks.length) continue;
    const lineStart = text.lastIndexOf("\n", block.close) + 1;
    text = `${text.slice(0, lineStart)}${masks.join("\n")}\n${text.slice(lineStart)}`;
  }
  return { text: `﻿${text.replace(/\n/g, eol)}`, counts };
}

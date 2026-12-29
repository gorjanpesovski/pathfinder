import { SLOT, PROTECTION_KINDS, PSU_PORTS, electricSize } from "@pathfinder/diagram/electric/symbols.js";
import { paperOf, pageLeft, pageIndex, location, noteText, noteWidth } from "@pathfinder/diagram/electric/sheet.js";
import { packPages, snapUp } from "./grid.js";
import { normalizeGroups } from "./rowGroups.js";
import { productOf, inrushFloor, productChecks } from "./loadProducts.js";

export const POLES = [
  { id: "1p", lines: 1, neutral: false },
  { id: "1p+N", lines: 1, neutral: true },
  { id: "3p", lines: 3, neutral: false },
  { id: "3p+N", lines: 3, neutral: true }
];

export const LOADS = [
  { id: "consumer", label: "Consumer", prefix: "-E", symbol: "", cosphi: 0.9 },
  { id: "heatPump", label: "Heat pump / compressor", prefix: "-E", symbol: "motor", cosphi: 0.8 },
  { id: "motor", label: "Motor / pump", prefix: "-M", symbol: "motor", cosphi: 0.8 },
  { id: "heater", label: "Heater", prefix: "-E", symbol: "heater", cosphi: 1 },
  { id: "socket", label: "Socket on DIN rail", prefix: "-SOC", cabinet: true, kind: "socket", cosphi: 1 },
  { id: "wallSocket", label: "Wall socket (with cable)", prefix: "-SOC", symbol: "socket", cosphi: 1 },
  { id: "light", label: "Lighting", prefix: "-E", symbol: "light", cosphi: 0.95 },
  { id: "valve3", label: "Valve / actuator 230 V 3-wire", prefix: "-Y", symbol: "", cosphi: 0.9, labels: ["1", "2", "3"], roles: ["L", "N", "Lp"] },
  { id: "psu", label: "PSU 24 V DC", prefix: "-T", cabinet: true, kind: "dc", cosphi: 0.9 },
  { id: "transformer", label: "Transformer 24 V AC", prefix: "-T", cabinet: true, kind: "ac", cosphi: 0.9 },
  { id: "none", label: "None · feeds others", prefix: "" }
];

export const LOAD_LIBRARY = [
  { id: "pump1", label: "Circulation pump 230 V", description: "OBTOČNA ČRPALKA", load: "motor", poles: "1p", power: "0,1", protection: "mcb", cable: "NHXMH-J 3x1,5mm2" },
  { id: "pump3", label: "Circulation pump 400 V", description: "OBTOČNA ČRPALKA", load: "motor", poles: "3p", power: "0,75", protection: "mpcb", cable: "NHXMH-J 4x1,5mm2" },
  { id: "convector", label: "Convector / fan coil 230 V", description: "KONVEKTOR", load: "motor", poles: "1p", power: "0,1", protection: "mcb", cable: "FLAME-JZ-H FRNC 3x1,5 mm2" },
  { id: "fan3", label: "AHU fan 400 V with VFD", description: "VENTILATOR", load: "motor", poles: "3p", power: "2,2", protection: "mcb", cable: "NHXCHX 4x2,5/2,5mm2" },
  { id: "blind", label: "Blind motor 230 V", description: "ŽALUZIJA", load: "motor", poles: "1p", power: "0,15", protection: "mcb", cable: "FLAME-JZ-H FRNC 4x1,5 mm2" },
  { id: "heater1", label: "Electric heater 2 kW 230 V", description: "ELEKTRIČNI GRELNIK", load: "heater", poles: "1p", power: "2", protection: "mcb", cable: "NHXMH-J 3x2,5mm2" },
  { id: "heater3", label: "Electric heater 6 kW 400 V", description: "ELEKTRIČNI GRELNIK", load: "heater", poles: "3p", power: "6", protection: "mcb", cable: "NHXMH-J 4x2,5mm2" },
  { id: "dhw", label: "DHW electric heater 3 kW", description: "ELEKTRIČNI GRELEC STV", load: "heater", poles: "1p+N", power: "3", protection: "rcbo", cable: "NHXMH-J 3x2,5mm2" },
  { id: "hp1", label: "Heat pump 230 V, 4 kW", description: "TOPLOTNA ČRPALKA", load: "heatPump", poles: "1p", power: "4", protection: "mcb", cable: "NHXMH-J 3x4mm2" },
  { id: "hp3", label: "Heat pump 400 V, 8 kW", description: "TOPLOTNA ČRPALKA", load: "heatPump", poles: "3p+N", power: "8", protection: "mcb", cable: "N2XH-J 5x4mm2" },
  { id: "socket", label: "Socket on DIN rail 230 V 16 A", description: "Vtičnica\nna DIN letvi", load: "socket", poles: "1p", power: "", protection: "mcb" },
  { id: "wallSocket", label: "Wall socket 230 V 16 A", description: "VTIČNICA", load: "wallSocket", poles: "1p+N", power: "3,5", protection: "rcbo", cable: "NHXMH-J 3x2,5mm2" },
  { id: "valve3", label: "Zone valve 230 V 3-wire (on a shared breaker)", description: "ZAPORNI VENTIL", load: "valve3", poles: "1p", power: "0,01", protection: "none", cable: "NHXMH-J 3x1,5mm2" },
  { id: "light", label: "Lighting circuit", description: "RAZSVETLJAVA", load: "light", poles: "1p", power: "0,5", protection: "mcb", cable: "NHXMH-J 3x1,5mm2" },
  { id: "psu25", label: "PSU 230 V AC / 24 V DC 2,5 A", description: "NAPAJALNIK 24 V DC", load: "psu", poles: "1p", power: "0,07", protection: "mcb", loadData: "230VAC/24VDC 2,5A" },
  { id: "psu5", label: "PSU 230 V AC / 24 V DC 5 A", description: "NAPAJALNIK 24 V DC", load: "psu", poles: "1p", power: "0,14", protection: "mcb", loadData: "230VAC/24VDC 5A" },
  { id: "trafo", label: "Transformer 230 / 24 V AC 100 VA", description: "TRANSFORMATOR 24 V AC", load: "transformer", poles: "1p", power: "0,1", protection: "mcb", loadData: "230VAC/24VAC 100VA" },
  { id: "panel3", label: "Sub-panel 400 V, 10 kW", description: "RAZDELILNIK", load: "consumer", poles: "3p+N", power: "10", protection: "mcb", cable: "N2XH-J 5x6mm2" }
];

export const SYSTEMS = [
  { id: "TN-S", label: "TN-S · separate N and PE throughout" },
  { id: "TN-C-S", label: "TN-C-S · PEN split into N and PE at the panel" },
  { id: "TN-C", label: "TN-C · combined PEN conductor" },
  { id: "TT", label: "TT · own earth electrode, RCDs required" },
  { id: "IT", label: "IT · isolated supply" }
];

export const CABLE_TYPES = [
  "NHXMH-J 3x1,5mm2", "NHXMH-J 3x2,5mm2", "NHXMH-J 3x4mm2", "NHXMH-J 4x1,5mm2", "NHXMH-J 4x2,5mm2", "NHXMH-J 5x1,5mm2", "NHXMH-J 5x2,5mm2", "NHXMH-J 5x4mm2", "NHXMH-J 5x6mm2", "NHXMH-J 5x10mm2",
  "N2XH-J 3x2,5mm2", "N2XH-J 5x2,5mm2", "N2XH-J 5x4mm2", "N2XH-J 5x6mm2", "N2XH-J 5x10mm2", "N2XH-J 5x16mm2",
  "FLAME-JZ-H FRNC 3x1,0 mm2", "FLAME-JZ-H FRNC 3x1,5 mm2", "FLAME-JZ-H FRNC 4x1,5 mm2", "FLAME-JZ-H FRNC 5x1,5 mm2",
  "NHXCHX 4x1,5/1,5mm2", "NHXCHX 4x2,5/2,5mm2",
  "J-H(St)H 2x2x0,8mm2", "J-H(St)H 3x2x0,8mm2", "J-H(St)H 4x2x0,8mm2", "J-H(St)H 6x2x0,8mm2"
];

export const SIZING_DEFAULTS = {
  voltage: 230,
  lineVoltage: 400,
  loading: 80,
  simultaneity: 100,
  characteristic: "C",
  sensitivity: "30mA",
  minimum: { feeder: 10, cabinet: 6, socket: 16, heatPump: 16, group: 10 },
  cosphi: { consumer: 0.9, heatPump: 0.8, motor: 0.8, heater: 1, socket: 1, wallSocket: 1, light: 0.95, psu: 0.9, transformer: 0.9 },
  mcbSizes: "6, 10, 13, 16, 20, 25, 32, 40, 50, 63",
  rcdSizes: "25, 40, 63, 80, 100",
  switchSizes: "20, 25, 32, 40, 63, 80, 100, 125"
};

export function sizingOf(power){
  const saved = power?.sizing ?? {};
  return {
    ...SIZING_DEFAULTS,
    ...saved,
    minimum: { ...SIZING_DEFAULTS.minimum, ...(saved.minimum ?? {}) },
    cosphi: { ...SIZING_DEFAULTS.cosphi, ...(saved.cosphi ?? {}) }
  };
}

function sizeList(text, fallback){
  const list = String(text ?? "").split(/[,;\s]+/).map((entry) => Number(entry.replace(",", "."))).filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  return list.length ? list : sizeList(fallback, "10");
}
const MPCB_RANGES = [[0.1, 0.16], [0.16, 0.25], [0.25, 0.4], [0.4, 0.63], [0.63, 1], [1, 1.6], [1.6, 2.5], [2.5, 4], [4, 6.3], [6, 10], [9, 14], [13, 18], [17, 23], [20, 25], [24, 32]];

export const PHASES = ["L1", "L2", "L3"];

export const SUPPLY_DEFAULTS = { phases: 3, system: "TN-S", tag: "-W.DOVOD", cable: "NHXMH-J 5x2,5mm2", description: "DOVOD", incoming: "-X0", strip: "-X1" };

export const COLUMNS = ["Tag", "Description", "Protection", "Rating", "Poles", "Phase", "Fed from", "Load", "Load tag", "Power kW", "Load data", "Cable", "Terminals", "Switched by", "LV protection", "Max current A", "Relay contact"];

const Y = { rails: 80, railStep: 20, top: [140, 160], bottom: [448, 464], group: 180, bus: 256, busStep: 12, nestedBus: 252, device: 300, contactGap: 76, cabinetRail: 260, cabinetGroup: 364, socketRail: 252, socketGroup: 352, neutral: 480, pe: 500, strip: 518, cable: 562, load: 608 };
const GRID = 20;
const LEAD = 60;
const QUALIFIED = new Set(["mcb", "mpcb", "rcbo"]);
const TAIL = 20;
/* Room between the frame and a feeder line for its arrow and page reference. */
export const RAIL_ROOM = 34;

function withPoles(rating, poles){
  const text = String(rating ?? "").trim();
  if (!poles || /\/\s*\d+\s*p(\+N)?\s*$/i.test(text)) return text;
  return [text, poles].filter(Boolean).join("/");
}

const WIRE_WIDTH = 1.5;
const RAIL_MEDIA = { L1: "l1", L2: "l2", L3: "l3" };

export function poleOf(id){
  return POLES.find((entry) => entry.id === id) ?? POLES[0];
}

export function loadOf(id){
  return LOADS.find((entry) => entry.id === id) ?? LOADS[0];
}

function uid(){
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function nextTag(rows, prefix){
  let top = 0;
  for (const row of rows) {
    for (const value of [row.tag, row.loadTag, lvProtection(row)?.tag]) {
      const match = String(value ?? "").match(new RegExp(`^${prefix}(\\d+)$`));
      if (match) top = Math.max(top, Number(match[1]));
    }
  }
  return `${prefix}${top + 1}`;
}

export function freeTag(tag, taken){
  const match = String(tag ?? "").match(/^(.*?)(\d+)$/);
  if (!match || !taken.has(tag)) return tag;
  let number = Number(match[2]) + 1;
  while (taken.has(`${match[1]}${number}`)) number += 1;
  return `${match[1]}${number}`;
}

export function takenTags(rows){
  return new Set([...rows.flatMap((row) => [row.tag, lvProtection(row)?.tag]), ...loadTags(rows).values()].filter(Boolean));
}

export function copyPowerRow(rows, values){
  const row = newPowerRow(rows, values);
  const taken = takenTags([...rows, { ...row, loadTag: "", lvProtection: "", load: "none" }]);
  row.loadTag = freeTag(row.loadTag, taken);
  row.relayContact = "";
  const lv = lvProtection(row);
  if (lv?.tag) row.lvProtection = [freeTag(lv.tag, taken.add(row.loadTag)), lv.rating].filter(Boolean).join(" ");
  return row;
}

/* Rows pasted from Excel: tab-separated, with a header row or in the order of COLUMNS. */
function tableCells(text){
  const rows = [[""]];
  let quoted = false;
  const source = String(text ?? "").replace(/\r\n?/g, "\n");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { row[row.length - 1] += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else row[row.length - 1] += char;
    } else if (char === '"' && row[row.length - 1] === "") quoted = true;
    else if (char === "\t") row.push("");
    else if (char === "\n") rows.push([""]);
    else row[row.length - 1] += char;
  }
  return rows.map((row) => row.map((value) => value.trim())).filter((row) => row.some(Boolean));
}

const COLUMN_KEYS = ["tag", "description", "protection", "rating", "poles", "phase", "from", "load", "loadTag", "power", "loadData", "cable", "strip", "switchedBy", "lvProtection", "maxCurrent", "relayContact"];
const HEADER_ALIASES = { "kw": "power", "max a": "maxCurrent" };

export function rowsFromTable(text, rows, phases = 3){
  const table = tableCells(text);
  if (!table.some((row) => row.length > 1)) return [];
  const plain = (value) => String(value ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const keyOf = (name) => HEADER_ALIASES[plain(name)] ?? COLUMN_KEYS[COLUMNS.findIndex((column) => plain(column) === plain(name))] ?? null;
  const header = table[0].filter(keyOf).length >= 2 ? table.shift().map(keyOf) : COLUMN_KEYS;
  const pick = (list, value, fallback) => list.find((entry) => plain(entry.id) === plain(value) || (entry.label && plain(entry.label) === plain(value)))?.id ?? fallback;
  const taken = takenTags(rows);
  const added = [];
  const idOf = new Map();
  for (const cells of table) {
    const values = {};
    header.forEach((key, index) => { if (key && cells[index]) values[key] = cells[index]; });
    if (!Object.keys(values).length) continue;
    const { tag = "", from = "", loadTag = "", ...rest } = values;
    const load = pick(LOADS, values.load, "consumer");
    const poles = pick(POLES, String(values.poles ?? "").replace(/\s+/g, ""), "1p");
    const single = phases === 1 || loadOf(load).cabinet;
    const row = newPowerRow([...rows, ...added], {
      ...rest,
      protection: pick([...PROTECTION_KINDS, { id: "none", label: "None" }], values.protection, "mcb"),
      poles: single ? poles.replace("3p", "1p") : poles,
      phase: PHASES.find((phase) => plain(phase) === plain(values.phase)) ?? "",
      load
    });
    if (tag) {
      if (!taken.has(tag)) row.tag = tag;
      if (!idOf.has(tag)) idOf.set(tag, row.id);
    }
    if (row.tag) taken.add(row.tag);
    row.loadTag = freeTag(loadTag, taken);
    if (row.loadTag) taken.add(row.loadTag);
    row.from = from;
    added.push(row);
  }
  let main = rows.some((row) => row.from === "supply");
  for (const row of added) {
    if (plain(row.from) === "supply" || plain(row.from) === "incoming supply") {
      row.from = main ? "" : "supply";
      main = true;
    } else row.from = idOf.get(row.from) ?? rows.find((other) => other.tag && other.tag === row.from)?.id ?? "";
  }
  return added;
}

export function newPowerRow(rows, values = {}){
  const protection = values.protection ?? "mcb";
  const prefix = protection === "switch" || protection === "mpcb" ? "-Q" : "-F";
  return {
    id: uid(),
    tag: values.protection === "none" ? "" : nextTag(rows, prefix),
    description: "",
    protection,
    rating: "",
    poles: "1p",
    phase: "",
    from: "",
    load: "consumer",
    loadTag: "",
    power: "",
    maxCurrent: "",
    loadData: "",
    cable: "",
    strip: "",
    switchedBy: "",
    relayContact: "",
    lvProtection: "",
    group: "",
    ...values
  };
}

export function emptyPower(){
  return { supply: { ...SUPPLY_DEFAULTS }, rows: [], groups: [], sizing: structuredClone(SIZING_DEFAULTS) };
}

export function normalizePower(data){
  const base = emptyPower();
  if (!data || typeof data !== "object") return base;
  const supply = { ...base.supply, ...(data.supply ?? {}) };
  supply.phases = supply.phases === 1 ? 1 : 3;
  /* The elements have their own terminal strip after the one of the supply: -X0, then -X1. */
  const first = String(supply.incoming ?? "").trim() || SUPPLY_DEFAULTS.incoming;
  const shared = (strip) => String(strip ?? "").trim() === first;
  if (shared(supply.strip)) supply.strip = freeTag(first, new Set([first]));
  const rows = Array.isArray(data.rows) ? data.rows.filter((row) => row && typeof row === "object").map((row) => newPowerRow([], { ...row, id: typeof row.id === "string" && row.id ? row.id : uid() })) : [];
  for (const row of rows) if (shared(row.strip)) row.strip = "";
  return { supply, rows, groups: normalizeGroups(data.groups, rows), sizing: sizingOf(data) };
}

function tableCell(value){
  const text = String(value ?? "");
  return /[\t\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function powerTable(rows){
  const tagOf = (id) => id === "supply" ? "supply" : rows.find((row) => row.id === id)?.tag ?? "";
  const body = rows.map((row) => [row.tag, row.description, row.protection, row.rating, row.poles, row.phase, tagOf(row.from), row.load, row.loadTag, row.power, row.loadData, row.cable, row.strip, row.switchedBy, row.lvProtection, row.maxCurrent, row.relayContact].map(tableCell).join("\t"));
  return [COLUMNS.join("\t"), ...body].join("\n");
}

export function productRow(rows, product, values = {}){
  return newPowerRow(rows, {
    description: product.description ?? "",
    protection: product.protection ?? "mcb",
    poles: product.poles ?? "1p",
    load: product.load ?? "motor",
    power: formatNumber(product.power?.max ?? 0, 3),
    loadData: product.model,
    cable: product.cable ?? "",
    ...values
  });
}

export function libraryRow(rows, entry, values = {}){
  return newPowerRow(rows, {
    description: entry.description,
    protection: entry.protection,
    poles: entry.poles,
    load: entry.load,
    power: entry.power,
    loadData: entry.loadData ?? "",
    cable: entry.cable ?? "",
    ...values
  });
}

function decimal(value){
  const number = Number(String(value ?? "").trim().replace(",", "."));
  return Number.isFinite(number) ? number : 0;
}

export function formatNumber(value, digits = 1){
  return (Math.round(value * 10 ** digits) / 10 ** digits).toString().replace(".", ",");
}

export function loadCurrent(row, sizing = SIZING_DEFAULTS){
  const given = decimal(row.maxCurrent);
  if (given) return given;
  const product = productOf(row.loadData);
  if (product?.current?.max) return product.current.max;
  const kw = decimal(row.power);
  if (!kw) return 0;
  const cosphi = Number(sizing.cosphi?.[row.load]) || loadOf(row.load).cosphi || 1;
  const voltage = Number(sizing.voltage) || 230;
  const lineVoltage = Number(sizing.lineVoltage) || 400;
  return poleOf(row.poles).lines === 3 ? kw * 1000 / (Math.sqrt(3) * lineVoltage * cosphi) : kw * 1000 / (voltage * cosphi);
}

export function ratingAmps(rating){
  const text = String(rating ?? "").replace(/,/g, ".");
  const range = text.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (range) return Number(range[2]);
  const first = text.match(/(\d+(?:\.\d+)?)/);
  return first ? Number(first[1]) : 0;
}

function sizeFor(kind, amps, floor, sizing){
  const need = Math.max(amps, floor);
  const pick = (text, fallback) => sizeList(text, fallback).find((size) => size >= need);
  const mcb = pick(sizing.mcbSizes, SIZING_DEFAULTS.mcbSizes);
  const curve = sizing.characteristic || "C";
  const sensitivity = sizing.sensitivity || "30mA";
  const rated = (size, text) => size ? text : "";
  if (kind === "fuse") return rated(mcb, `${mcb}A`);
  if (kind === "rcbo") return rated(mcb, `${curve}${mcb}/${sensitivity}`);
  if (kind === "rcd") {
    const rcd = pick(sizing.rcdSizes, SIZING_DEFAULTS.rcdSizes);
    return rated(rcd, `${rcd}A/${sensitivity}`);
  }
  if (kind === "switch") {
    const size = pick(sizing.switchSizes, SIZING_DEFAULTS.switchSizes);
    return rated(size, `${size}A`);
  }
  if (kind === "mpcb") {
    const range = amps ? MPCB_RANGES.find(([, top]) => top >= amps) : null;
    return range ? `${formatNumber(range[0], 2)}-${formatNumber(range[1], 2)}A` : "";
  }
  return rated(mcb, `${curve}${mcb}`);
}

function largestSize(kind, sizing){
  if (kind === "mpcb") return MPCB_RANGES[MPCB_RANGES.length - 1][1];
  if (kind === "rcd") return sizeList(sizing.rcdSizes, SIZING_DEFAULTS.rcdSizes).at(-1);
  if (kind === "switch") return sizeList(sizing.switchSizes, SIZING_DEFAULTS.switchSizes).at(-1);
  return sizeList(sizing.mcbSizes, SIZING_DEFAULTS.mcbSizes).at(-1);
}

function leavesOf(node){
  return node.children.length ? node.children.flatMap(leavesOf) : [node.row];
}

function rowPhases(units, lines){
  const phases = new Map();
  let turn = 0;
  const visit = (node, above) => {
    const { row } = node;
    if (poleOf(row.poles).lines === 3 || above.length === 1) phases.set(row.id, above);
    else phases.set(row.id, [above.includes(row.phase) ? row.phase : above[turn++ % above.length]]);
    node.children.forEach((child) => visit(child, phases.get(row.id)));
  };
  units.forEach((unit) => visit(unit, lines));
  return phases;
}

export function powerSizing(power){
  const { rows, supply } = power;
  const lines = supply.phases === 1 ? ["L1"] : PHASES;
  const { main, units } = powerTree(power);
  const phases = rowPhases(units, lines);
  const ratings = new Map();
  const currents = new Map();
  const oversize = new Map();
  const phaseLoad = (leaves) => Math.max(0, ...lines.map((phase) => leaves.reduce((sum, row) => phases.get(row.id).includes(phase) ? sum + (currents.get(row.id) ?? 0) : sum, 0)));
  const sizing = sizingOf(power);
  const loading = Math.min(1, Math.max(0.1, (Number(sizing.loading) || 100) / 100));
  const together = Math.min(1, Math.max(0.1, (Number(sizing.simultaneity) || 100) / 100));
  const minimum = sizing.minimum;
  const rate = (row, amps, floor) => {
    if (row.protection === "none") return "";
    if (row.rating) return row.rating;
    const need = row.protection === "mpcb" ? amps : amps / loading;
    const rating = sizeFor(row.protection, need, floor, sizing);
    if (!rating && (need || row.protection !== "mpcb")) oversize.set(row.id, { need: Math.max(need, row.protection === "mpcb" ? 0 : floor), largest: largestSize(row.protection, sizing) });
    return rating;
  };
  const floorOf = (row) => Math.max(baseFloor(row), row.protection === "mcb" || row.protection === "rcbo" ? inrushFloor(productOf(row.loadData), sizing.characteristic) : 0);
  const baseFloor = (row) => {
    const load = loadOf(row.load);
    if (load.kind === "socket") return Number(minimum.socket) || 0;
    if (load.id === "heatPump") return Number(minimum.heatPump) || 0;
    if (load.cabinet) return Number(minimum.cabinet) || 0;
    return Number(minimum.feeder) || 0;
  };
  const groupFloor = Number(minimum.group) || 0;
  for (const row of rows) currents.set(row.id, loadCurrent(row, sizing));
  const rateGroup = (row, leaves, below) => {
    const demand = phaseLoad(leaves) * together;
    const largest = Math.max(0, ...below.map((node) => ratingAmps(ratings.get(node.row.id))));
    currents.set(row.id, demand);
    ratings.set(row.id, rate(row, Math.max(demand, largest * loading), groupFloor));
  };
  const rateNode = (node) => {
    node.children.forEach(rateNode);
    if (node.children.length) rateGroup(node.row, leavesOf(node), node.children);
    else ratings.set(node.row.id, rate(node.row, currents.get(node.row.id), floorOf(node.row)));
  };
  units.forEach(rateNode);
  if (main) rateGroup(main, units.flatMap(leavesOf), units);
  return { ratings, currents, checks: checksOf(power, ratings, sizing, oversize) };
}

function checksOf(power, ratings, sizing, oversize){
  const checks = new Map();
  const add = (id, note) => checks.set(id, [...(checks.get(id) ?? []), note]);
  const curve = sizing.characteristic || "C";
  const limit = 0.3 * (decimal(String(sizing.sensitivity).replace(/ma/i, "")) || 30);
  const leakage = new Map();
  for (const [id, { need, largest }] of oversize) add(id, { level: "warn", text: `Needs ${formatNumber(need)} A, the largest size is ${formatNumber(largest)} A · left without a rating, type one or split the load` });
  for (const row of power.rows) {
    const product = productOf(row.loadData);
    if (!product) continue;
    const protector = [row, ...ancestors(power.rows, row)].find((entry) => entry.protection !== "none");
    const rcd = [row, ...ancestors(power.rows, row)].find((entry) => entry.protection === "rcd" || entry.protection === "rcbo");
    for (const note of productChecks(row, product, protector?.protection === "mcb" || protector?.protection === "rcbo" ? ratings.get(protector.id) : "", curve, Boolean(rcd))) add(row.id, note);
    if (rcd && product.leakage) leakage.set(rcd.id, (leakage.get(rcd.id) ?? 0) + product.leakage);
  }
  for (const [id, total] of leakage) {
    if (total > limit) add(id, { level: "warn", text: `Leakage ${formatNumber(total)} mA is over 30 % of ${sizing.sensitivity || "30mA"} · split the loads over more RCDs` });
  }
  return checks;
}

export function ancestors(rows, row){
  const chain = [];
  let current = rows.find((other) => other.id === row.from);
  while (current && !chain.includes(current)) {
    chain.push(current);
    current = rows.find((other) => other.id === current.from);
  }
  return chain;
}

export function loadTags(rows){
  const taken = new Set(rows.map((row) => row.loadTag).filter(Boolean));
  const counters = new Map();
  const tags = new Map();
  for (const row of rows) {
    const prefix = loadOf(row.load).prefix;
    if (row.loadTag || !prefix || row.load === "none") {
      if (row.loadTag) tags.set(row.id, row.loadTag);
      continue;
    }
    let number = counters.get(prefix) ?? 0;
    do number += 1; while (taken.has(`${prefix}${number}`));
    counters.set(prefix, number);
    tags.set(row.id, `${prefix}${number}`);
  }
  return tags;
}

/* A low-voltage breaker typed without a tag, e.g. just C6, takes the next free one. */
export function lvTags(rows){
  const tags = new Map();
  let next = Number(nextTag(rows, "-F").slice(2));
  for (const row of rows) {
    const lv = lvProtection(row);
    if (lv) tags.set(row.id, lv.tag || `-F${next++}`);
  }
  return tags;
}

export function loadRoles(row){
  const load = loadOf(row.load);
  if (load.roles) return load.roles;
  return loadTerminals(row).map((label) => label === "PE" || label === "N" ? label : "L");
}

export function loadTerminals(row){
  const pole = poleOf(row.poles);
  const load = loadOf(row.load);
  if (load.id === "none") return [];
  if (load.labels) return load.labels;
  if (load.cabinet || pole.lines === 1) return ["L", "N", "PE"];
  if (load.id === "motor") return ["U", "V", "W", "PE"];
  return pole.neutral ? ["L1", "L2", "L3", "N", "PE"] : ["L1", "L2", "L3", "PE"];
}

function devicePoles(row, lines = poleOf(row.poles).lines){
  return [...Array(lines).fill("L"), ...(poleOf(row.poles).neutral ? ["N"] : [])];
}

/* Width of the tag, rating and description next to a breaker. */
function textRoom(row, rating){
  const note = String(row.description ?? "").replace(/\s+/g, " ").trim();
  return Math.max(String(row.tag ?? "").length * 6.6, rating.length * 5, note.length * 4.4);
}

/* How far a page has to start to the right so that the text left of the breaker stays inside the frame. */
function labelShift(row, text){
  if (!row || !text) return GRID;
  const gap = QUALIFIED.has(row.protection) ? 34 : 14;
  return Math.max(GRID, snapUp(gap + text - LEAD));
}

function leafOffset(row){
  const load = loadOf(row.load);
  return load.cabinet && load.kind !== "dc" ? 60 : 0;
}

export function lvProtection(row){
  const load = loadOf(row.load);
  const text = String(row.lvProtection ?? "").trim();
  if (!text || !load.cabinet || load.kind === "socket") return null;
  const [first, ...rest] = text.split(/\s+/);
  return first.startsWith("-") ? { tag: first, rating: rest.join(" ") } : { tag: "", rating: text };
}

function leafWidth(row){
  const load = loadOf(row.load);
  if (load.cabinet) {
    const extra = lvProtection(row) ? 140 : 0;
    if (load.kind === "socket") return snapUp(leafOffset(row) + LEAD + 100);
    return snapUp((load.kind === "ac" ? leafOffset(row) + LEAD + 160 : LEAD + 280) + extra);
  }
  const slots = Math.max(loadTerminals(row).length, devicePoles(row).length);
  const box = Math.max(120, (loadTerminals(row).length + 1) * SLOT);
  const terminals = loadTerminals(row).length;
  const cableLabel = Math.max(String(row.cable || `NHXMH-J ${terminals}x1,5mm2`).length, String(row.loadTag || "-W.XXXX").length + 3) * 4.6;
  const cable = LEAD - SLOT + terminals * SLOT + 14 + cableLabel - (LEAD - 4);
  return snapUp(Math.max(LEAD + (slots + 1) * SLOT + TAIL, LEAD - SLOT + box + 20, cable));
}

export function powerTree(power){
  const { rows } = power;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const main = rows.find((row) => row.from === "supply") ?? null;
  const onRails = (row) => !row.from || row.from === "supply" || row.from === row.id || !byId.has(row.from) || byId.get(row.from) === main;
  const parentOf = (row) => row === main || onRails(row) || ancestors(rows, row).includes(row) ? null : byId.get(row.from);
  const nodeOf = (row) => ({ row, children: rows.filter((other) => parentOf(other) === row).flatMap(childNodes) });
  const childNodes = (row) => {
    const node = nodeOf(row);
    if (row.protection !== "none" || !node.children.length) return [node];
    return loadOf(row.load).id === "none" ? node.children : [{ row, children: [] }, ...node.children];
  };
  return { main, units: rows.filter((row) => row !== main && !parentOf(row)).map(nodeOf) };
}

export function isPowerShape(shape){
  return Boolean(shape.source?.power);
}

export function powerPageCount(shapes, paper = paperOf()){
  let last = -1;
  for (const shape of shapes) {
    if (!isPowerShape(shape)) continue;
    if (shape.kind === "equipment") last = Math.max(last, pageIndex(shape.x + shape.width / 2, paper));
  }
  return last + 1;
}

export function drawPower(power, nextId, paper = paperOf(), contacts = new Map()){
  const { supply } = power;
  const lines = supply.phases === 1 ? ["L1"] : PHASES;
  const { main, units } = powerTree(power);
  const { ratings } = powerSizing(power);
  const tags = loadTags(power.rows);
  const lowVoltage = lvTags(power.rows);
  const label = (row, poles = row.poles) => withPoles(ratings.get(row.id), poles);
  const shapes = [];
  const source = { power: true, sheet: "NAPAJANJE" };
  let owner = null;
  const phases = rowPhases(units, lines);
  const terminalCount = new Map();
  const oneLine = (text) => String(text ?? "").split("\n").map((part) => part.trim()).filter(Boolean).join(" ");
  const conductorMedium = (label) => label === "N" ? "neutral" : label === "PE" ? "earth" : "wire";

  const element = (type, x, y, name, params) => {
    const shape = { id: nextId(), kind: "equipment", type, x, y, ...electricSize(type, params), name, params, source: owner ? { ...source, row: owner } : source };
    shapes.push(shape);
    return shape;
  };
  const feeder = (from, to, medium) => Object.assign(pipe(from, to, medium), { feeder: true });
  const pipe = (from, to, medium) => {
    const shape = { id: nextId(), kind: "pipe", from, to, points: [], medium, width: WIRE_WIDTH, source };
    shapes.push(shape);
    return shape;
  };
  const wire = (from, to, medium = "wire") => pipe(from, to, medium);
  const note = (description, device, width = noteWidth(description, device.width)) => {
    const shape = noteText(description, device.x, device.y + device.height + 8, width, nextId(), owner ? { ...source, row: owner } : source, paper.frame.bottom - 2);
    if (shape) shapes.push(shape);
  };
  const port = (shape, side, slot) => ({ id: shape.id, side, offset: (slot + 1) * SLOT });
  const tap = (rail, x) => ({ pipe: rail.id, x, y: rail.from.y });
  const neutralIn = (rails, device, slot, side) => {
    const x = device.x + (slot + 1) * SLOT;
    const y = device.y - 10;
    const shape = wire(tap(rails.N, side), port(device, "top", slot), "neutral");
    shape.points = [{ x: side, y }, { x, y }];
  };

  const pages = [];
  const extras = { sp: false, dc: false };
  const EXTRA = {
    sp: [["SP", Y.top[0], "sp"], ["SN", Y.bottom[1], "sn"]],
    dc: [["DC+", Y.top[1], "dcPlus"], ["DC-", Y.bottom[0], "dcMinus"]]
  };
  const addExtra = (target, kind, starts = null) => {
    for (const [key, y, medium] of EXTRA[kind]) {
      const start = starts?.[key] ?? target.from;
      const rail = target.rails[key];
      if (!rail) {
        target.rails[key] = feeder({ x: start, y }, { x: target.to, y }, medium);
        if (starts) target.rails[key].railEnds = [1];
      } else if (start < rail.from.x) rail.from = { ...rail.from, x: start };
    }
  };
  const needExtra = (target, kind, starts) => {
    const fresh = !extras[kind];
    extras[kind] = true;
    addExtra(target, kind, starts);
    if (fresh) pages.filter((entry) => entry.index > target.index).forEach((entry) => addExtra(entry, kind));
  };
  const firstColumn = (index) => snapUp(pageLeft(index, paper) + paper.frame.left + 4);
  const openPage = () => {
    const index = pages.length;
    const left = pageLeft(index, paper);
    const from = left + paper.frame.left + RAIL_ROOM;
    const to = left + paper.frame.right - RAIL_ROOM;
    const rails = {};
    lines.forEach((phase, position) => {
      const y = Y.rails + position * Y.railStep;
      rails[phase] = feeder({ x: from, y }, { x: to, y }, RAIL_MEDIA[phase]);
    });
    rails.N = feeder({ x: from, y: Y.neutral }, { x: to, y: Y.neutral }, "neutral");
    rails.PE = feeder({ x: from, y: Y.pe }, { x: to, y: Y.pe }, "earth");
    const created = { index, rails, from, to };
    pages.push(created);
    for (const kind of Object.keys(extras)) if (extras[kind]) addExtra(created, kind);
    return created;
  };
  let page = openPage();
  const supplyTerminals = [...lines, "N", "PE"];
  const laneCount = (row) => devicePoles(row).length;
  const labelRoom = (row) => {
    const start = row.protection === "mcb" || row.protection === "fuse" ? 24 : 80;
    return start + textRoom(row, label(row));
  };
  const riserRoom = (row, before = null) => 60 + laneCount(row) * SLOT + (before ? snapUp(Math.min(160, Math.max(0, labelRoom(before) - 100))) : 0);
  /* The supply has the first page to itself. From the second page on every group header and every load takes one column, in drawing order. */
  const supplyItem = () => {
    const cableLabel = Math.max(String(supply.cable ?? "").length * 4.4, String(supply.tag ?? "").length * 6.6);
    const text = main ? textRoom(main, label(main, `${lines.length}p${poleOf(main.poles).neutral ? "+N" : ""}`)) : 0;
    return { need: snapUp(Math.max(200, LEAD + supplyTerminals.length * SLOT + cableLabel - 40)), upper: LEAD + (supplyTerminals.length + 1) * SLOT, first: labelShift(main, text) };
  };
  const leafItem = (row, join = false) => {
    const text = row.protection === "none" ? 0 : textRoom({ ...row, description: loadOf(row.load).id === "none" ? row.description : "" }, label(row));
    const shift = labelShift(row, text);
    const need = leafWidth(row) - leafOffset(row);
    const upper = loadOf(row.load).cabinet ? need : LEAD + (Math.max(loadTerminals(row).length, devicePoles(row).length) + 1) * SLOT;
    return { need, upper, before: Math.max(leafOffset(row), shift > GRID ? shift : 0), first: Math.max(leafOffset(row), shift), join };
  };
  const itemsOf = (node, parent = null, previous = null) => {
    if (!node.children.length) return [leafItem(node.row, Boolean(previous))];
    const lanes = laneCount(node.row);
    const header = {
      need: snapUp(LEAD + lanes * SLOT),
      before: previous ? riserRoom(node.row, previous) : parent ? Math.max(0, lanes * SLOT - 40) : 0,
      first: parent ? riserRoom(node.row) : GRID,
      join: Boolean(previous)
    };
    return [header, ...node.children.flatMap((child, index) => itemsOf(child, node.row, index ? null : node.row))];
  };
  const span = paper.frame.right - 30 - snapUp(paper.frame.left + 4);
  const places = [
    ...packPages([supplyItem()], span),
    ...packPages(units.flatMap((unit) => itemsOf(unit)), span).map((entry) => ({ ...entry, page: entry.page + 1 }))
  ];
  const place = () => {
    const next = places.shift();
    while (pages.length <= next.page) page = openPage();
    return { x0: firstColumn(next.page) + next.x, width: next.width };
  };
  const slotX = (x0, slot) => x0 + LEAD + slot * SLOT;

  const { x0: supplyX } = place();
  const rails = page.rails;
  let mainDevice = null;
  if (main) {
    owner = main.id;
    mainDevice = element("protection", supplyX + LEAD - SLOT, Y.group, main.tag, { kind: main.protection, poles: devicePoles(main, lines.length), rating: label(main, `${lines.length}p${poleOf(main.poles).neutral ? "+N" : ""}`), note: oneLine(main.description) });
    lines.forEach((phase, index) => wire(tap(rails[phase], slotX(supplyX, index)), port(mainDevice, "top", index)));
    if (poleOf(main.poles).neutral) neutralIn(rails, mainDevice, lines.length, slotX(supplyX, lines.length) + SLOT);
  }
  owner = "supply";
  const incoming = element("terminalStrip", supplyX + LEAD - SLOT, Y.strip, supply.incoming || "-X0", { terminals: supplyTerminals });
  const supplyCable = element("cable", supplyX + LEAD - SLOT, Y.cable, supply.tag, { conductors: supplyTerminals.map((_, index) => String(index + 1)), cableType: supply.cable });
  const supplyShape = element("supply", supplyX + LEAD - SLOT, Y.load, "", { terminals: supplyTerminals, description: supply.description });
  supplyTerminals.forEach((conductor, index) => {
    const x = slotX(supplyX, index);
    const medium = conductorMedium(conductor);
    let from;
    if (conductor === "PE") from = tap(rails.PE, x);
    else if (conductor === "N") from = mainDevice && poleOf(main.poles).neutral ? port(mainDevice, "bottom", lines.length) : tap(rails.N, x);
    else from = mainDevice ? port(mainDevice, "bottom", index) : tap(rails[conductor], x);
    wire(from, port(incoming, "top", index), medium);
    wire(port(incoming, "bottom", index), port(supplyCable, "top", index), medium);
    wire(port(supplyCable, "bottom", index), port(supplyShape, "top", index), medium);
  });

  owner = null;

  const railSource = (row, rails) => {
    const pole = poleOf(row.poles);
    const phase = pole.lines === 1 ? phases.get(row.id)[0] : null;
    return {
      line: (index, x) => tap(rails[pole.lines === 1 ? phase : lines[index] ?? lines[0]], x),
      neutral: (x) => tap(rails.N, x),
      rails
    };
  };

  const drawLeaf = (row, { x0, width }, from, target, top) => {
    owner = row.id;
    const rails = target.rails;
    const nested = top !== Y.group;
    const pole = poleOf(row.poles);
    const load = loadOf(row.load);
    const ex = x0 + LEAD - SLOT;
    const direct = row.protection === "none";
    const device = direct ? null : element("protection", ex, top, row.tag, { kind: row.protection, poles: devicePoles(row), rating: label(row), note: load.id === "none" ? oneLine(row.description) : "" });
    if (device) {
      for (let index = 0; index < pole.lines; index += 1) wire(from.line(index, slotX(x0, index)), port(device, "top", index));
      if (pole.neutral && from.rails) neutralIn(from.rails, device, pole.lines, slotX(x0, pole.lines) + SLOT);
      else if (pole.neutral) wire(from.neutral(slotX(x0, pole.lines)), port(device, "top", pole.lines), "neutral");
    }
    if (load.id === "none") return;
    const loadTag = tags.get(row.id) ?? "";
    const terminals = loadTerminals(row);
    const roles = loadRoles(row);
    const protectedLine = (index) => device ? port(device, "bottom", Math.min(index, pole.lines - 1)) : from.line(Math.min(index, pole.lines - 1), slotX(x0, index));
    let lineOut = protectedLine;
    const switched = String(row.switchedBy ?? "").trim();
    if (switched && !load.cabinet) {
      const contact = element("protection", ex, device ? top + Y.contactGap : top, switched, { kind: "contact", poles: Array(pole.lines).fill("L"), rating: "", note: "", ...(contacts.has(row.id) ? { index: contacts.get(row.id).number } : {}) });
      for (let index = 0; index < pole.lines; index += 1) wire(protectedLine(index), port(contact, "top", index));
      lineOut = (index) => port(contact, "bottom", Math.min(index, pole.lines - 1));
    }
    const neutralOut = (x) => device && pole.neutral ? port(device, "bottom", pole.lines) : from.neutral(x);
    const sourceOf = (role, index) => {
      if (role === "PE") return tap(rails.PE, slotX(x0, index));
      if (role === "N") return neutralOut(slotX(x0, index));
      if (role === "Lp") return device ? port(device, "bottom", 0) : from.line(0, slotX(x0, index));
      return lineOut(index);
    };
    if (load.cabinet) {
      const a = slotX(x0, 0);
      let unit = null;
      const sideIn = (side, offset) => ({ id: unit.id, side, offset });
      if (load.kind === "socket") {
        const ports = PSU_PORTS.socket;
        unit = element("psu", a - ports.line, nested ? Y.socketGroup : Y.socketRail, loadTag, { kind: "socket", terminals, rating: "", description: row.description });
        wire(lineOut(0), sideIn("top", ports.line));
        wire(neutralOut(a), sideIn("bottom", ports.neutral), "neutral");
        wire(tap(rails.PE, a - ports.line + ports.earth), sideIn("bottom", ports.earth), "earth");
        unit.source = { ...source, row: row.id };
        return;
      }
      const ac = load.kind === "ac";
      const rating = row.loadData || (ac ? "230V/24V, 100VA" : "230V/24VDC");
      const level = nested ? Y.cabinetGroup : Y.cabinetRail;
      if (ac) {
        const ports = PSU_PORTS.ac;
        unit = element("psu", a - ports.line, level, loadTag, { kind: "ac", terminals, rating });
        wire(lineOut(0), sideIn("top", ports.line));
        wire(neutralOut(a), sideIn("bottom", ports.neutral), "neutral");
        wire(tap(rails.PE, a - ports.line + ports.earth), sideIn("bottom", ports.earth), "earth");
      } else {
        const ports = PSU_PORTS.dc;
        unit = element("psu", a + 3 * SLOT, level, loadTag, { kind: "dc", terminals, rating });
        wire(lineOut(0), sideIn("left", ports.inputs[0]));
        wire(neutralOut(a + SLOT), sideIn("left", ports.inputs[1]), "neutral");
        wire(tap(rails.PE, a + 2 * SLOT), sideIn("left", ports.inputs[2]), "earth");
      }
      const outputs = ac ? PSU_PORTS.ac.outputs : PSU_PORTS.dc.outputs;
      const [upper, lower] = ac ? ["SP", "SN"] : ["DC+", "DC-"];
      const kind = ac ? "sp" : "dc";
      const right = unit.x + unit.width;
      const lv = lvProtection(row);
      if (lv) {
        const breaker = element("protection", right + 3 * SLOT, unit.y - 70, lowVoltage.get(row.id), { kind: "mcb", poles: ["L", "L"], rating: withPoles(lv.rating || "C6", "2p"), note: "" });
        breaker.source = { ...breaker.source, lv: true };
        const first = right + 4 * SLOT;
        const second = right + 5 * SLOT;
        needExtra(target, kind, { [upper]: first, [lower]: second + SLOT });
        wire(sideIn("right", outputs[0]), port(breaker, "bottom", 0));
        wire(sideIn("right", outputs[1]), port(breaker, "bottom", 1));
        wire(port(breaker, "top", 0), tap(rails[upper], first));
        wire(port(breaker, "top", 1), tap(rails[lower], second + SLOT));
      } else {
        needExtra(target, kind, { [upper]: right + SLOT, [lower]: right + 2 * SLOT });
        wire(sideIn("right", outputs[0]), tap(rails[upper], right + SLOT));
        wire(sideIn("right", outputs[1]), tap(rails[lower], right + 2 * SLOT));
      }
      unit.source = { ...source, row: row.id };
      return;
    }
    const stripName = row.strip || supply.strip || "-X1";
    const numbers = roles.map((label) => {
      if (label === "PE" || label === "N") return label;
      terminalCount.set(stripName, (terminalCount.get(stripName) ?? 0) + 1);
      return String(terminalCount.get(stripName));
    });
    const strip = element("terminalStrip", ex, Y.strip, stripName, { terminals: numbers });
    const conductors = terminals.map((_, index) => String(index + 1));
    const cableType = row.cable || `NHXMH-J ${terminals.length}x1,5mm2`;
    const cable = element("cable", ex, Y.cable, loadTag ? `-W.${loadTag.replace(/^-/, "")}` : `-W.${row.tag.replace(/^-/, "")}`, { conductors, cableType });
    const device2 = element("fieldDevice", ex, Y.load, loadTag, { terminals, model: row.loadData, description: "", symbol: load.symbol });
    device2.source = { ...source, row: row.id };
    note(row.description, device2, Math.max(device2.width, Math.min(x0 + width - 12, target.to) - device2.x));
    roles.forEach((role, index) => {
      const medium = conductorMedium(role);
      wire(sourceOf(role, index), port(strip, "top", index), medium);
      wire(port(strip, "bottom", index), port(cable, "top", index), medium);
      wire(port(cable, "bottom", index), port(device2, "top", index), medium);
    });
  };

  const lanesBelow = (node) => node.children.length ? laneCount(node.row) + Math.max(...node.children.map(lanesBelow)) : 0;

  const newSegment = (level, start) => level.segments.push({ page, start, taps: Array.from({ length: level.count }, () => []) });
  const syncPage = (level) => {
    for (let current = level; current; current = current.parent) if (current.segments.at(-1).page !== page) newSegment(current, false);
  };
  const tapLane = (level, lane, x) => level.segments.at(-1).taps[lane].push(x);
  const laneOf = (level, row, index) => {
    if (level.pole.lines === 1) return 0;
    if (poleOf(row.poles).lines === 1) return Math.max(0, level.phases.indexOf(phases.get(row.id)[0]));
    return Math.min(index, level.pole.lines - 1);
  };

  const planLeaf = (row, level) => {
    const spot = place();
    const at = spot.x0;
    syncPage(level);
    const pole = poleOf(row.poles);
    const roles = loadRoles(row);
    const load = loadOf(row.load);
    for (let index = 0; index < pole.lines; index += 1) tapLane(level, laneOf(level, row, index), slotX(at, index));
    if (row.protection === "none") roles.forEach((role, index) => { if (role === "Lp") tapLane(level, laneOf(level, row, 0), slotX(at, index)); });
    const neutralSlot = pole.neutral ? pole.lines : roles.indexOf("N");
    if (level.neutral && neutralSlot >= 0) tapLane(level.neutral, level.neutral.pole.lines, load.cabinet ? slotX(at, 0) + (load.kind === "dc" ? SLOT : 0) : slotX(at, neutralSlot));
    return { row, spot, page };
  };

  const planGroup = (node, parent, lanes) => {
    const { row } = node;
    const { x0 } = place();
    const pole = poleOf(row.poles);
    const count = laneCount(row);
    const level = { row, parent, pole, count, x0, page, phases: phases.get(row.id), offset: parent ? parent.offset + parent.count : 0, lanes, segments: [], buses: [], plans: [] };
    level.neutral = pole.neutral ? level : parent?.neutral ?? null;
    level.riser = (index) => slotX(x0, 0) - (index + 2) * SLOT;
    if (parent) {
      syncPage(parent);
      for (let index = 0; index < pole.lines; index += 1) tapLane(parent, laneOf(parent, row, index), level.riser(index));
      if (pole.neutral && parent.neutral) tapLane(parent.neutral, parent.neutral.pole.lines, level.riser(pole.lines));
    }
    newSegment(level, true);
    level.segments[0].taps.forEach((list, index) => list.push(slotX(x0, index)));
    level.plans = node.children.map((child) => child.children.length ? planGroup(child, level, lanes) : planLeaf(child.row, level));
    return level;
  };

  const drawBuses = (level, device) => {
    const step = level.lanes.nested ? Math.min(Y.busStep, Math.floor(42 / (level.lanes.total - 1))) : Y.busStep;
    const top = level.lanes.nested ? Y.nestedBus : Y.bus;
    const lastUsed = level.segments.findLastIndex((part) => part.taps.some((xs) => xs.length));
    const parts = level.segments.slice(0, lastUsed + 1);
    level.buses = parts.map((part, number) => {
      const drawn = part.taps.map((xs, index) => {
        const continued = parts.slice(number + 1).some((later) => later.taps[index].length);
        if (!xs.length && !continued) return null;
        const y = top + (level.offset + level.count - 1 - index) * step;
        const start = part.start ? Math.min(...xs) : part.page.from;
        const end = continued ? part.page.to : Math.max(...xs);
        if (end - start < 1) return null;
        const isNeutral = index >= level.pole.lines;
        const phase = level.phases[index] ?? level.phases[0];
        const bus = pipe({ x: start, y }, { x: end, y }, isNeutral ? "neutral" : part.start ? "wire" : RAIL_MEDIA[phase]);
        bus.railEnds = part.start || level.lanes.nested ? [] : [0];
        bus.railSize = 8;
        bus.railRefs = [part.start ? "" : location(parts[number - 1].page.to, paper), continued ? location(parts[number + 1].page.from, paper) : ""];
        bus.refSize = 8;
        /* Lines closer together than the text share the reference of their neighbour. */
        const labelled = level.lanes.labelled.get(part.page) ?? [];
        bus.refHidden = labelled.some((other) => Math.abs(other - y) < 9);
        if (!bus.refHidden && bus.railRefs.some(Boolean)) level.lanes.labelled.set(part.page, [...labelled, y]);
        if (part.start) wire(port(device, "bottom", index), tap(bus, slotX(level.x0, index)), isNeutral ? "neutral" : "wire");
        return bus;
      });
      if (level.lanes.nested && !part.start) {
        const names = drawn.map((bus, index) => bus && (index < level.pole.lines ? level.phases[index] ?? level.phases[0] : "N")).filter(Boolean).reverse();
        if (names.length) level.lanes.marks.set(part.page, [...(level.lanes.marks.get(part.page) ?? []), `${level.row.tag}: ${names.join(" ")}`]);
      }
      return drawn;
    });
    level.device = device;
  };
  const fromLane = (level, onPage, lane, x) => {
    const bus = level.buses[level.segments.findIndex((part) => part.page === onPage)]?.[lane];
    return bus ? tap(bus, x) : port(level.device, "bottom", lane);
  };
  const neutralFrom = (level, onPage, x) => level?.neutral ? fromLane(level.neutral, onPage, level.neutral.pole.lines, x) : tap(onPage.rails.N, x);

  const drawGroup = (level) => {
    const { row, parent, pole, x0 } = level;
    const onPage = level.page;
    owner = row.id;
    const device = element("protection", x0 + LEAD - SLOT, Y.group, row.tag, { kind: row.protection, poles: devicePoles(row), rating: label(row), note: oneLine(row.description), labels: "right" });
    if (parent) {
      devicePoles(row).forEach((role, index) => {
        const x = level.riser(index);
        const y = Y.group - 5 - index * 4;
        const from = role === "N" ? neutralFrom(parent, onPage, x) : fromLane(parent, onPage, laneOf(parent, row, index), x);
        const feed = wire(from, port(device, "top", index), role === "N" ? "neutral" : "wire");
        feed.points = [{ x, y }, { x: slotX(x0, index), y }];
      });
    } else {
      for (let index = 0; index < pole.lines; index += 1) wire(tap(onPage.rails[level.phases[index] ?? level.phases[0]], slotX(x0, index)), port(device, "top", index));
      if (pole.neutral) neutralIn(onPage.rails, device, pole.lines, slotX(x0, 0) - SLOT);
    }
    drawBuses(level, device);
    for (const plan of level.plans) {
      if (plan.plans) drawGroup(plan);
      else drawLeaf(plan.row, plan.spot, {
        line: (index, x) => fromLane(level, plan.page, laneOf(level, plan.row, index), x),
        neutral: (x) => neutralFrom(level, plan.page, x),
        rails: level.neutral ? null : plan.page.rails
      }, plan.page, Y.device);
    }
  };

  for (const unit of units) {
    if (unit.children.length) {
      const lanes = { total: lanesBelow(unit), nested: unit.children.some((child) => child.children.length), marks: new Map(), labelled: new Map() };
      drawGroup(planGroup(unit, null, lanes));
      for (const [onPage, marks] of lanes.marks) {
        /* One line per group, stacked above the buses, so the text stays left of the first riser. */
        const text = marks.join("\n");
        const mark = noteText(text, onPage.from, Y.nestedBus - 1 - marks.length * 15, noteWidth(text, 400), nextId(), source);
        shapes.push(mark);
      }
      continue;
    }
    const spot = place();
    drawLeaf(unit.row, spot, railSource(unit.row, page.rails), page, Y.group);
  }
  return { shapes, pages: pages.length, terminals: terminalCount };
}

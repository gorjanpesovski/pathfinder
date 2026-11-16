import { HYDRONIC_ELEMENTS, METER_MEASURES } from "./elements.js";
import { readoutRows } from "./readout.js";
import { TANK_PROBES, hasTankProbes } from "./tank.js";

const NAME = /^[A-Za-z_](?:[\w.]|\[\d+\])*$/;

export function variableName(name){
  return String(name ?? "").trim().replace(/^\.+|\.+$/g, "").replace(/\./g, "_");
}

export function nodePath(prefix, name){
  const clean = variableName(name);
  if (!clean) return null;
  const root = String(prefix ?? "").trim().replace(/^\.+|\.+$/g, "");
  return root ? `${root}.${clean}` : clean;
}

export const SWITCH_TYPES = ["pump", "valve", "controlValve", "threeWayValve", "energyValve", "heatPump", "boiler", "electricHeater", "generic"];

export const SWITCH_MODES = [
  { id: "onoff", label: "Off / On" },
  { id: "auto", label: "Off / On / Auto / Schedule" }
];

function rawVariableNames(text){
  const rows = String(text ?? "").split(/\r?\n/).map((line) => line.split("\t").map((cell) => cell.trim()));
  const tableRow = (cells) => cells.length >= 3 && /^\d+$/.test(cells[1]) && NAME.test(cells[2]);
  const tabled = rows.some(tableRow);
  const raws = [];
  for (const cells of rows) {
    const raw = tabled ? (tableRow(cells) ? cells[2] : null) : (cells.filter(Boolean).length === 1 ? cells.find(Boolean) : null);
    if (raw && NAME.test(raw) && variableName(raw)) raws.push(raw.replace(/^\.+|\.+$/g, ""));
  }
  return raws;
}

export function parseVariableNames(text){
  return [...new Set(rawVariableNames(text).map(variableName))];
}

export function parseVariableSources(text){
  return Object.fromEntries(rawVariableNames(text).filter((raw) => raw.includes(".")).map((raw) => [variableName(raw), raw]));
}

function switchSlot(target){
  if (!SWITCH_TYPES.includes(target.type)) return [];
  return [{ key: "switch", label: "Switch (pGD1)", value: target.switchVariable ?? "", choices: SWITCH_MODES, choice: target.switchMode ?? SWITCH_MODES[0].id }];
}

export function setSwitchMode(target, mode){
  if (mode === SWITCH_MODES[0].id) delete target.switchMode;
  else target.switchMode = mode;
}

function rowLabel(row){
  if (row.kind === "setpoint") return "Setpoint";
  if (row.kind === "value") return "Value";
  return METER_MEASURES.find((measure) => measure.id === row.kind)?.name ?? row.kind;
}

export function elementSlots(element){
  const addresses = HYDRONIC_ELEMENTS[element.type]?.addresses;
  const slots = addresses
    ? addresses.map((address) => ({ key: `address:${address.id}`, label: address.label, value: element.addressVariables?.[address.id] ?? "" }))
    : [{ key: "self", label: HYDRONIC_ELEMENTS[element.type]?.label ?? "Element", value: element.variable ?? "" }];
  if (hasTankProbes(element)) {
    for (const probe of TANK_PROBES) {
      if (element.probes?.[probe.id]) slots.push({ key: `probe:${probe.id}`, label: `${probe.label} probe`, value: element.probeVariables?.[probe.id] ?? "" });
    }
  }
  return [...slots, ...switchSlot(element)];
}

export function fittingSlots(fitting){
  const slots = [{ key: "self", label: HYDRONIC_ELEMENTS[fitting.type]?.label ?? "Element", value: fitting.variable ?? "" }];
  for (const row of readoutRows(fitting)) slots.push({ key: `readout:${row.kind}`, label: `${rowLabel(row)} box`, value: fitting.readoutVariables?.[row.kind] ?? "" });
  return [...slots, ...switchSlot(fitting)];
}

export function setSlot(target, key, value){
  const name = variableName(value);
  const [kind, id] = key.split(":");
  if (kind === "switch") {
    const raw = String(value ?? "").trim().replace(/^\.+|\.+$/g, "");
    if (raw) target.switchVariable = raw;
    else delete target.switchVariable;
    return;
  }
  if (kind === "self") {
    if (name) target.variable = name;
    else delete target.variable;
    return;
  }
  const field = kind === "probe" ? "probeVariables" : kind === "address" ? "addressVariables" : "readoutVariables";
  const next = { ...(target[field] ?? {}) };
  if (name) next[id] = name;
  else delete next[id];
  if (Object.keys(next).length) target[field] = next;
  else delete target[field];
}

export function variableUsage(shapes){
  const usage = new Map();
  const add = (raw, where) => {
    const name = variableName(raw);
    if (!name) return;
    if (!usage.has(name)) usage.set(name, []);
    usage.get(name).push(where);
  };
  for (const shape of shapes) {
    if (shape.kind === "equipment") {
      const label = shape.name || HYDRONIC_ELEMENTS[shape.type]?.label || "Element";
      add(shape.variable, label);
      for (const [probe, name] of Object.entries(shape.probeVariables ?? {})) add(name, `${label} · ${probe} probe`);
      for (const [address, name] of Object.entries(shape.addressVariables ?? {})) add(name, `${label} · ${address}`);
      add(shape.switchVariable, `${label} · switch`);
    }
    if (shape.kind === "pipe") {
      for (const fitting of shape.fittings ?? []) {
        const label = fitting.name || HYDRONIC_ELEMENTS[fitting.type]?.label || "Element";
        add(fitting.variable, label);
        for (const [row, name] of Object.entries(fitting.readoutVariables ?? {})) add(name, `${label} · ${row}`);
        add(fitting.switchVariable, `${label} · switch`);
      }
    }
  }
  return usage;
}

export function carryLinks(fittings, previous){
  return fittings.map((fitting) => {
    if (!fitting.auto) return fitting;
    const old = previous.find((entry) => entry.auto && entry.type === fitting.type && (entry.meter ?? null) === (fitting.meter ?? null));
    if (!old || (!old.variable && !old.readoutVariables)) return fitting;
    return { ...fitting, ...(old.variable ? { variable: old.variable } : {}), ...(old.readoutVariables ? { readoutVariables: old.readoutVariables } : {}) };
  });
}

import { HYDRONIC_ELEMENTS } from "./elements.js";
import { computeRoutes, fittingRotation, fittingSpot, valvePorts } from "./route.js";

export const FLOW_KINDS = { pump: "pump", controlValve: "valve", energyValve: "valve", threeWayValve: "threeWay" };

export const VALVE_POSITIONS = [
  { id: "AB_A", label: "AB–A", fallback: "true" },
  { id: "AB_B", label: "AB–B", fallback: "false" },
  { id: "A_B", label: "A–B", fallback: "" }
];

const PORT_NAMES = ["B", "AB", "A"];
const PORT_POSITIONS = { AB: ["AB_A", "AB_B"], A: ["AB_A", "A_B"], B: ["AB_B", "A_B"] };
const STOPPED = "#CBD5E1";
const STOPPED_MIX = 0.75;

export function flowKind(fitting){
  if (HYDRONIC_ELEMENTS[fitting?.type]?.flow) return "pump";
  return FLOW_KINDS[fitting?.type] ?? null;
}

export function sourceVariable(source){
  const key = HYDRONIC_ELEMENTS[source.fitting.type]?.flow;
  return key ? source.fitting.addressVariables?.[key] ?? "" : source.fitting.variable ?? "";
}

export function valveValues(fitting){
  return Object.fromEntries(VALVE_POSITIONS.map((position) => [position.id, fitting?.positions?.[position.id] ?? position.fallback]));
}

export function flowSources(shapes){
  const sources = [];
  for (const element of shapes) {
    if (element.kind === "equipment" && HYDRONIC_ELEMENTS[element.type]?.flow) sources.push({ pipeId: null, fitting: element, kind: "pump", element: true });
  }
  for (const pipe of shapes) {
    if (pipe.kind !== "pipe") continue;
    for (const fitting of pipe.fittings ?? []) {
      if (flowKind(fitting)) sources.push({ pipeId: pipe.id, fitting, kind: flowKind(fitting) });
    }
  }
  return sources;
}

function heading(from, to){
  return { x: Math.sign(Math.round(to.x - from.x)), y: Math.sign(Math.round(to.y - from.y)) };
}

function near(a, b){
  return Math.hypot(a.x - b.x, a.y - b.y) < 0.5;
}

function portPositions(ports, from, to){
  const way = heading(from, to);
  const index = ports.findIndex((port) => port.x === way.x && port.y === way.y);
  return [...PORT_POSITIONS[index < 0 ? "A" : PORT_NAMES[index]]];
}

export function autoLinks(shapes, routes = computeRoutes(shapes)){
  const links = new Map();
  const add = (pipeId, link) => {
    if (!links.has(pipeId)) links.set(pipeId, []);
    links.get(pipeId).push(link);
  };
  for (const source of flowSources(shapes)) {
    if (source.element) {
      for (const pipe of shapes) {
        if (pipe.kind === "pipe" && (pipe.from?.id === source.fitting.id || pipe.to?.id === source.fitting.id)) add(pipe.id, { fittingId: source.fitting.id });
      }
      continue;
    }
    if (source.kind !== "threeWay") {
      add(source.pipeId, { fittingId: source.fitting.id });
      continue;
    }
    const host = routes.get(source.pipeId);
    if (!host) continue;
    const spot = fittingSpot(host, source.fitting);
    const ports = valvePorts(fittingRotation(host, source.fitting));
    if (near(spot, host[0])) add(source.pipeId, { fittingId: source.fitting.id, positions: portPositions(ports, host[0], host[1]) });
    else if (near(spot, host[host.length - 1])) add(source.pipeId, { fittingId: source.fitting.id, positions: portPositions(ports, host[host.length - 1], host[host.length - 2]) });
    for (const pipe of shapes) {
      if (pipe.kind !== "pipe" || pipe.id === source.pipeId) continue;
      const route = routes.get(pipe.id);
      if (!route) continue;
      if (pipe.from?.fitting === source.fitting.id) add(pipe.id, { fittingId: source.fitting.id, positions: portPositions(ports, route[0], route[1]) });
      else if (pipe.to?.fitting === source.fitting.id) add(pipe.id, { fittingId: source.fitting.id, positions: portPositions(ports, route[route.length - 1], route[route.length - 2]) });
      else if (near(route[0], spot) || near(route[route.length - 1], spot)) {
        const atStart = near(route[0], spot);
        add(pipe.id, { fittingId: source.fitting.id, positions: portPositions(ports, atStart ? route[0] : route[route.length - 1], atStart ? route[1] : route[route.length - 2]) });
      }
    }
  }
  return links;
}

export function pipeLinks(pipe, auto){
  return Array.isArray(pipe.flow) ? pipe.flow : auto.get(pipe.id) ?? [];
}

export function sourceLabel(source){
  return source.fitting.name || HYDRONIC_ELEMENTS[source.fitting.type]?.label || "Element";
}

function channel(hex, index){
  return parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
}

export function stoppedColor(color){
  if (!/^#[0-9a-f]{6}$/i.test(color ?? "")) return STOPPED;
  const mixed = [0, 1, 2].map((index) => Math.round(channel(color, index) * (1 - STOPPED_MIX) + channel(STOPPED, index) * STOPPED_MIX));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

const RUNTIME = `const values = {};

function isTrue(value) {
    return value === true || value === 1 || value === "1" || value === "true";
}

function isFalse(value) {
    return value === false || value === 0 || value === "0" || value === "false";
}

function valuesMatch(value, expected) {
    if (expected === "true") return isTrue(value);
    if (expected === "false") return isFalse(value);
    return String(value) === expected;
}

function flows(index, positions) {
    const source = flowSources[index];
    const value = values[index];
    if (value === null || value === undefined) return false;
    if (source.kind === "threeWay") return positions.some((position) => source.values[position] !== "" && valuesMatch(value, source.values[position]));
    if (source.open !== "") return valuesMatch(value, source.open);
    return isTrue(value) || Number(value) > 0;
}

function paint() {
    for (const pipe of flowPipes) {
        const required = pipe.links.filter((link) => !link[2]);
        const either = pipe.links.filter((link) => link[2]);
        const open = required.every((link) => flows(link[0], link[1])) && (!either.length || either.some((link) => flows(link[0], link[1])));
        const color = open ? pipe.on : pipe.off;
        for (const id of pipe.lines) webMI.gfx.setStroke(id, color);
        for (const id of pipe.arrows) webMI.gfx.setFill(id, color);
    }
}

flowSources.forEach(function(source, index) {
    webMI.data.subscribe(source.address, function(e) {
        values[index] = e.value;
        paint();
    });
});

paint();`;

export function flowScript(shapes, items, address){
  const auto = autoLinks(shapes);
  const byId = new Map(flowSources(shapes).map((source) => [source.fitting.id, source]));
  const sources = [];
  const indexOf = new Map();
  const source = (fittingId) => {
    if (indexOf.has(fittingId)) return indexOf.get(fittingId);
    const entry = byId.get(fittingId);
    const path = entry ? address(sourceVariable(entry)) : null;
    if (!path) return null;
    sources.push(entry.kind === "threeWay"
      ? { address: path, kind: entry.kind, values: valveValues(entry.fitting) }
      : { address: path, kind: entry.kind, open: entry.fitting.openValue ?? "" });
    indexOf.set(fittingId, sources.length - 1);
    return sources.length - 1;
  };
  const pipes = [];
  for (const pipe of shapes) {
    if (pipe.kind !== "pipe") continue;
    const links = pipeLinks(pipe, auto).map((link) => {
      const index = source(link.fittingId);
      return index === null ? null : [index, link.positions ?? [], !!link.any];
    }).filter(Boolean);
    if (!links.length) continue;
    const own = items.filter((item) => item.pipeId === pipe.id);
    const lines = own.filter((item) => item.kind === "pipe").map((item) => item.id);
    if (!lines.length) continue;
    const color = own.find((item) => item.kind === "pipe")?.color;
    pipes.push({ lines, arrows: own.filter((item) => item.kind === "arrow").map((item) => item.id), on: color, off: stoppedColor(color), links });
  }
  if (!pipes.length) return "";
  return `const flowSources = ${JSON.stringify(sources, null, 4)};\n\nconst flowPipes = ${JSON.stringify(pipes, null, 4)};\n\n${RUNTIME}`;
}

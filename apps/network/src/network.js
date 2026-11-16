import { HYDRONIC_ELEMENTS } from "@pathfinder/diagram/elements.js";
import { elementPorts } from "@pathfinder/diagram/route.js";

export const TOPOLOGIES = [
  { id: "bus", label: "Bus" },
  { id: "star", label: "Star" },
  { id: "daisy", label: "Daisy chain" }
];

const GRID = 10;
const ROW_GAP = 120;
const COLUMN_GAP = 40;
const FIRST_ROW = 160;
const ROW_LIMIT = 6;
const STAR_LANE = 20;
const CLEARANCE = 10;

function snap(value){
  return Math.round(value / GRID) * GRID;
}

const FRAMES = {
  down: { local: (p) => ({ x: p.x, y: p.y }), world: (p) => ({ x: p.x, y: p.y }), side: { top: "top", bottom: "bottom", left: "left", right: "right" } },
  up: { local: (p) => ({ x: p.x, y: -p.y }), world: (p) => ({ x: p.x, y: -p.y }), side: { top: "bottom", bottom: "top", left: "left", right: "right" } },
  right: { local: (p) => ({ x: p.y, y: p.x }), world: (p) => ({ x: p.y, y: p.x }), side: { top: "left", bottom: "right", left: "top", right: "bottom" } },
  left: { local: (p) => ({ x: p.y, y: -p.x }), world: (p) => ({ x: -p.y, y: p.x }), side: { top: "right", bottom: "left", left: "top", right: "bottom" } }
};

function centre(element){
  return { x: element.x + element.width / 2, y: element.y + element.height / 2 };
}

function direction(hub, devices){
  const origin = centre(hub);
  let dx = 0;
  let dy = 0;
  for (const device of devices) {
    const point = centre(device);
    dx += point.x - origin.x;
    dy += point.y - origin.y;
  }
  if (Math.abs(dy) >= Math.abs(dx)) return dy >= 0 ? "down" : "up";
  return dx >= 0 ? "right" : "left";
}

function localBox(frame, element){
  const corners = [
    { x: element.x, y: element.y },
    { x: element.x + element.width, y: element.y + element.height }
  ].map(frame.local);
  const x = Math.min(corners[0].x, corners[1].x);
  const y = Math.min(corners[0].y, corners[1].y);
  return { x, y, width: Math.abs(corners[1].x - corners[0].x), height: Math.abs(corners[1].y - corners[0].y), cx: (corners[0].x + corners[1].x) / 2 };
}

function portsOn(frame, element, localSide){
  const worldSide = frame.side[localSide];
  return elementPorts(element)
    .filter((port) => port.side === worldSide)
    .map((port) => ({ end: { id: element.id, side: port.side, offset: port.offset }, at: frame.local(port.point) }));
}

function nearestPort(frame, element, localSide, x){
  const ports = portsOn(frame, element, localSide);
  return ports.reduce((best, port) => !best || Math.abs(port.at.x - x) < Math.abs(best.at.x - x) ? port : best, null);
}

function hubPorts(frame, hub, count){
  const ports = portsOn(frame, hub, "bottom").sort((a, b) => a.at.x - b.at.x);
  if (count > ports.length) return null;
  const start = Math.floor((ports.length - count) / 2);
  return ports.slice(start, start + count);
}

function exact(value){
  return Math.round(value * 100) / 100;
}

function worldPoints(frame, list){
  return list.map((point) => {
    const world = frame.world(point);
    return { x: exact(world.x), y: exact(world.y) };
  });
}

function onPipe(frame, pipe, point){
  const world = frame.world(point);
  return { pipe: pipe.id, x: exact(world.x), y: exact(world.y) };
}

function clamp(value, low, high){
  return Math.min(high, Math.max(low, value));
}

function gapTo(value, low, high){
  return value < low ? low - value : value > high ? value - high : 0;
}

function channels(boxes, top, bottom){
  const blocks = boxes
    .filter((box) => box.y < bottom && box.y + box.height > top)
    .map((box) => [box.x - CLEARANCE, box.x + box.width + CLEARANCE])
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of blocks) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  if (!merged.length) return null;
  const list = [merged[0][0], merged[merged.length - 1][1]];
  for (let index = 1; index < merged.length; index += 1) list.push((merged[index - 1][1] + merged[index][0]) / 2);
  return list;
}

function riserX(boxes, top, bottom, span, target, entry){
  const free = channels(boxes, top, bottom);
  const options = free ?? [clamp(target.low, span.low, span.high), clamp(target.high, span.low, span.high), span.low, span.high];
  const score = (x) => gapTo(x, span.low, span.high) + gapTo(x, target.low, target.high);
  return options.reduce((best, x) => {
    const a = score(x);
    const b = score(best);
    return a < b - 0.01 || (Math.abs(a - b) <= 0.01 && Math.abs(x - entry) < Math.abs(best - entry)) ? x : best;
  });
}

function rows(frame, devices){
  const sorted = devices
    .map((element) => ({ element, box: localBox(frame, element) }))
    .sort((a, b) => a.box.y - b.box.y || a.box.cx - b.box.cx);
  const groups = [];
  for (const entry of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].box.y - entry.box.y) < entry.box.height / 2) last.push(entry);
    else groups.push([entry]);
  }
  groups.forEach((group) => group.sort((a, b) => a.box.cx - b.box.cx));
  return groups;
}

export function connectNetwork(hub, devices, topology, medium, width, nextId, others = []){
  if (!devices.length) return [];
  const frame = FRAMES[direction(hub, devices)];
  const hubBox = localBox(frame, hub);
  const layout = rows(frame, devices);
  const firstRow = layout[0];
  const busY = snap(hubBox.y + hubBox.height + (firstRow[0].box.y - hubBox.y - hubBox.height) / 2);
  const pipes = [];
  const pipe = (from, to, points) => {
    const entry = { id: nextId(), kind: "pipe", from, to, points: worldPoints(frame, points), medium, width };
    pipes.push(entry);
    return entry;
  };

  if (topology === "daisy") {
    const order = layout.flatMap((group, index) => index % 2 ? [...group].reverse() : group);
    const first = order[0];
    const out = nearestPort(frame, hub, "bottom", first.box.cx);
    const into = nearestPort(frame, first.element, "top", out.at.x);
    pipe(out.end, into.end, [{ x: out.at.x, y: busY }, { x: into.at.x, y: busY }]);
    for (let index = 1; index < order.length; index += 1) {
      const previous = order[index - 1];
      const current = order[index];
      if (Math.abs(previous.box.y - current.box.y) < current.box.height / 2) {
        const forward = current.box.cx > previous.box.cx;
        const exit = nearestPort(frame, previous.element, forward ? "right" : "left", previous.box.cx);
        const entry = nearestPort(frame, current.element, forward ? "left" : "right", current.box.cx);
        const mid = (exit.at.x + entry.at.x) / 2;
        pipe(exit.end, entry.end, [{ x: mid, y: exit.at.y }, { x: mid, y: entry.at.y }]);
      } else {
        const exit = nearestPort(frame, previous.element, "bottom", previous.box.cx);
        const entry = nearestPort(frame, current.element, "top", exit.at.x);
        const mid = (exit.at.y + entry.at.y) / 2;
        pipe(exit.end, entry.end, [{ x: exit.at.x, y: mid }, { x: entry.at.x, y: mid }]);
      }
    }
    return pipes;
  }

  const targets = layout.flat();
  if (topology === "star") {
    const spread = hubPorts(frame, hub, targets.length);
    const links = targets.map((target, index) => {
      const out = spread ? spread[index] : nearestPort(frame, hub, "bottom", hubBox.cx);
      return { out, into: nearestPort(frame, target.element, "top", target.box.cx) };
    });
    const lefts = links.filter((link) => link.into.at.x < link.out.at.x - 1).sort((a, b) => a.into.at.x - b.into.at.x);
    const rights = links.filter((link) => link.into.at.x > link.out.at.x + 1).sort((a, b) => b.into.at.x - a.into.at.x);
    const depth = Math.max(lefts.length, rights.length, 1);
    const lane = (rank) => busY + (rank - (depth - 1) / 2) * STAR_LANE;
    for (const link of links) {
      const rank = Math.max(lefts.indexOf(link), rights.indexOf(link));
      const y = rank < 0 ? busY : lane(rank);
      pipe(link.out.end, link.into.end, [{ x: link.out.at.x, y }, { x: link.into.at.x, y }]);
    }
    return pipes;
  }

  const skip = new Set([hub.id]);
  const boxes = others.filter((shape) => shape.kind === "equipment" && !skip.has(shape.id)).map((shape) => localBox(frame, shape));
  const out = nearestPort(frame, hub, "bottom", hubBox.cx);
  let previousBottom = hubBox.y + hubBox.height;
  let upstream = null;
  let entryX = out.at.x;
  layout.forEach((group, index) => {
    const top = Math.min(...group.map((entry) => entry.box.y));
    const y = snap(previousBottom + (top - previousBottom) / 2);
    const drops = group.map((target) => ({ target, port: nearestPort(frame, target.element, "top", target.box.cx) }));
    const xs = drops.map((drop) => drop.port.at.x);
    const low = Math.min(...xs);
    const high = Math.max(...xs);
    let feedFrom;
    let lead;
    if (!upstream) {
      feedFrom = out.end;
      lead = [{ x: out.at.x, y }];
    } else {
      const x = riserX(boxes, upstream.y, y, upstream, { low, high }, entryX);
      const join = clamp(x, upstream.low, upstream.high);
      feedFrom = onPipe(frame, upstream.pipe, { x: join, y: upstream.y });
      lead = [{ x: join, y: upstream.y }, { x, y: upstream.y }, { x, y }];
      entryX = x;
    }
    let bus;
    if (entryX > low + 0.01 && entryX < high - 0.01) {
      const left = drops.find((drop) => drop.port.at.x === low);
      const right = drops.find((drop) => drop.port.at.x === high);
      bus = pipe(left.port.end, right.port.end, [{ x: low, y }, { x: high, y }]);
      pipe(feedFrom, onPipe(frame, bus, { x: entryX, y }), lead);
    } else {
      const far = drops.reduce((best, drop) => Math.abs(drop.port.at.x - entryX) > Math.abs(best.port.at.x - entryX) ? drop : best);
      bus = pipe(feedFrom, far.port.end, [...lead, { x: far.port.at.x, y }]);
    }
    for (const drop of drops) {
      if (bus.to.id === drop.target.element.id || bus.from.id === drop.target.element.id) continue;
      pipe(onPipe(frame, bus, { x: drop.port.at.x, y }), drop.port.end, [{ x: drop.port.at.x, y }]);
    }
    upstream = { pipe: bus, y, low: Math.min(entryX, low), high: Math.max(entryX, high) };
    previousBottom = Math.max(...group.map((entry) => entry.box.y + entry.box.height));
  });
  return pipes;
}

export function ipAt(first, index){
  const parts = String(first ?? "").trim().split(".");
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) return "";
  const last = Number(parts[3]) + index;
  return last > 255 ? "" : [...parts.slice(0, 3), String(last)].join(".");
}

export function belowAnchor(gateway){
  return { x: gateway.x + gateway.width / 2, top: snap(gateway.y + gateway.height + FIRST_ROW) };
}

function rowsFor(type, count, maxWidth){
  const spec = HYDRONIC_ELEMENTS[type];
  const fit = Number.isFinite(maxWidth) && maxWidth > 0
    ? Math.max(1, Math.floor((maxWidth + COLUMN_GAP) / (spec.width + COLUMN_GAP)))
    : ROW_LIMIT;
  const rowCount = Math.ceil(count / Math.min(fit, ROW_LIMIT, count));
  const base = Math.floor(count / rowCount);
  const extra = count % rowCount;
  return { rowCount, sizes: Array.from({ length: rowCount }, (_, row) => base + (row < extra ? 1 : 0)) };
}

export function batchWidth(type, count, maxWidth){
  const spec = HYDRONIC_ELEMENTS[type];
  const widest = Math.max(...rowsFor(type, count, maxWidth).sizes);
  return widest * spec.width + (widest - 1) * COLUMN_GAP;
}

export function batchHeight(type, count, maxWidth){
  const spec = HYDRONIC_ELEMENTS[type];
  const { rowCount } = rowsFor(type, count, maxWidth);
  return rowCount * spec.height + (rowCount - 1) * ROW_GAP;
}

export function placeDevices(anchor, type, count, name, firstSlave, firstIp = "", maxWidth = null, symbols = []){
  const spec = HYDRONIC_ELEMENTS[type];
  const { sizes } = rowsFor(type, count, maxWidth);
  const centreX = anchor.x;
  const top = snap(anchor.top);
  const devices = [];
  let row = 0;
  let column = 0;
  for (let index = 0; index < count; index += 1) {
    if (column >= sizes[row]) {
      row += 1;
      column = 0;
    }
    const inRow = sizes[row];
    const span = inRow * spec.width + (inRow - 1) * COLUMN_GAP;
    const number = index + 1;
    devices.push({
      kind: "equipment",
      type,
      x: snap(centreX - span / 2 + column * (spec.width + COLUMN_GAP)),
      y: top + row * (spec.height + ROW_GAP),
      width: spec.width,
      height: spec.height,
      name: name.includes("{n}") ? name.replaceAll("{n}", String(number)) : `${name} ${number}`,
      params: {
        ...(spec.device === "rtu" || spec.device === "ip" ? { slave: firstSlave + index } : {}),
        ...((spec.device === "ip" || spec.device === "gateway") && ipAt(firstIp, index) ? { ip: ipAt(firstIp, index) } : {}),
        ...((spec.device === "rtu" || spec.device === "ip") && symbols.length ? { symbols: symbols.map((entry) => ({ ...entry })) } : {})
      }
    });
    column += 1;
  }
  return devices;
}

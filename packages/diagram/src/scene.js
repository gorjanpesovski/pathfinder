import { HYDRONIC_ELEMENTS, HYDRONIC_STYLE, mediumOf } from "./elements.js";
import { computeRoutes } from "./route.js";
import { touchRoute } from "./outline.js";
import { branchHeaderParts, meterWires } from "./branch.js";
import { barGaps, calorimeterWires } from "./meter.js";
import { readoutLayout, readoutRowBoxes, READOUT } from "./readout.js";
import { rotationOf, uprightSize } from "./frame.js";
import { tankParts } from "./tank.js";
import { elementLabel, hasNameLabel, labelBox, textWidth } from "./label.js";
import { fittingLabel, namePlaces, showsName } from "./fittingLabel.js";
import { nodePath } from "./variables.js";
import { panelStyle } from "./panel.js";
import { VALVE_POSITIONS } from "./flow.js";
import { fittingPose, fittingSize, pipeDecorations, pipeWidthOf } from "./geometry.js";
import { electricSvg } from "./electric/symbols.js";
import { location } from "./electric/sheet.js";

const INK = "#1E293B";

function valveArgs(fitting){
  if (fitting.type !== "threeWayValve" || !fitting.positions) return {};
  return Object.fromEntries(VALVE_POSITIONS.filter((position) => fitting.positions[position.id] !== undefined).map((position) => [`${position.id}_Value`, fitting.positions[position.id]]));
}

function withBase(args, prefix, name){
  const base = nodePath(prefix, name);
  return base ? { ...args, base } : args;
}

function elementArgs(element, prefix, bases){
  const spec = HYDRONIC_ELEMENTS[element.type];
  if (spec?.device) return deviceArgs(element, bases?.get(element.id));
  if (spec?.generic) return withBase({ name: element.name ?? "", font_size: genericFont(element) }, prefix, element.variable);
  if (spec?.electric) return {};
  const args = withBase({}, prefix, element.variable);
  for (const address of spec?.addresses ?? []) {
    const path = nodePath(prefix, element.addressVariables?.[address.id]);
    if (path) args[address.id] = path;
  }
  return args;
}

export function genericFont(element){
  return element.fontSize > 0 ? element.fontSize : HYDRONIC_ELEMENTS[element.type]?.fontSize ?? 24;
}

export function deviceArgs(element, base = null){
  const spec = HYDRONIC_ELEMENTS[element.type];
  const args = { ime_naprave: element.name ?? "" };
  if (spec.device !== "hub") args.ip = spec.device === "rtu" ? `ID ${element.params?.slave ?? 1}` : element.params?.ip ?? "";
  if (base) args.base = base;
  return args;
}

const LABEL_SIZE = 13;
const LABEL_GAP = 6;
const LABEL_STEPS = [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9];

function networkGroups(pipes){
  const parent = new Map(pipes.map(({ pipe }) => [pipe.id, pipe.id]));
  const find = (id) => parent.get(id) === id ? id : find(parent.get(id));
  const byId = new Map(pipes.map((entry) => [entry.pipe.id, entry]));
  const owners = new Map();
  for (const { pipe } of pipes) {
    for (const end of [pipe.from, pipe.to]) {
      const host = byId.get(end?.pipe);
      if (host && host.pipe.medium === pipe.medium) parent.set(find(pipe.id), find(host.pipe.id));
      if (end?.id === undefined) continue;
      const key = `${end.id}|${pipe.medium}`;
      if (owners.has(key)) parent.set(find(pipe.id), find(owners.get(key)));
      else owners.set(key, pipe.id);
    }
  }
  const groups = new Map();
  for (const entry of pipes) {
    const root = find(entry.pipe.id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(entry);
  }
  return [...groups.values()];
}

function segmentsOf(points){
  const list = [];
  for (let index = 0; index < points.length - 1; index += 1) list.push({ a: points[index], b: points[index + 1] });
  return list;
}

function touches(box, segment, pad){
  const left = Math.min(segment.a.x, segment.b.x) - pad;
  const right = Math.max(segment.a.x, segment.b.x) + pad;
  const top = Math.min(segment.a.y, segment.b.y) - pad;
  const bottom = Math.max(segment.a.y, segment.b.y) + pad;
  return box.x < right && box.x + box.width > left && box.y < bottom && box.y + box.height > top;
}

function overlaps(box, rect){
  return box.x < rect.x + rect.width && box.x + box.width > rect.x && box.y < rect.y + rect.height && box.y + box.height > rect.y;
}

function labelAt(text, segment, t, side, width){
  const x = segment.a.x + (segment.b.x - segment.a.x) * t;
  const y = segment.a.y + (segment.b.y - segment.a.y) * t;
  const boxWidth = text.length * LABEL_SIZE * 0.58;
  const offset = width / 2 + LABEL_GAP;
  if (Math.abs(segment.a.y - segment.b.y) < 0.5) {
    const top = side < 0 ? y - offset - LABEL_SIZE : y + offset;
    return { text, x, y: top + LABEL_SIZE * 0.8, anchor: "middle", size: LABEL_SIZE, box: { x: x - boxWidth / 2, y: top, width: boxWidth, height: LABEL_SIZE } };
  }
  const left = side > 0 ? x + offset : x - offset - boxWidth;
  return { text, x: left, y: y + LABEL_SIZE * 0.35, anchor: "start", size: LABEL_SIZE, box: { x: left, y: y - LABEL_SIZE / 2, width: boxWidth, height: LABEL_SIZE } };
}

function protocolLabel(group, obstacles, solids, taken){
  const text = mediumOf(group[0].pipe.medium).label;
  const width = Math.max(...group.map((entry) => entry.width));
  const runs = group.flatMap((entry) => segmentsOf(entry.points))
    .map((segment) => ({ ...segment, length: Math.hypot(segment.b.x - segment.a.x, segment.b.y - segment.a.y), horizontal: Math.abs(segment.a.y - segment.b.y) < 0.5 }))
    .filter((segment) => segment.length >= 60)
    .sort((p, q) => (q.horizontal - p.horizontal) || q.length - p.length);
  for (const segment of runs) {
    for (const t of LABEL_STEPS) {
      for (const side of [-1, 1]) {
        const label = labelAt(text, segment, t, side, width);
        const box = label.box;
        if (obstacles.some((other) => touches(box, other, other.width / 2 + 2))) continue;
        if (solids.some((rect) => overlaps(box, rect)) || taken.some((rect) => overlaps(box, rect))) continue;
        return label;
      }
    }
  }
  return null;
}

function relayRefs(elements, paper){
  const spots = { relayCoil: new Map(), relayContact: new Map() };
  for (const element of elements) {
    const map = spots[element.type];
    if (!map || !element.name) continue;
    if (!map.has(element.name)) map.set(element.name, []);
    map.get(element.name).push(location(element.x + element.width / 2, paper));
  }
  return (element) => {
    if (element.type === "relayCoil") return spots.relayContact.get(element.name) ?? [];
    if (element.type === "relayContact") return spots.relayCoil.get(element.name) ?? [];
    return null;
  };
}

function railLabels(pipe, points){
  const rail = mediumOf(pipe.medium).rail;
  if (!rail || points.length < 2) return [];
  const labels = [];
  const size = pipe.railSize ?? 12;
  const lift = size < 12 ? 3 : 5;
  const ends = [[pipe.from, points[0], points[1]], [pipe.to, points[points.length - 1], points[points.length - 2]]];
  ends.forEach(([end, point, next], index) => {
    if (end?.id !== undefined || end?.pipe !== undefined || point.y !== next.y) return;
    if (Array.isArray(pipe.railEnds) && !pipe.railEnds.includes(index)) return;
    const leftward = next.x > point.x;
    const x = leftward ? point.x + 4 : point.x - (pipe.railRefs?.[index] ? 10 : 4);
    labels.push({ kind: "label", id: `pipe_${pipe.id}_rail_${index}`, text: rail, x, y: point.y - lift, size, anchor: leftward ? "start" : "end", color: INK,
      box: { x: leftward ? x : x - 30, y: point.y - lift - size, width: 30, height: size + 2 } });
  });
  return labels;
}

/* Arrows at the ends of a feeder line, with the page and column it comes from or goes to. */
function railArrows(pipe, points){
  if (!pipe.railRefs || points.length < 2) return [];
  const size = pipe.refSize ?? 10;
  const wing = Math.min(4, size / 2);
  const ends = [points[0], points[points.length - 1]];
  return ends.flatMap((point, index) => {
    const text = pipe.railRefs[index];
    if (!text) return [];
    const x = index ? point.x + 4 : point.x - 9;
    const width = text.length * size * 0.56;
    const items = [
      { kind: "pipe", id: `pipe_${pipe.id}_ref_arrow_${index}`, points: [{ x: point.x - 6, y: point.y - wing }, { x: point.x, y: point.y }, { x: point.x - 6, y: point.y + wing }], color: INK, width: 1.2, dash: false, dashArray: null, overlay: true },
      { kind: "label", id: `pipe_${pipe.id}_ref_${index}`, text, x, y: point.y + size * 0.35, size, anchor: index ? "start" : "end", color: INK,
        box: { x: index ? x : x - width, y: point.y - size / 2, width, height: size } }
    ];
    return pipe.refHidden ? items.slice(0, 1) : items;
  });
}

function cornerOf(junction, junctions, byId, routes){
  const host = byId.get(junction.host);
  const route = routes.get(junction.host);
  if (!host || !route?.length) return false;
  const near = (a, b) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;
  const ends = [["from", route[0]], ["to", route[route.length - 1]]];
  const free = ends.some(([end, point]) => host[end] && host[end].id === undefined && host[end].pipe === undefined && near(point, junction));
  if (!free) return false;
  return junctions.filter((other) => other.host === junction.host && near(other, junction)).length === 1
    && !junctions.some((other) => other.pipeId === junction.host && near(other, junction));
}

export function buildScene(shapes, style = HYDRONIC_STYLE, options = {}){
  const routes = options.routes ?? computeRoutes(shapes);
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  const pipes = shapes
    .filter((shape) => shape.kind === "pipe" && shape.id !== options.hidden && routes.get(shape.id))
    .map((pipe) => ({ pipe, route: routes.get(pipe.id) }));
  const equipment = shapes.filter((shape) => shape.kind === "equipment" && HYDRONIC_ELEMENTS[shape.type]);
  const bars = equipment.filter((element) => HYDRONIC_ELEMENTS[element.type].bar);
  const solids = equipment.filter((element) => !HYDRONIC_ELEMENTS[element.type].bar && !HYDRONIC_ELEMENTS[element.type].panel);
  const { crossings: allCrossings, junctions, arrows } = pipeDecorations(pipes, style, bars);
  const electricPipes = new Set(pipes.filter(({ pipe }) => mediumOf(pipe.medium).electric).map(({ pipe }) => pipe.id));
  const crossings = allCrossings.filter((crossing) => !electricPipes.has(crossing.upper) && !electricPipes.has(crossing.lower));
  const refsOf = relayRefs(equipment, options.paper ?? style.paper);
  const items = [];

  for (const element of equipment.filter((entry) => HYDRONIC_ELEMENTS[entry.type].panel)) {
    const upright = uprightSize(element);
    items.push({ kind: "panel", id: `${element.type}_${element.id}`, elementId: element.id, type: element.type, cx: element.x + element.width / 2, cy: element.y + element.height / 2,
      width: upright.width, height: upright.height, rotation: rotationOf(element), style: panelStyle(element) });
  }

  for (const { pipe, route } of pipes) {
    crossings.filter((crossing) => crossing.upper === pipe.id).forEach((crossing, index) => {
      const side = crossing.size ?? style.gapSize;
      items.push({ kind: "gap", id: `pipe_${pipe.id}_gap_${index + 1}`, owner: pipe.id, x: crossing.x - side / 2, y: crossing.y - side / 2, width: side, height: side });
    });
    const medium = mediumOf(pipe.medium);
    items.push({ kind: "pipe", id: `pipe_${pipe.id}`, pipeId: pipe.id, points: touchRoute(route, pipe, byId), route, color: medium.color, width: pipeWidthOf(pipe, style), dash: !!medium.dash, dashArray: medium.dashArray ?? null });
  }

  for (const { pipe } of pipes) {
    if (mediumOf(pipe.medium).network || mediumOf(pipe.medium).electric) continue;
    (arrows.get(pipe.id) ?? []).forEach((mark, index) => {
      items.push({ kind: "arrow", id: `pipe_${pipe.id}_arrow_${index + 1}`, pipeId: pipe.id, mark, size: mark.size ?? style.arrowSize, color: mediumOf(pipe.medium).color });
    });
  }

  const plainPipes = new Set(pipes.filter(({ pipe }) => pipe.branchOf !== undefined && (pipe.role === "bypass" || pipe.role === "mix")).map(({ pipe }) => pipe.id));
  const networkPipes = new Set(pipes.filter(({ pipe }) => mediumOf(pipe.medium).network).map(({ pipe }) => pipe.id));
  junctions.forEach((junction, index) => {
    if (networkPipes.has(junction.pipeId) || plainPipes.has(junction.pipeId)) return;
    if (electricPipes.has(junction.pipeId)) {
      if (cornerOf(junction, junctions, byId, routes)) return;
      items.push({ kind: "junction", id: `junction_${index + 1}`, owner: junction.pipeId, x: junction.x, y: junction.y, radius: 3.5, dot: true });
      return;
    }
    items.push({ kind: "junction", id: `junction_${index + 1}`, owner: junction.pipeId, x: junction.x, y: junction.y, radius: junction.radius ?? style.junctionRadius, stroke: junction.stroke ?? style.junctionWidth });
  });

  for (const bar of bars) {
    items.push({ kind: "bar", id: `${bar.type}_${bar.id}`, elementId: bar.id, x: bar.x, y: bar.y, width: bar.width, height: bar.height, color: mediumOf(bar.medium).color });
  }

  barGaps(pipes.filter(({ pipe }) => !mediumOf(pipe.medium).network && !mediumOf(pipe.medium).electric), bars, style).forEach((entry, index) => {
    const id = `bar_${entry.barId}_gap_${index + 1}`;
    items.push({ kind: "pipe", id: `${id}_pipe`, pipeId: entry.pipe.id, points: entry.line, color: mediumOf(entry.pipe.medium).color, width: pipeWidthOf(entry.pipe, style), dash: false, dashArray: null, overlay: true });
  });

  [...meterWires(shapes, routes), ...calorimeterWires(shapes, routes)].forEach((points, index) => {
    items.push({ kind: "pipe", id: `meter_wire_${index + 1}`, points, color: "#414142", width: 1.5, dash: false, dashArray: "4 3", overlay: true });
  });

  for (const element of solids) {
    const upright = uprightSize(element);
    const base = {
      id: `${element.type}_${element.id}`,
      elementId: element.id,
      type: element.type,
      cx: element.x + element.width / 2,
      cy: element.y + element.height / 2,
      width: upright.width,
      height: upright.height,
      rotation: rotationOf(element),
      mirror: element.mirror?.x || element.mirror?.y ? { x: !!element.mirror.x, y: !!element.mirror.y } : null,
      args: elementArgs(element, style.nodePrefix, style.deviceBases),
      variable: element.variable ?? null,
      variables: Object.values(element.addressVariables ?? {}).filter(Boolean)
    };
    const spec = HYDRONIC_ELEMENTS[element.type];
    items.push(spec.electric ? { kind: "electric", ...base, svg: electricSvg(element, refsOf(element)) }
      : spec.branch ? { kind: "branch", ...base, element, parts: branchHeaderParts(element) }
      : spec.generic ? { kind: "generic", ...base, x: element.x, y: element.y, name: element.name ?? "", fontSize: genericFont(element), plain: element.exportAs === "plain", page: element.page ?? "" }
      : spec.device ? { kind: "device", ...base, device: spec.device, x: element.x, y: element.y, name: element.name ?? "", address: base.args.ip ?? "" }
      : { kind: "icon", ...base });
  }

  for (const element of solids) {
    for (const part of tankParts(element)) {
      const id = `${element.type}_${element.id}_probe_${part.probe}`;
      if (part.kind === "icon") items.push({ kind: "icon", id, owner: element.id, type: part.type, cx: part.cx, cy: part.cy, width: part.width, height: part.height, rotation: part.rotation ?? 0, args: {} });
      else items.push({ kind: "field", id: `${id}_value`, x: part.x, y: part.y, width: part.width, height: part.height, unit: part.unit, decimals: part.decimals, address: nodePath(style.nodePrefix, element.probeVariables?.[part.probe]), variable: element.probeVariables?.[part.probe] ?? null, link: { shapeId: element.id, key: `probe:${part.probe}` } });
    }
  }

  for (const element of solids) {
    if (!element.name || !hasNameLabel(element)) continue;
    const label = elementLabel(element);
    const width = label.anchor === "middle" ? Math.max(element.width + 40, textWidth(element.name, label.size)) : textWidth(element.name, label.size) + 8;
    items.push({
      kind: "label", id: `${element.type}_${element.id}_name`, text: element.name, x: label.x, y: label.y, size: label.size, anchor: label.anchor, color: INK,
      box: labelBox(label, width),
      ref: { elementId: element.id }
    });
  }

  for (const { pipe, route } of pipes) {
    for (const fitting of pipe.fittings ?? []) {
      if (!HYDRONIC_ELEMENTS[fitting.type]) continue;
      const pose = fittingPose(route, fitting);
      const size = fittingSize(fitting);
      items.push({ kind: "icon", id: `${fitting.type}_${fitting.id}`, pipeId: pipe.id, fittingId: fitting.id, type: fitting.type, cx: pose.x, cy: pose.y, width: size.width, height: size.height, rotation: pose.rotation, args: withBase(valveArgs(fitting), style.nodePrefix, fitting.variable), variable: fitting.variable ?? null });
    }
  }

  const readouts = options.readouts ?? readoutLayout(shapes, routes, style.bounds ?? null);
  const places = options.names ?? namePlaces(shapes, routes, readouts);
  for (const { pipe, route } of pipes) {
    for (const fitting of pipe.fittings ?? []) {
      if (!showsName(fitting)) continue;
      const label = fittingLabel(route, fitting, places.get(fitting.id));
      const width = Math.max(label.anchor === "middle" ? 160 * label.size / 13 : 0, textWidth(fitting.name, label.size) + 8);
      items.push({
        kind: "label", id: `${fitting.type}_${fitting.id}_name`, text: fitting.name, x: label.x, y: label.y, size: label.size, anchor: label.anchor, color: INK,
        box: labelBox(label, width),
        ref: { pipeId: pipe.id, fittingId: fitting.id }
      });
    }
  }

  for (const { pipe, route } of pipes) {
    if (electricPipes.has(pipe.id)) items.push(...[...railLabels(pipe, touchRoute(route, pipe, byId)), ...railArrows(pipe, touchRoute(route, pipe, byId))].map((item) => ({ ...item, owner: pipe.id })));
  }

  const network = pipes
    .filter(({ pipe }) => mediumOf(pipe.medium).network)
    .map(({ pipe, route }) => ({ pipe, points: touchRoute(route, pipe, byId), width: pipeWidthOf(pipe, style) }));
  const obstacles = network.flatMap((entry) => segmentsOf(entry.points).map((segment) => ({ ...segment, width: entry.width })));
  const boxes = solids.filter((element) => !HYDRONIC_ELEMENTS[element.type].overlay).map((element) => ({ x: element.x - 6, y: element.y - 6, width: element.width + 12, height: element.height + 12 }));
  const taken = [];
  for (const group of networkGroups(network)) {
    if (group.every((entry) => entry.pipe.label === false)) continue;
    const label = protocolLabel(group.filter((entry) => entry.pipe.label !== false), obstacles, boxes, taken);
    if (!label) continue;
    taken.push(label.box);
    items.push({ kind: "label", id: `pipe_${group[0].pipe.id}_protocol`, owner: group[0].pipe.id, ...label, color: "#414142" });
  }

  const fittingById = new Map(pipes.flatMap(({ pipe }) => (pipe.fittings ?? []).map((fitting) => [fitting.id, fitting])));
  for (const [fittingId, box] of readouts) {
    if (box.pipeId === options.hidden) continue;
    for (const row of readoutRowBoxes(box)) {
      const id = `readout_${fittingId}_${row.kind}`;
      if (row.label) {
        items.push({
          kind: "label", id: `${id}_label`, owner: box.pipeId, text: row.label, x: row.labelX, y: row.textY, size: 18 * row.scale, anchor: "start", bold: true, color: "#414142",
          box: { x: row.labelX, y: row.box.y, width: (READOUT.labelWidth - 2) * row.scale, height: row.box.height }
        });
      }
      items.push({ kind: "field", id, x: row.box.x, y: row.box.y, width: row.box.width, height: row.box.height, unit: row.unit, decimals: row.decimals ?? 1, address: nodePath(style.nodePrefix, fittingById.get(fittingId)?.readoutVariables?.[row.kind]), variable: fittingById.get(fittingId)?.readoutVariables?.[row.kind] ?? null, link: { shapeId: box.pipeId, fittingId, key: `readout:${row.kind}` } });
    }
  }

  return stacked(uniformFields(items), byId);
}

const ROW = 10;

function byPosition(a, b){
  return Math.abs(a.y - b.y) > ROW ? a.y - b.y : a.x - b.x;
}

export function positionalIds(items, shapes){
  const groups = new Map();
  const add = (name, prefixes, x, y) => {
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ prefixes, x, y });
  };
  for (const shape of shapes) {
    if (shape.kind !== "equipment" || !HYDRONIC_ELEMENTS[shape.type]) continue;
    add(shape.type, [[`${shape.type}_${shape.id}`, ""], [`bar_${shape.id}`, ""]], shape.x + shape.width / 2, shape.y + shape.height / 2);
  }
  for (const item of items) {
    if (item.kind === "icon" && item.fittingId !== undefined) add(item.type, [[`${item.type}_${item.fittingId}`, ""], [`readout_${item.fittingId}`, "readout_"]], item.cx, item.cy);
    if (item.kind === "pipe" && !item.overlay && item.pipeId !== undefined) {
      const top = item.points.reduce((best, point) => byPosition(point, best) < 0 ? point : best, item.points[0]);
      add("pipe", [[`pipe_${item.pipeId}`, ""]], top.x, top.y);
    }
  }
  const renames = new Map();
  for (const [name, list] of groups) {
    list.sort(byPosition).forEach((entry, index) => {
      for (const [old, lead] of entry.prefixes) renames.set(old, `${lead}${name}_${index + 1}`);
    });
  }
  const keys = [...renames.keys()].sort((a, b) => b.length - a.length);
  return items.map((item) => {
    const key = keys.find((prefix) => item.id === prefix || item.id.startsWith(`${prefix}_`));
    return key ? { ...item, id: renames.get(key) + item.id.slice(key.length) } : item;
  });
}

export function layerOf(shape, byId){
  if (Number.isFinite(shape?.z)) return shape.z;
  if (shape?.branchOf !== undefined) return byId.get(shape.branchOf)?.z ?? 0;
  return 0;
}

function uniformFields(items){
  const fields = items.filter((item) => item.kind === "field" && item.width > 0 && item.height > 0);
  if (fields.length < 2) return items;
  const scale = Math.min(...fields.map((item) => Math.min(item.width / READOUT.boxWidth, item.height / READOUT.rowHeight)));
  const width = Math.round(READOUT.boxWidth * scale * 100) / 100;
  const height = Math.round(READOUT.rowHeight * scale * 100) / 100;
  return items.map((item) => {
    if (!fields.includes(item)) return item;
    const x = Math.round((item.x + (item.width - width) / 2) * 100) / 100;
    const y = Math.round((item.y + (item.height - height) / 2) * 100) / 100;
    return { ...item, x, y, width, height };
  });
}

function stacked(items, byId){
  if (![...byId.values()].some((shape) => shape.z)) return items;
  const layer = (item) => {
    const owner = item.owner ?? item.elementId ?? item.pipeId ?? item.link?.shapeId ?? item.ref?.elementId ?? item.ref?.pipeId;
    return owner === undefined ? 0 : layerOf(byId.get(owner), byId);
  };
  return items.map((item, index) => ({ item, index, z: layer(item) }))
    .sort((a, b) => a.z - b.z || a.index - b.index)
    .map((entry) => entry.item);
}

export function showsIn(item, format){
  return !item.formats || item.formats.includes(format);
}

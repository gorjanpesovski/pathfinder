import { boundsCenter, polygonBounds, formatArea, formatMeters, innerPoint, pointInPolygon } from "@pathfinder/core/tools/polygon.js";
import { outlinePoints, shapePath, hasCurves, nearestEdge, projectOnSegment, hasHiddenEdges, visibleEdgesPath } from "@pathfinder/core/tools/path.js";
import { categoryLabel, defaultCategoryColors } from "./categories.js";
import { doorsToSvg } from "./doors.js";
import { svgElement, escapeXml } from "@pathfinder/core/export/atvise.js";
import { furnitureToSvg, FURNITURE_STYLE } from "./furniture.js";
import { wallsToSvg } from "./walls.js";
import { roomIds } from "./exportIds.js";

export const ROOM_TOOLS = ["floor", "room-rect", "room-poly"];
export const POLYGON_TOOLS = ["floor", "room-poly"];
export const ROOM_KINDS = ["floor", "room"];
export const VERTEX_SNAP_PX = 10;
export const FLOOR_OPACITY = 0.55;
export const ROOM_OPACITY = 0.65;

export const ROOM_STYLE = {
  floorFill: "#F1F5F9",
  floorStroke: "#334155",
  floorWidth: 12,
  roomFill: "#DBEAFE",
  roomStroke: "#2563EB",
  roomWidth: 8,
  labelColor: "#1E293B",
  labelFont: "Roboto",
  labelSize: 20,
  doorColor: "#0F172A",
  categories: defaultCategoryColors()
};

const LABEL_EXPORT_COLOR = "#1E293B";
export const INFO_DISPLAY = { path: "ObjectTypes.PROJECT.Prostorska_Regulacija_GB_KNX.00_Info_Display", width: 215, height: 184 };

export const THERMOSTAT = {
  width: 215,
  height: 184,
  card: { x: 10.411, y: 10.214, width: 194.178, height: 163.572 },
  text: { name: { y: 50.869, size: 24 }, value: { y: 107.5, size: 44 }, status: { y: 150.131, size: 24 } },
  radius: 10,
  fill: "#ECEFF1",
  border: "#CFD8DC",
  shadow: "#0F172A",
  nameColor: "#78909C",
  valueColor: "#90A4AE",
  statusColor: "#90A4AE",
  placeholder: "--.-",
  minScale: 0.35,
  leaderColor: "#414142",
  leaderWidth: 2,
  dotRadius: 5
};

export function roomColors(shape, style = ROOM_STYLE){
  // const category = shape.category ? style.categories?.[shape.category] : null;
  // return category ?? { fill: style.roomFill, stroke: style.roomStroke };
  return { fill: style.roomFill, stroke: style.roomStroke };
}

export function isRoomTool(tool){
  return ROOM_TOOLS.includes(tool);
}

export function isPolygonTool(tool){
  return POLYGON_TOOLS.includes(tool);
}

export function isRoomShape(shape){
  return ROOM_KINDS.includes(shape.kind);
}

export function roomKindLabel(kind){
  if (kind === "floor") return "Floor";
  if (kind === "curve") return "Curve";
  if (kind === "image") return "Image";
  if (kind === "wall") return "Wall";
  if (kind === "equipment") return "Element";
  if (kind === "pipe") return "Pipe";
  return "Room";
}

export function nextRoomName(shapes){
  const taken = new Set(shapes.filter((shape) => shape.kind === "room").map((shape) => shape.name));
  let index = 1;
  while (taken.has(`Room ${index}`)) index += 1;
  return `Room ${index}`;
}

export function describeRoom(shape){
  const outline = outlinePoints(shape);
  const box = polygonBounds(outline);
  const size = `${formatMeters(box.width)} × ${formatMeters(box.height)}`;
  const area = formatArea(outline);
  if (shape.kind === "floor") return `${size} · ${area}`;
  return shape.category ? `${shape.name} · ${categoryLabel(shape.category)}` : shape.name;
}

export function snapVertices(shapes, draft){
  const vertices = [];
  for (const shape of shapes) {
    if (isRoomShape(shape) || shape.kind === "wall") vertices.push(...shape.points);
    if (shape.kind === "curve") vertices.push(shape.points[0], shape.points[2]);
  }
  if (draft?.points) vertices.push(...draft.points);
  return vertices;
}

export function snapToEdges(point, shapes, radius, exclude = null, preferred = null){
  const outlines = shapes.filter((shape) => isRoomShape(shape) && shape !== exclude).map(outlinePoints);
  const edge = nearestEdge(point, outlines, radius);
  if (!edge) return null;
  const projected = projectOnSegment(preferred ?? point, edge.a, edge.b);
  return { x: round(projected.x), y: round(projected.y) };
}

export function labelPoint(shape){
  return innerPoint(outlinePoints(shape));
}

export function roomLabelLines(shape, style = ROOM_STYLE, withCategory = true){
  const size = shape.labelSize ?? style.labelSize;
  const lines = [
    shape.name ? { kind: "name", text: shape.name, size } : null,
    shape.subtitle ? { kind: "subtitle", text: shape.subtitle, size: size * 0.75 } : null,
    withCategory && shape.category ? { kind: "category", text: categoryLabel(shape.category), size: size * 0.75 } : null
  ].filter(Boolean);
  const top = size * 0.35 - (lines.length - 1) * size * 0.525;
  return lines.map((line, index) => ({ ...line, dy: top + index * size * 1.05 }));
}

export function roomLabelPoint(shape, style = ROOM_STYLE){
  const base = labelPoint(shape);
  const offset = shape.labelOffset ?? { dx: 0, dy: 0 };
  return { x: base.x + offset.dx, y: base.y + offset.dy };
}

function cardFits(outline, center, width, height){
  const x0 = center.x - width / 2;
  const x1 = center.x + width / 2;
  const y0 = center.y - height / 2;
  const y1 = center.y + height / 2;
  const corners = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  if (!corners.every((corner) => pointInPolygon(corner, outline))) return false;
  return !outline.some((vertex) => vertex.x > x0 && vertex.x < x1 && vertex.y > y0 && vertex.y < y1);
}

export function thermostatScale(outline, center, style = ROOM_STYLE){
  const margin = style.roomWidth / 2 + 6;
  for (let scale = 1; scale >= THERMOSTAT.minScale; scale = round(scale - 0.05)) {
    if (cardFits(outline, center, THERMOSTAT.width * scale + margin * 2, THERMOSTAT.height * scale + margin * 2)) return scale;
  }
  return THERMOSTAT.minScale;
}

function thermostatCenter(room){
  const base = labelPoint(room);
  const offset = room.thermostat ?? { dx: 0, dy: 0 };
  return { x: base.x + offset.dx, y: base.y + offset.dy };
}

export function thermostatFit(room, style = ROOM_STYLE){
  if (room.thermostatLeader) return 1;
  return thermostatScale(outlinePoints(room), thermostatCenter(room), style);
}

export function thermostatDot(room){
  if (!room.thermostatLeader) return null;
  const base = labelPoint(room);
  return { x: base.x + room.thermostatLeader.dx, y: base.y + room.thermostatLeader.dy };
}

export function thermostatCard(box){
  const k = box.width / THERMOSTAT.width;
  const { x, y, width, height } = THERMOSTAT.card;
  return { x: round(box.x + x * k), y: round(box.y + y * k), width: round(width * k), height: round(height * k), radius: round(THERMOSTAT.radius * k), scale: box.scale };
}

export function thermostatLeader(room, box){
  const dot = thermostatDot(room);
  if (!dot) return null;
  const card = thermostatCard(box);
  const center = { x: card.x + card.width / 2, y: card.y + card.height / 2 };
  const dx = dot.x - center.x;
  const dy = dot.y - center.y;
  const reach = Math.min(dx ? card.width / 2 / Math.abs(dx) : Infinity, dy ? card.height / 2 / Math.abs(dy) : Infinity);
  if (reach >= 1) return { dot, end: null };
  return { dot, end: { x: round(center.x + dx * reach), y: round(center.y + dy * reach) } };
}

export function thermostatInside(room, style = ROOM_STYLE, scale = 1, offset = room.thermostat){
  const base = labelPoint(room);
  const center = { x: base.x + (offset?.dx ?? 0), y: base.y + (offset?.dy ?? 0) };
  const margin = style.roomWidth / 2 + 6;
  return cardFits(outlinePoints(room), center, THERMOSTAT.width * scale + margin * 2, THERMOSTAT.height * scale + margin * 2);
}

export function thermostatGlobalScale(shapes, style = ROOM_STYLE){
  const scales = shapes.filter((shape) => shape.kind === "room" && shape.regulated && !(shape.thermostatScale > 0)).map((room) => thermostatFit(room, style));
  return scales.length ? Math.min(...scales) : 1;
}

export function thermostatRect(room, style = ROOM_STYLE, globalScale = null){
  const center = thermostatCenter(room);
  const scale = room.thermostatScale > 0 ? room.thermostatScale : globalScale ?? thermostatFit(room, style);
  const width = round(THERMOSTAT.width * scale);
  const height = round(THERMOSTAT.height * scale);
  return { x: round(center.x - width / 2), y: round(center.y - height / 2), width, height, scale };
}

export function thermostatText(box){
  const center = box.x + box.width / 2;
  const scale = box.width / THERMOSTAT.width;
  const line = (entry) => ({ x: center, y: round(box.y + entry.y * scale), size: round(entry.size * scale * 100) / 100 });
  return { name: line(THERMOSTAT.text.name), value: line(THERMOSTAT.text.value), status: line(THERMOSTAT.text.status) };
}

export function layered(shapes){
  const rank = (shape) => shape.kind === "floor" ? 0 : shape.kind === "room" ? 1 : 2;
  return [...shapes].sort((a, b) => rank(a) - rank(b));
}

function round(value){
  return Math.round(value * 100) / 100;
}

function reference(shape){
  const center = boundsCenter(outlinePoints(shape));
  return { "atv:refpx": round(center.x), "atv:refpy": round(center.y) };
}

function outline(shape, paint, id){
  if (hasCurves(shape) || shape.radii?.some((radius) => radius > 0)) {
    return svgElement("path", { ...reference(shape), ...paint, d: shapePath(shape), id });
  }
  const points = shape.points.map((point) => `${point.x},${point.y}`).join(" ");
  return svgElement("polygon", { ...reference(shape), ...paint, id, points });
}

function roomLabel(shape, style, id = `room_${shape.id}`){
  const label = roomLabelPoint(shape, style);
  const turn = shape.labelRotation ? `rotate(${shape.labelRotation} ${round(label.x)} ${round(label.y)})` : undefined;
  return roomLabelLines(shape, style, false).map((line) => svgElement("text", {
    "atv:refpx": round(label.x),
    "atv:refpy": round(label.y),
    fill: LABEL_EXPORT_COLOR,
    "font-family": style.labelFont,
    "font-size": round(line.size),
    id: line.kind === "name" ? `${id}_label` : `${id}_subtitle`,
    "text-anchor": "middle",
    transform: turn,
    x: round(label.x),
    y: round(label.y + line.dy)
  }, escapeXml(line.text))).join("\n");
}

function stroked(shape, paint, id){
  if (!hasHiddenEdges(shape)) return outline(shape, paint, id);
  const { stroke, "stroke-width": width, "stroke-linejoin": join, ...fill } = paint;
  return [
    fill.fill === "none" ? null : outline(shape, { ...fill, stroke: "none" }, id),
    svgElement("path", { ...reference(shape), d: visibleEdgesPath(shape), fill: "none", id: `${id}_edges`, stroke, "stroke-linecap": "square", "stroke-linejoin": join, "stroke-width": width })
  ].filter(Boolean).join("\n");
}

function leaderSvg(room, style, scale, id = `room_${room.id}`){
  const leader = thermostatLeader(room, thermostatRect(room, style, scale));
  if (!leader) return [];
  return [
    leader.end ? svgElement("line", { fill: "none", id: `${id}_thermostat_leader`, stroke: THERMOSTAT.leaderColor, "stroke-linecap": "round", "stroke-width": THERMOSTAT.leaderWidth, x1: round(leader.dot.x), x2: leader.end.x, y1: round(leader.dot.y), y2: leader.end.y }) : null,
    svgElement("circle", { cx: round(leader.dot.x), cy: round(leader.dot.y), fill: THERMOSTAT.leaderColor, id: `${id}_thermostat_dot`, r: THERMOSTAT.dotRadius })
  ].filter(Boolean);
}

export const BASE_SUFFIXES = [
  { id: "", label: "None" },
  { id: "name", label: "Name" },
  { id: "subtitle", label: "Subtitle" },
  { id: "custom", label: "Custom" }
];

export function thermostatPath(room){
  return room.thermostatPath ?? room.thermostatBase ?? "";
}

export function thermostatSuffix(room){
  if (room.thermostatSuffix === "name") return room.name ?? "";
  if (room.thermostatSuffix === "subtitle") return room.subtitle ?? "";
  if (room.thermostatSuffix === "custom") return room.thermostatSuffixText ?? "";
  return "";
}

export function thermostatBase(room){
  const path = thermostatPath(room).trim();
  const suffix = thermostatSuffix(room).trim();
  if (!path || !suffix) return path || suffix;
  return /[._/]$/.test(path) ? `${path}${suffix}` : `${path}.${suffix}`;
}

function thermostatSvg(room, style, scale, id = `room_${room.id}`){
  const card = thermostatRect(room, style, scale);
  const sx = card.width / INFO_DISPLAY.width;
  const sy = card.height / INFO_DISPLAY.height;
  const args = [
    thermostatBase(room) ? svgElement("atv:argument", { name: "base", value: thermostatBase(room) }) : null,
    room.name && !room.hideName ? svgElement("atv:argument", { name: "name", value: room.name }) : null
  ].filter(Boolean);
  const base = args.length ? args.join("") : null;
  return svgElement("svg", {
    "atv:refpx": round(card.x + card.width / 2),
    "atv:refpy": round(card.y + card.height / 2),
    height: INFO_DISPLAY.height,
    id: `${id}_thermostat`,
    transform: `matrix(${round(sx)},0,0,${round(sy)},${round(card.x)},${round(card.y)})`,
    width: INFO_DISPLAY.width,
    x: 0,
    y: 0,
    "xlink:href": room.thermostatHref || INFO_DISPLAY.path
  }, base);
}

export function roomsToSvg(shapes, style = ROOM_STYLE, background = "#FFFFFF"){
  const floors = shapes.filter((shape) => shape.kind === "floor");
  const rooms = shapes.filter((shape) => shape.kind === "room");
  const scale = thermostatGlobalScale(shapes, style);
  const ids = roomIds(rooms);
  return [
    ...floors.map((shape) => outline(shape, { fill: style.floorFill, stroke: "none" }, `floor_${shape.id}`)),
    ...rooms.map((shape) => {
      const colors = roomColors(shape, style);
      return stroked(shape, { fill: colors.fill, stroke: colors.stroke, "stroke-linejoin": "miter", "stroke-width": style.roomWidth }, ids.get(shape.id));
    }),
    ...rooms.flatMap((shape) => furnitureToSvg(shape, { ...FURNITURE_STYLE, opacity: style.furnitureOpacity ?? FURNITURE_STYLE.opacity }, ids.get(shape.id))),
    ...floors.map((shape) => stroked(shape, { fill: "none", stroke: style.floorStroke, "stroke-linejoin": "miter", "stroke-width": style.floorWidth }, `floor_${shape.id}_wall`)),
    ...wallsToSvg(shapes, style),
    ...rooms.flatMap((shape) => doorsToSvg(shape, style, style.floorFill, ids.get(shape.id))),
    ...rooms.filter((shape) => shape.regulated).flatMap((shape) => [...leaderSvg(shape, style, scale, ids.get(shape.id)), thermostatSvg(shape, style, scale, ids.get(shape.id))])
  ].join("\n");
}

export function roomLabelsToSvg(shapes, style = ROOM_STYLE){
  const rooms = shapes.filter((shape) => shape.kind === "room");
  const ids = roomIds(rooms);
  return rooms.filter((shape) => !shape.regulated && !shape.hideName).map((shape) => roomLabel(shape, style, ids.get(shape.id))).join("\n");
}

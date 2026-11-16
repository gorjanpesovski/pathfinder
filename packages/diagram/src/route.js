import { PORT_STEP, HYDRONIC_ELEMENTS, mediumOf } from "./elements.js";
import { electricPorts } from "./electric/symbols.js";

const NORMALS = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const STUB = 20;
const TURN = 1.5;

function round(value){
  return Math.round(value * 100) / 100;
}

function offsets(size, spacing = PORT_STEP){
  const middle = size / 2;
  const list = [middle];
  for (let step = spacing; middle - step >= spacing - 0.001; step += spacing) list.push(middle - step, middle + step);
  return list.map((value) => Math.round(value * 1000) / 1000).sort((a, b) => a - b);
}

export function portStep(element){
  const spec = HYDRONIC_ELEMENTS[element?.type];
  if (!spec) return PORT_STEP;
  const scale = Math.sqrt((element.width * element.height) / (spec.width * spec.height));
  return scale >= 0.7 ? PORT_STEP : scale >= 0.35 ? PORT_STEP / 2 : PORT_STEP / 4;
}

export function portPose(element, port){
  const horizontal = port.side === "top" || port.side === "bottom";
  const offset = Math.min(port.offset, horizontal ? element.width : element.height);
  const point = {
    top: { x: element.x + offset, y: element.y },
    bottom: { x: element.x + offset, y: element.y + element.height },
    left: { x: element.x, y: element.y + offset },
    right: { x: element.x + element.width, y: element.y + offset }
  }[port.side];
  return { point, normal: NORMALS[port.side] };
}

export function elementPorts(element){
  if (HYDRONIC_ELEMENTS[element.type]?.noPorts) return [];
  const spec = HYDRONIC_ELEMENTS[element.type];
  if (spec?.electric) return electricPorts(element).map((port) => ({ ...port, ...portPose(element, port) }));
  if (spec?.centerPorts || spec?.ports) {
    const fractions = spec.ports ?? { top: [0.5], bottom: [0.5], left: [0.5], right: [0.5] };
    return Object.entries(fractions).flatMap(([side, list]) => list.map((fraction) => {
      const port = { side, offset: fraction * (side === "top" || side === "bottom" ? element.width : element.height) };
      return { ...port, ...portPose(element, port) };
    }));
  }
  const ports = [];
  const spacing = portStep(element);
  for (const offset of offsets(element.width, spacing)) ports.push({ side: "top", offset }, { side: "bottom", offset });
  for (const offset of offsets(element.height, spacing)) ports.push({ side: "left", offset }, { side: "right", offset });
  return ports.map((port) => ({ ...port, ...portPose(element, port) }));
}

export function dockPort(element, ends, radius){
  let best = null;
  for (const port of elementPorts(element)) {
    for (const end of ends) {
      const gap = Math.hypot(end.x - port.point.x, end.y - port.point.y);
      if (gap > radius) continue;
      const facing = end.near ? (end.near.x - end.x) * port.normal.x + (end.near.y - end.y) * port.normal.y : 1;
      const score = gap + (facing > 0 ? 0 : radius * 2);
      if (!best || score < best.score) best = { score, end, port: { id: element.id, side: port.side, offset: port.offset }, shift: { x: end.x - port.point.x, y: end.y - port.point.y } };
    }
  }
  return best;
}

export function isFreeEnd(end){
  return !!end && end.pipe === undefined && end.id === undefined && Number.isFinite(end.x) && Number.isFinite(end.y);
}

export function endpointPose(end, byId, hostRoute = null, toward = null){
  if (!end) return null;
  if (isFreeEnd(end)) return { point: { x: end.x, y: end.y }, normal: null };
  if (end.pipe !== undefined) {
    const route = hostRoute?.(end.pipe);
    if (!route) return null;
    const host = end.fitting !== undefined ? byId.get(end.pipe) : null;
    const valve = host?.fittings?.find((entry) => entry.id === end.fitting);
    const hit = projectOnRoute(route, valve ? fittingSpot(route, valve) : end, 0);
    if (!hit) return null;
    const point = { x: hit.x, y: hit.y };
    if (valve && HYDRONIC_ELEMENTS[valve.type]?.junction) {
      const taken = takenDirections(route, point);
      const free = valvePorts(fittingRotation(route, valve)).filter((port) => !taken.some((entry) => entry.x === port.x && entry.y === port.y));
      const aim = toward ?? point;
      const dx = aim.x - point.x;
      const dy = aim.y - point.y;
      if (free.length) return { point, normal: free.reduce((best, port) => port.x * dx + port.y * dy > best.x * dx + best.y * dy ? port : best) };
    }
    return { point, normal: branchNormal(route, point, toward ?? point, hit.angle) };
  }
  const element = byId.get(end.id);
  if (!element || element.kind !== "equipment") return null;
  const spec = HYDRONIC_ELEMENTS[element.type];
  if (spec?.centerPorts || spec?.ports) {
    const nearest = elementPorts(element).filter((port) => port.side === end.side)
      .reduce((best, port) => !best || Math.abs(port.offset - end.offset) < Math.abs(best.offset - end.offset) ? port : best, null);
    if (nearest) return { point: nearest.point, normal: nearest.normal };
  }
  return portPose(element, end);
}

export function orientAngle(type, angle, flip = false){
  const orient = HYDRONIC_ELEMENTS[type]?.orient ?? "flow";
  if (orient === "upright") return 0;
  if (orient === "stem") {
    const vertical = Math.abs(Math.abs(angle) - 90) < 1;
    return ((vertical ? 0 : 90) + (flip ? 180 : 0)) % 360;
  }
  if (orient === "axis") {
    const vertical = Math.abs(Math.abs(angle) - 90) < 1;
    return ((vertical ? 270 : 0) + (flip ? 180 : 0)) % 360;
  }
  return (angle + (flip ? 180 : 0) + 720) % 360;
}

function heading(vector){
  return Math.round(Math.atan2(vector.y, vector.x) * 180 / Math.PI);
}

export function cornerLegs(route, point){
  for (let index = 1; index < route.length - 1; index += 1) {
    const corner = route[index];
    if (Math.hypot(corner.x - point.x, corner.y - point.y) > 0.5) continue;
    const incoming = { x: Math.sign(corner.x - route[index - 1].x), y: Math.sign(corner.y - route[index - 1].y) };
    const outgoing = { x: Math.sign(route[index + 1].x - corner.x), y: Math.sign(route[index + 1].y - corner.y) };
    if (incoming.x * outgoing.x + incoming.y * outgoing.y !== 0) return null;
    return { corner, incoming, outgoing };
  }
  return null;
}

export function fittingSpot(route, fitting){
  const point = routePoint(route, fitting.t);
  const legs = fitting.leg ? cornerLegs(route, point) : null;
  return legs ? { ...point, x: legs.corner.x, y: legs.corner.y } : point;
}

export function fittingRotation(route, fitting, point = routePoint(route, fitting.t)){
  if (Number.isFinite(fitting.rotation)) return fitting.rotation;
  const legs = fitting.leg ? cornerLegs(route, point) : null;
  const angle = legs ? heading(fitting.leg === "after" ? legs.outgoing : legs.incoming) : point.angle;
  return orientAngle(fitting.type, angle, fitting.flip);
}

export function valvePorts(rotation){
  const radians = rotation * Math.PI / 180;
  const cos = Math.round(Math.cos(radians));
  const sin = Math.round(Math.sin(radians));
  return [{ x: cos, y: sin }, { x: -cos, y: -sin }, { x: -sin, y: cos }];
}

const DIRECTIONS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

function takenDirections(route, point){
  const taken = [];
  for (let index = 1; index < route.length; index += 1) {
    const a = route[index - 1];
    const b = route[index];
    const onSegment = Math.abs((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)) < 0.5
      && point.x >= Math.min(a.x, b.x) - 0.5 && point.x <= Math.max(a.x, b.x) + 0.5
      && point.y >= Math.min(a.y, b.y) - 0.5 && point.y <= Math.max(a.y, b.y) + 0.5;
    if (!onSegment) continue;
    for (const far of [a, b]) {
      const dx = Math.sign(Math.round(far.x - point.x));
      const dy = Math.sign(Math.round(far.y - point.y));
      if (dx || dy) taken.push({ x: dx, y: dy });
    }
  }
  return taken;
}

function branchNormal(route, point, aim, angle){
  const taken = takenDirections(route, point);
  const free = DIRECTIONS.filter((direction) => !taken.some((entry) => entry.x === direction.x && entry.y === direction.y));
  const dx = aim.x - point.x;
  const dy = aim.y - point.y;
  if (free.length && (dx || dy)) {
    return free.reduce((best, direction) => direction.x * dx + direction.y * dy > best.x * dx + best.y * dy ? direction : best);
  }
  if (free.length) return free[0];
  const horizontal = angle === 0 || Math.abs(angle) === 180;
  return horizontal ? { x: 0, y: Math.sign(dy) || 1 } : { x: Math.sign(dx) || 1, y: 0 };
}

export function rawPoint(end, byId){
  if (!end) return null;
  if (isFreeEnd(end)) return { x: end.x, y: end.y };
  if (end.pipe !== undefined) return { x: end.x, y: end.y };
  const element = byId.get(end.id);
  return element?.kind === "equipment" ? portPose(element, end).point : null;
}

export function findPort(point, shapes, radius){
  let best = null;
  for (const element of shapes) {
    if (element.kind !== "equipment") continue;
    const inside = point.x > element.x && point.x < element.x + element.width && point.y > element.y && point.y < element.y + element.height;
    for (const port of elementPorts(element)) {
      const gap = Math.hypot(port.point.x - point.x, port.point.y - point.y);
      if (!inside && gap > radius) continue;
      const score = (inside ? 0 : 1e6) + gap;
      if (!best || score < best.score) best = { id: element.id, side: port.side, offset: port.offset, point: port.point, normal: port.normal, score };
    }
  }
  return best;
}

function axisOf(vector){
  return vector.x !== 0 ? "h" : "v";
}

function flip(axis){
  return axis === "h" ? "v" : "h";
}

function simplify(points){
  const unique = points.filter((point, index) => index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y);
  const result = [];
  for (const point of unique) {
    while (result.length >= 2) {
      const a = result[result.length - 2];
      const b = result[result.length - 1];
      if ((a.x === b.x && b.x === point.x) || (a.y === b.y && b.y === point.y)) result.pop();
      else break;
    }
    result.push(point);
  }
  return result;
}

function offsetPoint(point, normal, distance){
  return { x: round(point.x + normal.x * distance), y: round(point.y + normal.y * distance) };
}

function snapMid(a, b){
  return round(Math.round((a + b) / 2 / PORT_STEP) * PORT_STEP);
}

function candidates(from, to){
  if (from.x === to.x || from.y === to.y) return [[to]];
  const x = snapMid(from.x, to.x);
  const y = snapMid(from.y, to.y);
  return [
    [{ x: to.x, y: from.y }, to],
    [{ x: from.x, y: to.y }, to],
    [{ x, y: from.y }, { x, y: to.y }, to],
    [{ x: from.x, y }, { x: to.x, y }, to]
  ];
}

function moves(from, segment){
  const list = [];
  let previous = from;
  for (const point of segment) {
    const dx = Math.sign(point.x - previous.x);
    const dy = Math.sign(point.y - previous.y);
    if (dx !== 0 || dy !== 0) list.push({ x: dx, y: dy });
    previous = point;
  }
  return list;
}

function cost(from, segment, heading, arrive){
  const list = moves(from, segment);
  if (list.length === 0) return 0;
  let total = list.length;
  const first = list[0];
  if (heading && first.x === -heading.x && first.y === -heading.y) total += 20;
  else if (heading && (first.x !== heading.x || first.y !== heading.y)) total += TURN;
  if (arrive) {
    const last = list[list.length - 1];
    const dot = last.x * arrive.x + last.y * arrive.y;
    if (dot < 0) total += 20;
    else if (dot === 0) total += TURN;
  }
  return total;
}

export function manhattanRoute(start, waypoints = [], end = null){
  const points = [start.point];
  let cursor = start.point;
  let heading = null;
  if (start.normal) {
    cursor = offsetPoint(start.point, start.normal, STUB);
    points.push(cursor);
    heading = start.normal;
  }

  const endStub = end?.normal ? offsetPoint(end.point, end.normal, STUB) : null;
  const targets = [...waypoints];
  if (endStub) targets.push(endStub);
  else if (end) targets.push(end.point);

  targets.forEach((target, index) => {
    const arrive = index === targets.length - 1 && end?.normal ? { x: -end.normal.x, y: -end.normal.y } : null;
    let best = null;
    for (const segment of candidates(cursor, target)) {
      const score = cost(cursor, segment, heading, arrive);
      if (!best || score < best.score) best = { segment, score };
    }
    points.push(...best.segment);
    const list = moves(cursor, best.segment);
    if (list.length) heading = list[list.length - 1];
    cursor = target;
  });

  if (endStub) points.push(end.point);
  return simplify(points.map((point) => ({ x: round(point.x), y: round(point.y) })));
}

function jointValve(pipe, end){
  if (!isFreeEnd(pipe[end])) return null;
  return (pipe.fittings ?? []).find((fitting) => HYDRONIC_ELEMENTS[fitting.type]?.junction && Number.isFinite(fitting.rotation)
    && (end === "to" ? fitting.t >= 1 : fitting.t <= 0)) ?? null;
}

function jointPose(pose, valve, aim){
  if (!valve || !pose || !aim) return pose;
  const dx = aim.x - pose.point.x;
  const dy = aim.y - pose.point.y;
  if (!dx && !dy) return pose;
  const normal = valvePorts(valve.rotation).reduce((best, port) => port.x * dx + port.y * dy > best.x * dx + best.y * dy ? port : best);
  return { point: pose.point, normal };
}

export function pipeEndPose(pipe, key, byId, hostRoute, toward){
  return jointPose(endpointPose(pipe[key], byId, hostRoute, toward), jointValve(pipe, key), toward);
}

export function pipeRoute(pipe, byId, hostRoute = null){
  const points = pipe.points ?? [];
  const start = pipeEndPose(pipe, "from", byId, hostRoute, points[0] ?? rawPoint(pipe.to, byId));
  const end = pipeEndPose(pipe, "to", byId, hostRoute, points[points.length - 1] ?? rawPoint(pipe.from, byId));
  if (!start || !end) return null;
  if (pipe.branchOf !== undefined && (pipe.role === "supply" || pipe.role === "return")) {
    const port = start.normal ? start : end;
    const loose = port === start ? end : start;
    const y = Math.max(loose.point.y, port.point.y + 40);
    return port === start ? [port.point, { x: port.point.x, y }] : [{ x: port.point.x, y }, port.point];
  }
  return manhattanRoute(start, pipe.corners ? alignCorners(start, points, end, pipe.anchors) : points, end);
}

function alignEnd(pose, corners, atStart, anchor){
  if (!pose?.normal || !anchor || !corners.length) return corners;
  const list = corners.map((point) => ({ ...point }));
  const index = atStart ? 0 : list.length - 1;
  const corner = list[index];
  const across = pose.normal.x !== 0 ? "y" : "x";
  if (Math.abs(corner[across] - anchor[across]) > 0.01) return list;
  corner[across] = pose.point[across];
  const ahead = (corner.x - pose.point.x) * pose.normal.x + (corner.y - pose.point.y) * pose.normal.y;
  if (ahead < STUB) list.splice(index, 1);
  return list;
}

export function alignCorners(start, corners, end, anchors = null){
  const first = alignEnd(start, corners, true, anchors?.from);
  return simplify(alignEnd(end, first, false, anchors?.to));
}

export function routeAnchors(route){
  const first = route[0];
  const last = route[route.length - 1];
  return { from: { x: round(first.x), y: round(first.y) }, to: { x: round(last.x), y: round(last.y) } };
}

export function freezeRoute(route){
  return simplify(route.map((point) => ({ x: round(point.x), y: round(point.y) }))).slice(1, -1);
}

export function keepsCorners(pipe){
  return pipe?.kind === "pipe" && pipe.branchOf === undefined && !mediumOf(pipe.medium).electric;
}

export function freezePipes(shapes, ids = null){
  const todo = shapes.filter((shape) => keepsCorners(shape) && (ids ? ids.includes(shape.id) : !shape.corners));
  if (!todo.length) return shapes;
  const routes = computeRoutes(shapes);
  const frozen = new Map(todo.filter((pipe) => routes.get(pipe.id)).map((pipe) => [pipe.id, { points: freezeRoute(routes.get(pipe.id)), anchors: routeAnchors(routes.get(pipe.id)), corners: true }]));
  return shapes.map((shape) => frozen.has(shape.id) ? { ...shape, ...frozen.get(shape.id) } : shape);
}

export function computeRoutes(shapes){
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  const routes = new Map();
  const visiting = new Set();
  const resolve = (pipe) => {
    if (routes.has(pipe.id)) return routes.get(pipe.id);
    if (visiting.has(pipe.id)) return null;
    visiting.add(pipe.id);
    const route = pipeRoute(pipe, byId, (hostId) => {
      const host = byId.get(hostId);
      return host?.kind === "pipe" ? resolve(host) : null;
    });
    visiting.delete(pipe.id);
    routes.set(pipe.id, route);
    return route;
  };
  for (const shape of shapes) if (shape.kind === "pipe") resolve(shape);
  return new Map([...routes].filter(([, route]) => route && route.length >= 2));
}

export function findPipePoint(point, routes, radius, exclude = null, step = PORT_STEP){
  let best = null;
  const clearance = Math.min(step > 0 ? step : 1, PORT_STEP);
  for (const [id, route] of routes) {
    if (id === exclude) continue;
    const last = route.length - 1;
    for (let index = 1; index <= last; index += 1) {
      const a = route[index - 1];
      const b = route[index];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length === 0) continue;
      const head = index === 1 ? clearance : 0;
      const tail = index === last ? clearance : 0;
      if (length <= head + tail) continue;
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;
      let along = (point.x - a.x) * ux + (point.y - a.y) * uy;
      if (step > 0 && (ux === 0 || uy === 0)) {
        const origin = ux === 0 ? a.y : a.x;
        const sign = ux === 0 ? uy : ux;
        along = (Math.round((origin + sign * along) / step) * step - origin) * sign;
      }
      along = Math.min(length - tail, Math.max(head, along));
      const spot = { x: round(a.x + ux * along), y: round(a.y + uy * along) };
      const gap = Math.hypot(point.x - spot.x, point.y - spot.y);
      if (gap > radius || (best && gap >= best.gap)) continue;
      best = { pipe: id, x: spot.x, y: spot.y, point: spot, normal: null, gap };
    }
  }
  return best;
}

export function sameEnd(a, b){
  if (!a || !b) return false;
  if (isFreeEnd(a) || isFreeEnd(b)) return isFreeEnd(a) && isFreeEnd(b) && a.x === b.x && a.y === b.y;
  if (a.pipe !== undefined || b.pipe !== undefined) return a.pipe === b.pipe && a.x === b.x && a.y === b.y;
  return a.id === b.id && a.side === b.side && a.offset === b.offset;
}

export function endOf(target){
  if (target.free) return { x: target.x, y: target.y };
  if (target.pipe !== undefined && target.fitting !== undefined) return { pipe: target.pipe, x: target.x, y: target.y, fitting: target.fitting };
  return target.pipe !== undefined
    ? { pipe: target.pipe, x: target.x, y: target.y }
    : { id: target.id, side: target.side, offset: target.offset };
}

function crossPoint(a, b){
  const aFlat = a.a.y === a.b.y;
  const bFlat = b.a.y === b.b.y;
  if (aFlat === bFlat) return null;
  const flat = aFlat ? a : b;
  const upright = aFlat ? b : a;
  if (upright.a.x !== upright.b.x) return null;
  const x = upright.a.x;
  const y = flat.a.y;
  const inside = (value, p, q) => value > Math.min(p, q) + 0.5 && value < Math.max(p, q) - 0.5;
  return inside(x, flat.a.x, flat.b.x) && inside(y, upright.a.y, upright.b.y) ? { x, y } : null;
}

export function pipeCrossings(ordered){
  const list = [];
  for (let upper = 1; upper < ordered.length; upper += 1) {
    for (let lower = 0; lower < upper; lower += 1) {
      for (const a of segments(ordered[lower].route)) {
        for (const b of segments(ordered[upper].route)) {
          const hit = crossPoint(a, b);
          if (hit) list.push({ lower: ordered[lower].id, upper: ordered[upper].id, ...hit });
        }
      }
    }
  }
  return list;
}

export function routeSegments(route){
  return segments(route);
}

export function segmentMark(segment, avoid = [], clearance = 40){
  for (const fraction of [0.5, 0.35, 0.65, 0.25, 0.75]) {
    const x = segment.a.x + (segment.b.x - segment.a.x) * fraction;
    const y = segment.a.y + (segment.b.y - segment.a.y) * fraction;
    if (avoid.some((spot) => Math.hypot(spot.x - x, spot.y - y) < (spot.radius ?? clearance))) continue;
    return { x: round(x), y: round(y), angle: Math.round(segment.angle) };
  }
  return null;
}

export function arrowPoints(mark, size){
  const half = size / 2;
  const radians = mark.angle * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [[-half, -half], [half, 0], [-half, half]]
    .map(([lx, ly]) => `${round(mark.x + lx * cos - ly * sin)},${round(mark.y + lx * sin + ly * cos)}`)
    .join(" ");
}

export function editablePath(route){
  const path = route.map((point) => ({ x: point.x, y: point.y }));
  if (path.length < 2) return path;
  const stub = (from, to) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length <= STUB) return null;
    return { x: round(from.x + Math.sign(to.x - from.x) * STUB), y: round(from.y + Math.sign(to.y - from.y) * STUB) };
  };
  const head = stub(path[0], path[1]);
  if (head) path.splice(1, 0, head);
  const tail = stub(path[path.length - 1], path[path.length - 2]);
  if (tail) path.splice(path.length - 1, 0, tail);
  return path;
}

export function storedPoints(path){
  return simplify(path.map((point) => ({ x: round(point.x), y: round(point.y) }))).slice(1, -1);
}

export function stretchEnd(route, atStart, point){
  if (route.length < 3) return null;
  const path = route.map((entry) => ({ x: entry.x, y: entry.y }));
  const last = path.length - 1;
  const index = atStart ? 0 : last;
  const neighbour = atStart ? 1 : last - 1;
  const old = path[index];
  const before = { x: Math.sign(path[neighbour].x - old.x), y: Math.sign(path[neighbour].y - old.y) };
  path[index] = { x: round(point.x), y: round(point.y) };
  if (neighbour > 0 && neighbour < last) {
    if (Math.abs(path[neighbour].y - old.y) < 0.01) path[neighbour].y = path[index].y;
    else if (Math.abs(path[neighbour].x - old.x) < 0.01) path[neighbour].x = path[index].x;
    const dx = path[neighbour].x - path[index].x;
    const dy = path[neighbour].y - path[index].y;
    if (dx * before.x + dy * before.y < STUB) path.splice(neighbour, 1);
  }
  return simplify(path).slice(1, -1);
}

export function dragVertex(path, index, point){
  const next = path.map((entry) => ({ ...entry }));
  const old = path[index];
  next[index] = { x: point.x, y: point.y };
  for (const neighbour of [index - 1, index + 1]) {
    if (neighbour <= 0 || neighbour >= path.length - 1) continue;
    if (path[neighbour].y === old.y) next[neighbour].y = point.y;
    else if (path[neighbour].x === old.x) next[neighbour].x = point.x;
  }
  return next;
}

export function dragEdge(path, index, delta){
  const next = path.map((entry) => ({ ...entry }));
  const flat = path[index].y === path[index + 1].y;
  for (const at of [index, index + 1]) {
    if (flat) next[at].y = round(path[at].y + delta.y);
    else next[at].x = round(path[at].x + delta.x);
  }
  return next;
}

export function scaledOffset(offset, oldSize, newSize, spacing = PORT_STEP){
  const list = offsets(newSize, spacing);
  const target = offset * newSize / oldSize;
  return list.reduce((best, entry) => Math.abs(entry - target) < Math.abs(best - target) ? entry : best, list[0]);
}

export function routePath(points){
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
}

export function legAt(route, t){
  const total = routeLength(route);
  let start = 0;
  for (let index = 1; index < route.length; index += 1) {
    const length = Math.hypot(route[index].x - route[index - 1].x, route[index].y - route[index - 1].y);
    if (start + length >= t * total - 0.01) return index;
    start += length;
  }
  return route.length - 1;
}

export function keepSpot(route, point, horizontal, leg = null){
  let best = null;
  let start = 0;
  for (let index = 1; index < route.length; index += 1) {
    const a = route[index - 1];
    const b = route[index];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const flat = Math.abs(a.y - b.y) < 0.5;
    if (length > 0 && flat === horizontal && (flat || Math.abs(a.x - b.x) < 0.5)) {
      const along = Math.min(length, Math.max(0, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length));
      const x = a.x + (b.x - a.x) * along / length;
      const y = a.y + (b.y - a.y) * along / length;
      const gap = Math.hypot(point.x - x, point.y - y) - (index === leg ? 1e6 : 0);
      if (!best || gap < best.gap) best = { gap, distance: start + along };
    }
    start += length;
  }
  return best && start > 0 ? best.distance / start : null;
}

export function routeLength(points){
  let total = 0;
  for (let index = 1; index < points.length; index += 1) total += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
  return total;
}

function segments(points){
  const list = [];
  let start = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    list.push({ a, b, length, start, angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI });
    start += length;
  }
  return list;
}

export function routePoint(points, t){
  const list = segments(points);
  const total = routeLength(points);
  const target = Math.min(1, Math.max(0, t)) * total;
  const segment = list.find((entry) => target <= entry.start + entry.length) ?? list[list.length - 1];
  if (!segment) return { x: points[0].x, y: points[0].y, angle: 0 };
  const local = segment.length === 0 ? 0 : (target - segment.start) / segment.length;
  return {
    x: round(segment.a.x + (segment.b.x - segment.a.x) * local),
    y: round(segment.a.y + (segment.b.y - segment.a.y) * local),
    angle: Math.round(segment.angle)
  };
}

export function projectOnRoute(points, point, size = 0){
  const total = routeLength(points);
  let best = null;
  for (const segment of segments(points)) {
    if (segment.length === 0) continue;
    const dx = segment.b.x - segment.a.x;
    const dy = segment.b.y - segment.a.y;
    let along = ((point.x - segment.a.x) * dx + (point.y - segment.a.y) * dy) / segment.length;
    const margin = size / 2;
    along = segment.length >= size ? Math.min(segment.length - margin, Math.max(margin, along)) : segment.length / 2;
    const x = segment.a.x + dx / segment.length * along;
    const y = segment.a.y + dy / segment.length * along;
    const gap = Math.hypot(point.x - x, point.y - y);
    if (!best || gap < best.gap) best = { gap, t: total === 0 ? 0 : (segment.start + along) / total, x: round(x), y: round(y), angle: Math.round(segment.angle) };
  }
  return best;
}

export function pruneDangling(shapes){
  let current = shapes;
  for (;;) {
    const kinds = new Map(current.map((shape) => [shape.id, shape.kind]));
    const valid = (end) => isFreeEnd(end) || (!!end && (end.pipe !== undefined ? kinds.get(end.pipe) === "pipe" : kinds.get(end.id) === "equipment"));
    const next = current.filter((shape) => shape.kind !== "pipe" || (valid(shape.from) && valid(shape.to)));
    if (next.length === current.length) return current;
    current = next;
  }
}

export function ridingPipes(shapes, ids){
  return shapes
    .filter((shape) => shape.kind === "pipe" && !ids.includes(shape.id) && ids.includes(shape.from?.id) && ids.includes(shape.to?.id))
    .map((shape) => shape.id);
}

export function linkPastedPipes(created, idMap, offset = { x: 0, y: 0 }){
  const relink = (end) => {
    if (!end) return null;
    if (isFreeEnd(end)) return end;
    if (end.pipe !== undefined) return idMap.has(end.pipe) ? { pipe: idMap.get(end.pipe), x: end.x + offset.x, y: end.y + offset.y } : null;
    return idMap.has(end.id) ? { ...end, id: idMap.get(end.id) } : null;
  };
  const kept = created.filter((shape) => {
    if (shape.kind !== "pipe") return true;
    const from = relink(shape.from);
    const to = relink(shape.to);
    if (!from || !to) return false;
    shape.from = from;
    shape.to = to;
    return true;
  });
  return pruneDangling(kept);
}

import { HYDRONIC_ELEMENTS } from "./elements.js";
import { fittingRotation, fittingSpot, freezeRoute, keepsCorners, orientAngle, projectOnRoute, routeAnchors, routeLength, routePoint } from "./route.js";

const NEAR = 0.5;
const EDGE = 1;

function round(value){
  return Math.round(value * 100) / 100;
}

function precise(value){
  return Math.round(value * 1000000) / 1000000;
}

function same(a, b){
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

function cut(route, distance){
  const head = [route[0]];
  let walked = 0;
  for (let index = 1; index < route.length; index += 1) {
    const a = route[index - 1];
    const b = route[index];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (walked + length < distance - 1e-6) {
      head.push(b);
      walked += length;
      continue;
    }
    const local = length === 0 ? 0 : (distance - walked) / length;
    const point = { x: round(a.x + (b.x - a.x) * local), y: round(a.y + (b.y - a.y) * local) };
    if (!same(head[head.length - 1], point)) head.push(point);
    const tail = [point, ...route.slice(index).filter((entry, position) => position > 0 || !same(entry, point))];
    return [head, tail];
  }
  return [route, [route[route.length - 1]]];
}

export function canSplit(pipe){
  return keepsCorners(pipe);
}

export function splitPoints(shapes, routes, pipe){
  const route = routes.get(pipe.id);
  if (!route || !canSplit(pipe)) return [];
  const total = routeLength(route);
  const corners = route.slice(1, -1).map((corner, index) => ({ corner, distance: routeLength(route.slice(0, index + 2)) }));
  const list = [];
  const add = (point, fittingId = undefined) => {
    const hit = projectOnRoute(route, point, 0);
    if (!hit || hit.gap > NEAR * 4) return;
    const snap = corners.find((entry) => Math.abs(entry.distance - hit.t * total) < EDGE);
    const distance = snap ? snap.distance : hit.t * total;
    if (snap) Object.assign(hit, { x: snap.corner.x, y: snap.corner.y });
    if (distance < EDGE || distance > total - EDGE) return;
    if (list.some((entry) => Math.abs(entry.distance - distance) < NEAR)) return;
    list.push({ pipeId: pipe.id, x: hit.x, y: hit.y, distance, ...(fittingId !== undefined ? { fittingId } : {}) });
  };
  for (const fitting of pipe.fittings ?? []) {
    if (HYDRONIC_ELEMENTS[fitting.type]?.junction) add(fittingSpot(route, fitting), fitting.id);
  }
  for (const other of shapes) {
    if (other.kind !== "pipe" || other.id === pipe.id) continue;
    const path = routes.get(other.id);
    if (!path) continue;
    if (other.from?.pipe === pipe.id && other.from.fitting === undefined) add(path[0]);
    if (other.to?.pipe === pipe.id && other.to.fitting === undefined) add(path[path.length - 1]);
  }
  return list;
}

export function splitPipe(shapes, routes, target, newId){
  const pipe = shapes.find((shape) => shape.id === target.pipeId);
  const route = routes.get(target.pipeId);
  if (!pipe || !route || !canSplit(pipe)) return shapes;
  const total = routeLength(route);
  const distance = target.distance;
  const [head, tail] = cut(route, distance);
  if (head.length < 2 || tail.length < 2) return shapes;
  const point = head[head.length - 1];
  const valve = target.fittingId !== undefined ? (pipe.fittings ?? []).find((fitting) => fitting.id === target.fittingId) : null;
  const facing = valve ? fittingRotation(route, valve) : null;
  const staysFirst = !valve || orientAngle(valve.type, routePoint(head, 1).angle, valve.flip) === facing
    || orientAngle(valve.type, routePoint(tail, 0).angle, valve.flip) !== facing;

  const before = [];
  const after = [];
  for (const fitting of pipe.fittings ?? []) {
    if (fitting === valve) {
      const { leg, ...rest } = fitting;
      if (staysFirst) before.push({ ...rest, t: 1 });
      else after.push({ ...rest, t: 0 });
      continue;
    }
    const at = fitting.t * total;
    if (at < distance) before.push({ ...fitting, t: precise(at / distance) });
    else after.push({ ...fitting, t: precise((at - distance) / (total - distance)) });
  }
  const moved = new Set(after.map((fitting) => fitting.id));

  const spot = { x: point.x, y: point.y };
  const forward = !!valve && moved.has(valve.id);
  const first = { ...pipe, to: spot, points: freezeRoute(head), anchors: routeAnchors(head), corners: true, fittings: before };
  const second = {
    ...pipe,
    id: newId,
    from: forward ? spot : valve ? { pipe: pipe.id, ...spot, fitting: valve.id } : { pipe: pipe.id, ...spot },
    points: freezeRoute(tail),
    anchors: routeAnchors(tail),
    corners: true,
    fittings: after
  };

  const relink = (other, key) => {
    const end = other[key];
    if (end?.pipe !== pipe.id) return end;
    if (end.fitting !== undefined) return moved.has(end.fitting) ? { ...end, pipe: newId } : end;
    const path = routes.get(other.id);
    if (!path) return end;
    const hit = projectOnRoute(route, key === "from" ? path[0] : path[path.length - 1], 0);
    return hit && hit.t * total > distance + NEAR ? { ...end, pipe: newId } : end;
  };

  return shapes.flatMap((shape) => {
    if (shape.id === pipe.id) return [first, second];
    if (shape.kind !== "pipe" || (shape.from?.pipe !== pipe.id && shape.to?.pipe !== pipe.id)) return [shape];
    return [{ ...shape, from: relink(shape, "from"), to: relink(shape, "to") }];
  });
}

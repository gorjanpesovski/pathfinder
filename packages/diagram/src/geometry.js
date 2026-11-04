import { HYDRONIC_ELEMENTS, HYDRONIC_STYLE } from "./elements.js";
import { routePoint, pipeCrossings, routeSegments, segmentMark, orientAngle, fittingRotation, fittingSpot, isFreeEnd } from "./route.js";

export { orientAngle };

export function fittingPose(route, fitting){
  const point = fittingSpot(route, fitting);
  return { x: point.x, y: point.y, rotation: fittingRotation(route, fitting, point) };
}

export function fittingSize(fitting){
  const spec = HYDRONIC_ELEMENTS[fitting.type];
  const scale = fitting.scale ?? 1;
  return { width: spec.width * scale, height: spec.height * scale };
}

export function pipeWidthOf(pipe, style = HYDRONIC_STYLE){
  return pipe?.width ?? style.pipeWidth;
}

function pipeScale(pipe, style = HYDRONIC_STYLE){
  return pipeWidthOf(pipe, style) / style.pipeWidth;
}

function round2(value){
  return Math.round(value * 100) / 100;
}

function endArrows(pipe, route, size, bars, joined = () => false){
  if (route.length < 2) return [];
  const onBar = (point) => bars.some((bar) => point.x >= bar.x - 1 && point.x <= bar.x + bar.width + 1 && point.y >= bar.y - 1 && point.y <= bar.y + bar.height + 1);
  const held = (end) => (pipe.fittings ?? []).some((fitting) => HYDRONIC_ELEMENTS[fitting.type] && (end === "to" ? fitting.t >= 0.999 : fitting.t <= 0.001));
  const mark = (end, toward) => {
    const dx = toward.x - end.x;
    const dy = toward.y - end.y;
    const length = Math.hypot(dx, dy);
    if (length < size * 1.5) return null;
    return { ux: dx / length, uy: dy / length, x: round2(end.x + dx / length * size / 2), y: round2(end.y + dy / length * size / 2) };
  };
  const marks = [];
  const first = route[0];
  const last = route[route.length - 1];
  if (isFreeEnd(pipe.from) && !onBar(first) && !joined(first) && !held("from")) {
    const spot = mark(first, route[1]);
    if (spot) marks.push({ x: spot.x, y: spot.y, angle: Math.round(Math.atan2(spot.uy, spot.ux) * 180 / Math.PI), end: "from" });
  }
  if (isFreeEnd(pipe.to) && !onBar(last) && !joined(last) && !held("to")) {
    const spot = mark(last, route[route.length - 2]);
    if (spot) marks.push({ x: spot.x, y: spot.y, angle: Math.round(Math.atan2(-spot.uy, -spot.ux) * 180 / Math.PI), end: "to" });
  }
  return marks;
}

const JUNCTION_CLEAR = 4;

function straightRuns(pieces){
  const parent = pieces.map((_, index) => index);
  const find = (index) => parent[index] === index ? index : (parent[index] = find(parent[index]));
  const near = (p, q) => Math.abs(p.x - q.x) < 0.5 && Math.abs(p.y - q.y) < 0.5;
  for (let i = 0; i < pieces.length; i += 1) {
    for (let j = i + 1; j < pieces.length; j += 1) {
      const a = pieces[i].segment;
      const b = pieces[j].segment;
      if (a.length === 0 || b.length === 0 || Math.round(a.angle) !== Math.round(b.angle) || pieces[i].pipe.medium !== pieces[j].pipe.medium) continue;
      if (near(a.b, b.a) || near(b.b, a.a)) parent[find(i)] = find(j);
    }
  }
  const runs = new Map();
  pieces.forEach((piece, index) => {
    const root = find(index);
    if (!runs.has(root)) runs.set(root, []);
    runs.get(root).push(piece);
  });
  return [...runs.values()];
}

export function pipeDecorations(pipes, style = HYDRONIC_STYLE, bars = []){
  const crossings = pipeCrossings(pipes.map(({ pipe, route }) => ({ id: pipe.id, route })));
  const byId = new Map(pipes.map(({ pipe }) => [pipe.id, pipe]));
  const margin = style.gapSize - style.pipeWidth;
  for (const crossing of crossings) {
    crossing.size = Math.max(pipeWidthOf(byId.get(crossing.upper), style), pipeWidthOf(byId.get(crossing.lower), style)) + margin;
  }
  const junctions = [];
  for (const { pipe, route } of pipes) {
    const extra = { radius: style.junctionRadius, stroke: style.junctionWidth };
    if (pipe.from?.pipe !== undefined && pipe.from.fitting === undefined) junctions.push({ pipeId: pipe.id, host: pipe.from.pipe, x: route[0].x, y: route[0].y, ...extra });
    if (pipe.to?.pipe !== undefined && pipe.to.fitting === undefined) junctions.push({ pipeId: pipe.id, host: pipe.to.pipe, x: route[route.length - 1].x, y: route[route.length - 1].y, ...extra });
  }
  const touching = (point, self) => pipes.some(({ pipe, route }) => pipe.id !== self && route.some((spot, index) => {
    if (Math.abs(spot.x - point.x) < 1 && Math.abs(spot.y - point.y) < 1) return true;
    const next = route[index + 1];
    if (!next) return false;
    const across = Math.abs((next.x - spot.x) * (point.y - spot.y) - (next.y - spot.y) * (point.x - spot.x)) < 1;
    const within = point.x >= Math.min(spot.x, next.x) - 1 && point.x <= Math.max(spot.x, next.x) + 1 && point.y >= Math.min(spot.y, next.y) - 1 && point.y <= Math.max(spot.y, next.y) + 1;
    return across && within;
  }));
  const arrows = new Map();
  const pieces = [];
  for (const { pipe, route } of pipes) {
    const size = style.arrowSize * pipeScale(pipe, style);
    const avoid = [
      ...(pipe.fittings ?? []).filter((fitting) => HYDRONIC_ELEMENTS[fitting.type]).map((fitting) => {
        const reach = fittingSize(fitting);
        return { ...fittingPose(route, fitting), radius: Math.max(reach.width, reach.height) / 2 + size * 2.5 };
      }),
      ...crossings.filter((crossing) => crossing.upper === pipe.id || crossing.lower === pipe.id),
      ...junctions.filter((junction) => junction.host === pipe.id || junction.pipeId === pipe.id).map((junction) => ({ x: junction.x, y: junction.y, radius: size * JUNCTION_CLEAR }))
    ];
    const ends = pipe.branchOf !== undefined ? [] : endArrows(pipe, route, size, bars, (point) => touching(point, pipe.id));
    arrows.set(pipe.id, ends.map((mark) => ({ ...mark, size })));
    const list = routeSegments(route);
    list.forEach((segment, index) => {
      const ended = ends.some((end) => (end.end === "from" && index === 0) || (end.end === "to" && index === list.length - 1));
      pieces.push({ pipe, segment, size, avoid, ended, minLength: Math.max(40, 100 * pipeScale(pipe, style)) });
    });
  }
  for (const run of straightRuns(pieces)) {
    if (run.some((piece) => piece.ended)) continue;
    const longest = [...run].sort((a, b) => b.segment.length - a.segment.length);
    for (const piece of longest) {
      if (piece.segment.length < piece.minLength) break;
      const mark = segmentMark(piece.segment, piece.avoid, piece.size * 1.8);
      if (!mark) continue;
      arrows.get(piece.pipe.id).push({ ...mark, size: piece.size });
      break;
    }
  }
  return { crossings, junctions, arrows };
}

import { pageIndex } from "@pathfinder/diagram/electric/sheet.js";
import { pruneDangling, isFreeEnd } from "@pathfinder/diagram/route.js";
import { isPowerShape, powerPageCount } from "./power.js";

/* A generated controller moves its terminals around, so its ports are found by the printed terminal name. */
function terminalName(shape, end){
  return end.side === "bottom" ? shape.params?.terminals?.[Math.round(end.offset / 20) - 1] ?? "" : "";
}

function endKey(end, byId){
  if (!end) return "";
  if (isFreeEnd(end)) return "free";
  if (end.pipe !== undefined) return `on ${byId.get(end.pipe)?.medium ?? ""}`;
  const shape = byId.get(end.id);
  const name = shape?.type === "controller" ? terminalName(shape, end) : "";
  return name ? `${shape.name} ${name}` : `${shape?.source?.key} ${end.side} ${end.offset}`;
}

/* Generated wires have no key of their own: a wire is known by its two ends, a bus by the device that feeds it, a rail by its height and page. */
function pipeKeys(shapes, byId, pageOf){
  const feeders = new Map();
  for (const shape of shapes) if (shape.kind === "pipe" && shape.to?.pipe !== undefined && shape.from?.id !== undefined) feeders.set(shape.to.pipe, endKey(shape.from, byId));
  const keys = new Map();
  for (const shape of shapes) {
    if (shape.kind !== "pipe") continue;
    if (!isFreeEnd(shape.from) || !isFreeEnd(shape.to)) keys.set(shape.id, `wire ${endKey(shape.from, byId)} > ${endKey(shape.to, byId)}`);
    else if (feeders.has(shape.id)) keys.set(shape.id, `bus ${feeders.get(shape.id)}`);
    else keys.set(shape.id, `rail ${shape.medium} ${shape.from.y} ${pageOf(shape.from.x)}`);
  }
  return keys;
}

/* Moves everything the user drew over to the newly generated pages: notes stay on their page, wires stay on their device. */
export function carryOver(current, generated, pages, paper){
  const stride = paper.width + paper.gap;
  const old = current.filter(isPowerShape);
  const oldById = new Map(old.map((shape) => [shape.id, shape]));
  const total = powerPageCount(old, paper);
  const power = powerPageCount(old.filter((shape) => !shape.source.control), paper);
  const newPage = (page) => {
    if (page < 0) return page;
    if (page < power) return Math.min(page, pages.power - 1);
    if (page < total) return pages.control ? pages.power + Math.min(page - power, pages.control - 1) : pages.power - 1;
    return page - total + pages.power + pages.control;
  };
  const shiftAt = (x) => {
    const page = pageIndex(x, paper);
    return (newPage(page) - page) * stride;
  };

  const newById = new Map(generated.map((shape) => [shape.id, shape]));
  const newByKey = new Map(generated.filter((shape) => shape.source?.key).map((shape) => [shape.source.key, shape]));
  const oldPipeKeys = pipeKeys(old, oldById, (x) => newPage(pageIndex(x, paper)));
  const newPipes = new Map();
  for (const [id, key] of pipeKeys(generated, newById, (x) => pageIndex(x, paper))) newPipes.set(key, [...(newPipes.get(key) ?? []), newById.get(id)]);

  const newDevice = (end) => {
    const before = oldById.get(end.id);
    const same = newByKey.get(before.source?.key);
    const name = before.type === "controller" ? terminalName(before, end) : "";
    if (name) {
      const boxes = [same, ...generated.filter((shape) => shape.type === "controller" && shape.name === before.name)].filter(Boolean);
      const box = boxes.find((shape) => shape.params.terminals.includes(name));
      return box ? { shape: box, end: { ...end, id: box.id, offset: (box.params.terminals.indexOf(name) + 1) * 20 } } : null;
    }
    if (!same) return null;
    const length = end.side === "left" || end.side === "right" ? same.height : same.width;
    return end.offset < length ? { shape: same, end: { ...end, id: same.id } } : null;
  };
  const spot = (shape, end) => ({
    x: shape.x + (end.side === "left" ? 0 : end.side === "right" ? shape.width : end.offset),
    y: shape.y + (end.side === "top" ? 0 : end.side === "bottom" ? shape.height : end.offset)
  });
  const deviceMove = (end) => {
    const next = newDevice(end);
    if (!next) return null;
    const from = spot(oldById.get(end.id), end);
    const to = spot(next.shape, next.end);
    return { end: next.end, dx: to.x - from.x, dy: to.y - from.y };
  };
  const tapMove = (end) => {
    const host = oldById.get(end.pipe);
    const start = isFreeEnd(host.from) ? host.from.x + shiftAt(host.from.x) : 0;
    const next = (newPipes.get(oldPipeKeys.get(host.id)) ?? []).reduce((best, pipe) => !best || Math.abs(pipe.from.x - start) < Math.abs(best.from.x - start) ? pipe : best, null);
    if (!next) return null;
    const attached = [host.from, host.to].find((entry) => entry?.id !== undefined);
    const move = attached ? deviceMove(attached) : { dx: shiftAt(end.x), dy: 0 };
    if (!move) return null;
    return { end: { ...end, pipe: next.id, x: end.x + move.dx, y: end.y + move.dy }, dx: move.dx, dy: move.dy };
  };
  const byId = new Map(current.map((shape) => [shape.id, shape]));
  const moveEnd = (end) => {
    if (!end) return null;
    if (end.id !== undefined) {
      if (oldById.has(end.id)) return deviceMove(end);
      const shape = byId.get(end.id);
      return { end, dx: shape ? shiftAt(shape.x + shape.width / 2) : 0, dy: 0 };
    }
    if (end.pipe !== undefined && oldById.has(end.pipe)) return tapMove(end);
    const dx = shiftAt(end.x);
    return { end: { ...end, x: end.x + dx }, dx, dy: 0 };
  };

  const kept = [];
  let lost = 0;
  for (const shape of current) {
    if (oldById.has(shape.id)) continue;
    if (shape.kind !== "pipe") {
      const anchor = Number.isFinite(shape.x) ? shape.x + (shape.kind === "equipment" ? shape.width / 2 : 0) : shape.points?.[0]?.x;
      const dx = Number.isFinite(anchor) ? shiftAt(anchor) : 0;
      if (dx && Number.isFinite(shape.x)) shape.x += dx;
      if (dx && Array.isArray(shape.points)) shape.points = shape.points.map((point) => Number.isFinite(point?.x) ? { ...point, x: point.x + dx } : point);
      kept.push(shape);
      continue;
    }
    const from = moveEnd(shape.from);
    const to = moveEnd(shape.to);
    if (!from || !to) {
      lost += 1;
      continue;
    }
    const together = from.dx === to.dx && from.dy === to.dy;
    shape.points = together ? (shape.points ?? []).map((point) => ({ ...point, x: point.x + from.dx, y: point.y + from.dy })) : [];
    shape.from = from.end;
    shape.to = to.end;
    kept.push(shape);
  }
  const shapes = pruneDangling([...generated, ...kept]);
  return { shapes, lost: lost + generated.length + kept.length - shapes.length };
}

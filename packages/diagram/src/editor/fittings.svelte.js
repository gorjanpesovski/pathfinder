import { copyFittings, pasteTargets } from "../fittingPaste.js";
import { nextFittingName } from "../fittingLabel.js";
import { readoutSpec, meterOptions, meterReadouts, readoutScaleOf, readoutExtent, readoutRows } from "../readout.js";
import { fittingBox, fittingTargets } from "../fittingAlign.js";
import { dragPointer, unionBox } from "@pathfinder/core/tools/move.js";
import { HYDRONIC_ELEMENTS } from "../elements.js";
import { contains, alignOffsets, distributeOffsets } from "@pathfinder/core/tools/align.js";
import { fittingPose, orientAngle } from "../geometry.js";
import { projectOnRoute, cornerLegs, routePoint, isFreeEnd } from "../route.js";
import { valveCorner, valveJunction, cornerFlip } from "../valvePorts.js";
import { placeSensors } from "../meter.js";
import { tidyPipe } from "../autoroute.js";

export function createFittings(ctx){
  function copyFittingSelection(event){
    if (!ctx.fittingGroup.length || ctx.selectionIds.length) return false;
    ctx.clipboardFittings = copyFittings(ctx.fittingGroup.map(({ pipe, fitting }) => ({ pipe, fitting: $state.snapshot(fitting) })), ctx.pipeRoutes);
    ctx.clipboardShapes = null;
    ctx.clipboardFurniture = null;
    ctx.clipboardToken = `${Date.now()}`;
    ctx.pasteCount = 0;
    event.clipboardData?.setData("text/plain", ctx.CLIPBOARD_PREFIX + ctx.clipboardToken);
    event.preventDefault();
    return true;
  }

  function pasteFittings(){
    ctx.pasteCount += 1;
    const byId = new Map(ctx.shapes.map((shape) => [shape.id, shape]));
    const targets = pasteTargets(ctx.clipboardFittings, {
      routes: ctx.pipeRoutes,
      isOpen: (id) => byId.get(id)?.kind === "pipe" && !byId.get(id).locked,
      pointer: ctx.pointer,
      radius: Math.max(24, 30 / ctx.viewport.zoom),
      count: ctx.pasteCount
    });
    const placed = [];
    const renamed = new Map(ctx.clipboardFittings.map((item) => [item.fitting.id, ctx.nextId++]));
    ctx.clipboardFittings.forEach((item, index) => {
      const target = targets[index];
      const host = target ? byId.get(target.pipeId) : null;
      if (!host) return;
      const id = renamed.get(item.fitting.id);
      const { meterOf, ...copy } = structuredClone(item.fitting);
      const name = item.fitting.name === "" ? "" : nextFittingName(item.fitting.type, ctx.shapes);
      host.fittings = [...(host.fittings ?? []), { ...copy, id, t: target.t, name, ...(renamed.has(meterOf) ? { meterOf: renamed.get(meterOf) } : {}) }];
      placed.push({ pipeId: host.id, fittingId: id });
    });
    if (!placed.length) return;
    if (ctx.tool !== "select") ctx.pickTool("select");
    ctx.selectedId = null;
    ctx.clearSubSelection();
    ctx.selectedFitting = placed[placed.length - 1];
    ctx.extraFittings = placed.slice(0, -1);
  }

  function setFittingReadout(value){
    if (!ctx.activeFitting) return;
    for (const { fitting } of ctx.fittingGroup) {
      if (!readoutSpec(fitting.type) || meterOptions(fitting.type).length) continue;
      fitting.readout = value;
      if (value === "none") delete fitting.readoutOffset;
    }
  }

  function keepReadoutGap(offset, before, after){
    const shift = (value, from, to) => Math.abs(value) >= from / 2 ? value + Math.sign(value) * (to - from) / 2 : value;
    return { x: Math.round(shift(offset.x, before.width, after.width)), y: Math.round(shift(offset.y, before.height, after.height)) };
  }

  function setMeterReadout(id){
    const meters = ctx.fittingGroup.filter(({ fitting }) => meterOptions(fitting.type).some((option) => option.id === id));
    if (!meters.length) return;
    const on = !meters.every(({ fitting }) => meterReadouts(fitting).includes(id));
    for (const { fitting } of meters) {
      const scale = readoutScaleOf(fitting);
      const before = readoutExtent(readoutRows(fitting), scale);
      const kept = meterReadouts(fitting).filter((entry) => entry !== id);
      fitting.readouts = meterOptions(fitting.type).map((option) => option.id).filter((entry) => kept.includes(entry) || (on && entry === id));
      fitting.readout = fitting.readouts.length ? "value" : "none";
      const after = readoutExtent(readoutRows(fitting), scale);
      if (fitting.readoutOffset && after.height && before.height) fitting.readoutOffset = keepReadoutGap(fitting.readoutOffset, before, after);
    }
  }

  function resetReadoutPosition(){
    for (const { fitting } of ctx.fittingGroup) delete fitting.readoutOffset;
  }

  function setFittingName(value){
    const entry = ctx.activeFitting;
    if (!entry) return;
    entry.fitting.name = value.trim();
  }

  function setReadoutScale(value){
    ctx.editKey = "readoutScale";
    for (const { fitting } of ctx.fittingGroup) if (readoutSpec(fitting.type)) fitting.readoutScale = value;
  }

  function setFittingScale(value){
    if (!ctx.activeFitting) return;
    ctx.editKey = "fittingScale";
    for (const { fitting } of ctx.fittingGroup) fitting.scale = value;
  }

  function setFittingNameSize(value){
    ctx.editKey = "fitting-name-size";
    for (const { fitting } of ctx.fittingGroup) fitting.nameSize = value;
  }

  function sameFitting(a, b){
    return a.pipeId === b.pipeId && a.fittingId === b.fittingId;
  }

  function fittingsIn(box){
    const keys = [];
    for (const pipe of ctx.shapes) {
      if (pipe.kind !== "pipe" || pipe.locked) continue;
      const route = ctx.pipeRoutes.get(pipe.id);
      if (!route) continue;
      for (const fitting of pipe.fittings ?? []) if (HYDRONIC_ELEMENTS[fitting.type] && contains(box, fittingBox(route, fitting))) keys.push({ pipeId: pipe.id, fittingId: fitting.id });
    }
    return keys;
  }

  function beginFittingDrag(event, pipe, fittingId){
    const key = { pipeId: pipe.id, fittingId };
    const current = ctx.fittingGroup.map((entry) => ({ pipeId: entry.pipe.id, fittingId: entry.fitting.id }));
    const inside = current.some((entry) => sameFitting(entry, key));
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      const next = inside ? current.filter((entry) => !sameFitting(entry, key)) : [...current, key];
      ctx.clearShapeSubSelection();
      ctx.selectedFitting = null;
      ctx.extraFittings = [];
      if (next.length) {
        ctx.selectedFitting = next[next.length - 1];
        ctx.extraFittings = next.slice(0, -1);
      }
      return;
    }
    if (inside && (current.length > 1 || ctx.selectionIds.length > 0)) {
      beginFittingGroupDrag(event, key, current.filter((entry) => !sameFitting(entry, key)));
      return;
    }
    beginFittingSingleDrag(event, pipe, fittingId);
  }

  function beginFittingGroupDrag(event, key, rest){
    ctx.clearShapeSubSelection();
    ctx.selectedFitting = key;
    ctx.extraFittings = rest;
    const members = [key, ...rest].map((entry) => {
      const host = ctx.shapeById(entry.pipeId);
      const fitting = host?.fittings?.find((item) => item.id === entry.fittingId);
      const route = ctx.pipeRoutes.get(entry.pipeId);
      if (!host || !fitting || !route) return null;
      return { host, fitting, start: fittingPose(route, fitting), size: (HYDRONIC_ELEMENTS[fitting.type]?.width ?? 0) * (fitting.scale ?? 1) };
    }).filter(Boolean);
    const origin = ctx.toCanvas(event);
    if (!origin || !members.length) return;

    ctx.history.beginGesture();
    dragPointer(ctx.svgEl, event, {
      onmove: (next) => {
        const point = ctx.toCanvas(next);
        if (!point) return;
        for (const member of members) {
          const route = ctx.pipeRoutes.get(member.host.id);
          if (!route) continue;
          const hit = projectOnRoute(route, { x: member.start.x + point.x - origin.x, y: member.start.y + point.y - origin.y }, member.size);
          if (hit) member.fitting.t = ctx.round4(hit.t);
        }
      },
      onend: () => ctx.history.endGesture()
    });
  }

  function alignFittings(mode){
    const members = ctx.fittingGroup.map(({ pipe, fitting }) => ({ route: ctx.pipeRoutes.get(pipe.id), fitting })).filter((member) => member.route);
    const boxes = members.map((member) => fittingBox(member.route, member.fitting));
    applyFittingTargets(members, fittingTargets(members, alignOffsets(boxes, mode, unionBox(boxes))));
  }

  function distributeFittings(axis){
    const members = ctx.fittingGroup.map(({ pipe, fitting }) => ({ route: ctx.pipeRoutes.get(pipe.id), fitting })).filter((member) => member.route);
    const boxes = members.map((member) => fittingBox(member.route, member.fitting));
    applyFittingTargets(members, fittingTargets(members, distributeOffsets(boxes, axis)));
  }

  function applyFittingTargets(members, targets){
    members.forEach((member, index) => {
      if (targets[index] !== null) member.fitting.t = targets[index];
    });
  }

  function beginFittingSingleDrag(event, pipe, fittingId){
    ctx.selectedId = null;
    ctx.clearSubSelection();
    ctx.selectedFitting = { pipeId: pipe.id, fittingId };
    let fitting = pipe.fittings?.find((entry) => entry.id === fittingId);
    if (!fitting) return;
    const size = (HYDRONIC_ELEMENTS[fitting.type]?.width ?? 0) * (fitting.scale ?? 1);
    if (beginJointDrag(event, pipe, fitting, size)) return;
    const roaming = fitting.meterOf !== undefined;
    let host = pipe;

    ctx.history.beginGesture();
    dragPointer(ctx.svgEl, event, {
      onmove: (next) => {
        const point = ctx.toCanvas(next);
        if (!point) return;
        if (roaming) {
          const jump = ctx.nearestHydronicPipe(point, size);
          if (jump && jump.pipe !== host) {
            const moved = { ...$state.snapshot(fitting), t: ctx.round4(jump.hit.t) };
            host.fittings = host.fittings.filter((entry) => entry.id !== moved.id);
            jump.pipe.fittings = [...(jump.pipe.fittings ?? []), moved];
            host = jump.pipe;
            fitting = host.fittings.find((entry) => entry.id === moved.id);
            ctx.selectedFitting = { pipeId: host.id, fittingId };
            return;
          }
        }
        const route = ctx.pipeRoutes.get(host.id);
        if (!route) return;
        const joint = HYDRONIC_ELEMENTS[fitting.type]?.junction
          ? valveJunction(point, ctx.shapes, ctx.pipeRoutes, Math.max(10, 14 / ctx.viewport.zoom), fitting.type, orientAngle)
          : null;
        const neighbour = joint && joint.pipeId !== host.id && [host.from, host.to].some((end) => end?.pipe === joint.pipeId && end.fitting === undefined)
          ? ctx.shapeById(joint.pipeId) : null;
        if (neighbour && !neighbour.locked) {
          const { leg, ...rest } = $state.snapshot(fitting);
          const moved = { ...rest, t: Math.round(joint.t * 1000000) / 1000000, flip: joint.flip };
          host.fittings = host.fittings.filter((entry) => entry.id !== moved.id);
          neighbour.fittings = [...(neighbour.fittings ?? []), moved];
          for (const other of ctx.shapes) {
            if (other.kind !== "pipe") continue;
            for (const end of ["from", "to"]) if (other[end]?.fitting === moved.id) other[end] = { ...other[end], pipe: neighbour.id };
          }
          host = neighbour;
          fitting = host.fittings.find((entry) => entry.id === moved.id);
          ctx.selectedFitting = { pipeId: host.id, fittingId };
          return;
        }
        if (joint?.pipeId === host.id) {
          fitting.t = Math.round(joint.t * 1000000) / 1000000;
          fitting.flip = joint.flip;
          delete fitting.leg;
          return;
        }
        const corner = HYDRONIC_ELEMENTS[fitting.type]?.junction
          ? valveCorner(point, new Map([[host.id, route]]), Math.max(10, 14 / ctx.viewport.zoom), fitting.type, orientAngle, fitting.leg ?? "before")
          : null;
        if (corner) {
          Object.assign(fitting, { t: corner.t, flip: corner.flip, leg: corner.leg });
          return;
        }
        const hit = projectOnRoute(route, point, size);
        if (!hit) return;
        fitting.t = ctx.round4(hit.t);
        delete fitting.leg;
      },
      onend: () => {
        if (HYDRONIC_ELEMENTS[fitting.type]?.junction) joinValve(host, fitting);
        ctx.history.endGesture();
      }
    });
  }

  function jointEnd(pipe, fitting){
    if (!HYDRONIC_ELEMENTS[fitting.type]?.junction) return null;
    if (fitting.t >= 0.999 && isFreeEnd(pipe.to)) return "to";
    if (fitting.t <= 0.001 && isFreeEnd(pipe.from)) return "from";
    return null;
  }

  function beginJointDrag(event, pipe, fitting, size){
    const key = jointEnd(pipe, fitting);
    const route = ctx.pipeRoutes.get(pipe.id);
    if (!key || !route || route.length < 2) return false;
    const spot = key === "to" ? route[route.length - 1] : route[0];
    const inner = key === "to" ? route[route.length - 2] : route[0 + 1];
    const axis = Math.abs(spot.x - inner.x) > Math.abs(spot.y - inner.y) ? "x" : "y";
    const across = axis === "x" ? "y" : "x";
    const outward = Math.sign(spot[axis] - inner[axis]) || 1;
    const near = (point) => Math.abs(point.x - spot.x) < 0.5 && Math.abs(point.y - spot.y) < 0.5;
    const mates = [];
    let limit = Infinity;
    for (const other of ctx.shapes) {
      if (other.kind !== "pipe" || other.id === pipe.id) continue;
      const path = ctx.pipeRoutes.get(other.id);
      if (!path || path.length < 2) continue;
      for (const end of ["from", "to"]) {
        const joined = other[end]?.pipe === pipe.id && other[end]?.fitting === fitting.id;
        const touching = isFreeEnd(other[end]) && near(other[end]);
        if (!joined && !touching) continue;
        if (touching) mates.push({ pipe: other, end });
        const next = end === "from" ? path[1] : path[path.length - 2];
        const ahead = (next[axis] - spot[axis]) * outward;
        if (Math.abs(next[across] - spot[across]) < 0.5 && ahead > 0) limit = Math.min(limit, ahead);
      }
    }
    const low = -Math.max(0, Math.abs(spot[axis] - inner[axis]) - size / 2);
    const high = Number.isFinite(limit) ? Math.max(0, limit - size / 2) : Infinity;
    const start = ctx.toCanvas(event);
    if (!start) return true;

    ctx.history.beginGesture();
    dragPointer(ctx.svgEl, event, {
      onmove: (next) => {
        const point = ctx.toCanvas(next);
        if (!point) return;
        const shift = Math.min(high, Math.max(low, (point[axis] - start[axis]) * outward));
        const moved = { ...spot, [axis]: ctx.round2(spot[axis] + shift * outward) };
        pipe[key] = { x: moved.x, y: moved.y };
        for (const mate of mates) mate.pipe[mate.end] = { x: moved.x, y: moved.y };
      },
      onend: () => ctx.history.endGesture()
    });
    return true;
  }

  function turnFitting(){
    for (const { pipe, fitting } of ctx.turnable) {
      const route = ctx.pipeRoutes.get(pipe.id);
      if (jointEnd(pipe, fitting)) {
        fitting.rotation = (fittingPose(route, fitting).rotation + 270) % 360;
        const tidy = tidyPipe($state.snapshot(ctx.shapes), pipe.id);
        if (tidy) Object.assign(pipe, tidy);
        continue;
      }
      const legs = cornerLegs(route, routePoint(route, fitting.t));
      const leg = fitting.leg === "after" ? "before" : "after";
      const flip = cornerFlip(fitting.type, legs, leg, orientAngle);
      if (flip === undefined) continue;
      Object.assign(fitting, { leg, flip });
    }
  }

  function flipFitting(){
    const corners = new Set(ctx.turnable.map(({ fitting }) => fitting.id));
    for (const { fitting } of ctx.fittingGroup) {
      if (HYDRONIC_ELEMENTS[fitting.type]?.orient === "upright" || corners.has(fitting.id)) continue;
      if (Number.isFinite(fitting.rotation)) fitting.rotation = (fitting.rotation + 180) % 360;
      else fitting.flip = !fitting.flip;
    }
  }

  function removeFitting(){
    if (!ctx.activeFitting) return;
    const gone = new Set(ctx.fittingGroup.map(({ fitting }) => fitting.id));
    for (const shape of ctx.shapes) {
      if (shape.kind !== "pipe" || !(shape.fittings ?? []).some((entry) => gone.has(entry.id) || gone.has(entry.meterOf))) continue;
      shape.fittings = shape.fittings.filter((entry) => !gone.has(entry.id) && !gone.has(entry.meterOf));
    }
    ctx.selectedFitting = null;
    ctx.extraFittings = [];
  }

  function placeFitting(id, target){
    const spec = HYDRONIC_ELEMENTS[target.fitting.type];
    const fitting = { id, ...target.fitting, name: nextFittingName(target.fitting.type, ctx.shapes) };
    if (spec.measures) Object.assign(fitting, { readout: "value", readouts: [spec.measures[0]] });
    const entries = spec.sensors ? [...ctx.pipeRoutes].map(([pipeId, route]) => ({ pipe: ctx.shapeById(pipeId), route })).filter((entry) => entry.pipe) : [];
    const spots = spec.sensors ? placeSensors(entries, target.pipe.id, fitting) : [];
    const across = spots.find((spot) => spot.pipeId !== target.pipe.id);
    if (across) fitting.nameAnchor = ctx.meterNameAnchor(fitting, target.pipe.id, across);
    target.pipe.fittings = [...(target.pipe.fittings ?? []), fitting];
    if (spec.junction) joinValve(target.pipe, fitting);
    for (const spot of spots) {
      const host = ctx.shapeById(spot.pipeId);
      host.fittings = [...(host.fittings ?? []), { id: ctx.nextId++, type: "meterSensor", t: spot.t, name: "", meterOf: id }];
    }
  }

  function joinValve(host, fitting){
    const route = ctx.pipeRoutes.get(host.id);
    if (!route) return;
    const spot = fittingPose(route, fitting);
    for (const shape of ctx.shapes) {
      if (shape.kind !== "pipe" || shape.id === host.id) continue;
      for (const key of ["from", "to"]) {
        const end = shape[key];
        if (end?.pipe !== host.id || end.fitting !== undefined || Math.hypot(end.x - spot.x, end.y - spot.y) > 1) continue;
        shape[key] = { pipe: host.id, x: spot.x, y: spot.y, fitting: fitting.id };
      }
    }
  }

  function commitFittingRename(value){
    const entry = ctx.renamingFittingEntry;
    ctx.renamingFitting = null;
    if (!entry) return;
    entry.fitting.name = value.trim();
  }

  return { jointEnd, copyFittingSelection, pasteFittings, setFittingReadout, keepReadoutGap, setMeterReadout, resetReadoutPosition, setFittingName, setReadoutScale, setFittingScale, setFittingNameSize, sameFitting, fittingsIn, beginFittingDrag, beginFittingGroupDrag, alignFittings, distributeFittings, applyFittingTargets, beginFittingSingleDrag, turnFitting, flipFitting, removeFitting, placeFitting, joinValve, commitFittingRename };
}

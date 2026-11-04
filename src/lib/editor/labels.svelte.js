import { elementBox, elementLabel, hasNameLabel, labelBox, labelCentre, nameAnchorAt, textWidth } from "@pathfinder/diagram/label.js";
import { fittingLabel } from "@pathfinder/diagram/fittingLabel.js";
import { fittingBox } from "@pathfinder/diagram/fittingAlign.js";
import { labelPoint, roomLabelPoint, thermostatRect, thermostatGlobalScale, thermostatInside } from "@pathfinder/floorplan/rooms.js";
import { outlinePoints } from "@pathfinder/core/tools/path.js";
import { pointInPolygon } from "@pathfinder/core/tools/polygon.js";
import { alignOffsets, distributeOffsets } from "@pathfinder/core/tools/align.js";
import { dragPointer, unionBox } from "@pathfinder/core/tools/move.js";

export function sameLabel(a, b){
  return a.kind === b.kind && a.shapeId === b.shapeId && (a.fittingId ?? null) === (b.fittingId ?? null);
}

export function createLabels(ctx){
  function selector(key){
    if (key.kind === "room") return `text[data-room-label][data-shape-id="${key.shapeId}"]`;
    if (key.fittingId === null) return `text[data-element-label][data-shape-id="${key.shapeId}"]`;
    return `text[data-fitting-label][data-fitting-id="${key.fittingId}"]`;
  }

  function drawnBox(key){
    const boxes = [...(ctx.svgEl?.querySelectorAll(selector(key)) ?? [])]
      .filter((node) => node instanceof SVGGraphicsElement)
      .map((node) => node.getBBox())
      .filter((box) => box.width || box.height)
      .map((box) => ({ x: box.x, y: box.y, width: box.width, height: box.height }));
    return boxes.length ? unionBox(boxes) : null;
  }

  function resolve(key){
    const owner = ctx.shapeById(key.shapeId);
    if (!owner || owner.locked) return null;
    if (key.kind === "thermostat") {
      if (owner.kind !== "room" || !owner.regulated) return null;
      const card = thermostatRect(owner, ctx.roomStyle, thermostatGlobalScale(ctx.shapes, ctx.roomStyle));
      const offset = { dx: owner.thermostat?.dx ?? 0, dy: owner.thermostat?.dy ?? 0 };
      const fitted = !!owner.thermostatLeader || thermostatInside(owner, ctx.roomStyle, card.scale, offset);
      return { key, owner, offset, scale: card.scale, fitted, box: { x: card.x, y: card.y, width: card.width, height: card.height } };
    }
    if (key.kind === "room") {
      if (owner.kind !== "room" || owner.hideName || owner.regulated || !owner.name) return null;
      const centre = roomLabelPoint(owner, ctx.roomStyle);
      const size = owner.labelSize ?? ctx.roomStyle.labelSize;
      const width = textWidth(owner.name, size);
      return { key, owner, centre, box: drawnBox(key) ?? { x: centre.x - width / 2, y: centre.y - size * 0.8, width, height: size } };
    }
    if (key.kind === "readout") {
      const fitting = owner.fittings?.find((entry) => entry.id === key.fittingId);
      const box = ctx.readoutBoxes.get(key.fittingId);
      if (!fitting || !box) return null;
      return { key, owner, fitting, readout: box, box: { x: box.x, y: box.y, width: box.width, height: box.height } };
    }
    if (key.fittingId === null) {
      if (owner.kind !== "equipment" || !owner.name || !hasNameLabel(owner)) return null;
      const label = elementLabel(owner);
      const drawn = drawnBox(key);
      const width = drawn?.width ?? textWidth(owner.name, label.size);
      return { key, owner, target: owner, frame: elementBox(owner), label, width, centre: labelCentre(label, width), box: drawn ?? labelBox(label, width) };
    }
    const fitting = owner.fittings?.find((entry) => entry.id === key.fittingId);
    const route = ctx.pipeRoutes.get(owner.id);
    if (!fitting || !route || !fitting.name) return null;
    const label = fittingLabel(route, fitting, ctx.fittingNames.get(fitting.id));
    const drawn = drawnBox(key);
    const width = drawn?.width ?? textWidth(fitting.name, label.size);
    return { key, owner, target: fitting, frame: fittingBox(route, fitting), label, width, centre: labelCentre(label, width), box: drawn ?? labelBox(label, width) };
  }

  function shift(entry, dx, dy, free = false){
    if (entry.key.kind === "thermostat") {
      const room = entry.owner;
      const next = { dx: ctx.round2(entry.offset.dx + dx), dy: ctx.round2(entry.offset.dy + dy) };
      if (!room.thermostatLeader && !thermostatInside(room, ctx.roomStyle, entry.scale, next)) {
        if (free) room.thermostatLeader = { ...entry.offset };
        else if (entry.fitted) return;
      }
      room.thermostat = next;
      return;
    }
    if (entry.key.kind === "room") {
      const base = labelPoint(entry.owner);
      const next = { dx: ctx.round2(entry.centre.x - base.x + dx), dy: ctx.round2(entry.centre.y - base.y + dy) };
      if (pointInPolygon({ x: base.x + next.dx, y: base.y + next.dy }, outlinePoints(entry.owner))) entry.owner.labelOffset = next;
      return;
    }
    if (entry.key.kind === "readout") {
      const box = entry.readout;
      entry.fitting.readoutOffset = { x: ctx.round2(box.x + box.width / 2 - box.pose.x + dx), y: ctx.round2(box.y + box.height / 2 - box.pose.y + dy) };
      return;
    }
    delete entry.target.nameOffset;
    entry.target.nameAnchor = nameAnchorAt(entry.frame, { x: entry.centre.x + dx, y: entry.centre.y + dy }, entry.width, entry.label.height);
  }

  function activeLabels(){
    return ctx.selectedLabels.map(resolve).filter(Boolean);
  }

  function labelSelected(key){
    return ctx.selectedLabels.some((entry) => sameLabel(entry, key));
  }

  function toggleLabel(key){
    ctx.selectedLabels = labelSelected(key) ? ctx.selectedLabels.filter((entry) => !sameLabel(entry, key)) : [...ctx.selectedLabels, key];
  }

  function onlyLabel(key){
    ctx.selectedId = null;
    ctx.selectedIds = [];
    ctx.clearSubSelection();
    ctx.selectedLabels = [key];
  }

  function pressLabel(event, key){
    const adding = event.ctrlKey || event.metaKey || event.shiftKey;
    const picked = labelSelected(key);
    const grouped = picked && ctx.selectedLabels.length > 1;
    if (adding && !picked) ctx.selectedLabels = [...ctx.selectedLabels, key];
    else if (!adding && !grouped) onlyLabel(key);
    const members = activeLabels();
    const start = ctx.toCanvas(event);
    if (!start || !members.length) return;
    const step = ctx.snapToGrid ? ctx.gridSize / 2 : 1;
    let moved = false;

    ctx.history.beginGesture();
    dragPointer(ctx.svgEl, event, {
      onmove: (next) => {
        const point = ctx.toCanvas(next);
        if (!point) return;
        const locked = next.ctrlKey || next.metaKey;
        const across = Math.abs(point.x - start.x) >= Math.abs(point.y - start.y);
        const dx = locked && !across ? 0 : point.x - start.x;
        const dy = locked && across ? 0 : point.y - start.y;
        if (!moved && Math.hypot(point.x - start.x, point.y - start.y) * ctx.viewport.zoom < 3) return;
        moved = true;
        for (const entry of members) {
          if (entry.key.kind === "room" || entry.key.kind === "thermostat") shift(entry, Math.round(dx / step) * step, Math.round(dy / step) * step);
          else if (entry.key.kind === "readout") shift(entry, Math.round(dx), Math.round(dy));
          else shift(entry, dx, dy);
        }
      },
      onend: () => {
        ctx.history.endGesture();
        if (moved) return;
        if (adding && picked) toggleLabel(key);
        else if (!adding && grouped) onlyLabel(key);
      }
    });
  }

  function anchorBoxes(){
    const units = ctx.selectionUnits().map((members) => ctx.unitBox(members));
    const fittings = ctx.fittingGroup.map(({ pipe, fitting }) => {
      const route = ctx.pipeRoutes.get(pipe.id);
      return route ? fittingBox(route, fitting) : null;
    }).filter(Boolean);
    return [...units, ...fittings];
  }

  function alignLabels(mode){
    const members = activeLabels();
    const anchors = anchorBoxes();
    if (!members.length || (!anchors.length && members.length < 2)) return;
    const boxes = members.map((entry) => entry.box);
    const offsets = alignOffsets(boxes, mode, unionBox(anchors.length ? anchors : boxes));
    members.forEach((entry, index) => shift(entry, offsets[index].dx, offsets[index].dy, true));
  }

  function distributeLabels(axis){
    const members = activeLabels();
    if (members.length < 3) return;
    const offsets = distributeOffsets(members.map((entry) => entry.box), axis);
    members.forEach((entry, index) => shift(entry, offsets[index].dx, offsets[index].dy, true));
  }

  function selectAlikeLabels(key){
    if (key.kind !== "room" && key.kind !== "thermostat") return;
    const thermostat = key.kind === "thermostat";
    const keys = ctx.shapes
      .filter((shape) => shape.kind === "room" && !shape.locked && (thermostat ? shape.regulated : !shape.hideName && !shape.regulated && shape.name))
      .map((shape) => ({ kind: key.kind, shapeId: shape.id, fittingId: null }));
    ctx.selectedId = null;
    ctx.selectedIds = [];
    ctx.clearSubSelection();
    ctx.selectedLabels = keys;
    ctx.showFileNotice(`Selected ${keys.length} ${thermostat ? "thermostat" : "room name"}${keys.length === 1 ? "" : "s"}`);
  }

  function labelArrange(){
    const count = activeLabels().length;
    const anchored = anchorBoxes().length > 0;
    return {
      mode: "labels",
      canAlign: count > 0 && (anchored || count > 1),
      canDistribute: count >= 3,
      alignTarget: anchored ? "the selected elements" : "each other"
    };
  }

  return { pressLabel, labelSelected, toggleLabel, activeLabels, selectAlikeLabels, alignLabels, distributeLabels, labelArrange };
}

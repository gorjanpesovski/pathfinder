import { doorGeometry, projectDoor, minDoorWidth, maxDoorWidth } from "./doors.js";
import { furnitureScale } from "./furniture.js";

export const DEFAULT_UNITS_PER_METRE = 100;

function round2(value){
  return Math.round(value * 100) / 100;
}

function off(scale, target){
  return Math.abs(scale / target - 1) > 0.001;
}

function doorScale(door){
  return door.scale > 0 ? door.scale : 1;
}

function withScale(target, scale){
  if (scale === 1) delete target.scale;
  else target.scale = scale;
}

export function offScale(shapes, scale){
  let count = 0;
  for (const room of shapes) {
    if (room.kind !== "room") continue;
    for (const item of room.furniture ?? []) if (off(furnitureScale(item), scale)) count += 1;
    for (const door of room.doors ?? []) if (off(doorScale(door), scale)) count += 1;
  }
  return count;
}

export function resizeToScale(shapes, scale){
  let count = 0;
  for (const room of shapes) {
    if (room.kind !== "room") continue;
    for (const item of room.furniture ?? []) {
      const from = furnitureScale(item);
      if (!off(from, scale)) continue;
      const ratio = scale / from;
      item.width = round2(item.width * ratio);
      item.height = round2(item.height * ratio);
      withScale(item, scale);
      count += 1;
    }
    for (const door of room.doors ?? []) {
      const from = doorScale(door);
      if (!off(from, scale)) continue;
      const geometry = doorGeometry(room, door);
      const least = minDoorWidth(scale);
      door.width = Math.round(Math.min(Math.max(least, door.width * scale / from), Math.max(least, maxDoorWidth(room, door.edge, scale))));
      withScale(door, scale);
      if (geometry) {
        const placed = projectDoor(room, { x: (geometry.p0.x + geometry.p1.x) / 2, y: (geometry.p0.y + geometry.p1.y) / 2 }, door.width, scale);
        if (placed) Object.assign(door, placed);
      }
      count += 1;
    }
  }
  return count;
}

export function calibratedUnits(from, to, metres){
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (!(metres > 0) || length <= 0) return null;
  return round2(length / metres);
}

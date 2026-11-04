const SENSOR_GROWTH = { tempProbe: 40 / 35, pressureProbe: 40 / 35, tempSwitch: 40 / 35, pressureSwitch: 40 / 35 };
const BRANCH_VALVE_GROWTH = { controlValve: 60 / 50, threeWayValve: 60 / 50 };

function regrow(shape, growth, applies){
  if (!Array.isArray(shape?.fittings) || !shape.fittings.some((fitting) => growth[fitting.type] && applies(fitting))) return shape;
  return {
    ...shape,
    fittings: shape.fittings.map((fitting) => growth[fitting.type] && applies(fitting)
      ? { ...fitting, scale: Math.round((fitting.scale ?? 1) * growth[fitting.type] * 1000) / 1000 }
      : fitting)
  };
}

function shrinkLed(shape){
  if (shape?.kind !== "equipment" || shape.type !== "statusLed" || shape.width !== 30 || shape.height !== 30) return shape;
  return { ...shape, x: shape.x + 4, y: shape.y + 4, width: 22, height: 22 };
}

const JOINT_SLACK = 0.05;

function rejoinValves(shapes){
  const near = (a, b) => !!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;
  const free = (end) => !!end && end.pipe === undefined && end.id === undefined && Number.isFinite(end.x) && Number.isFinite(end.y);
  return shapes.map((pipe) => {
    if (pipe?.kind !== "pipe" || !Array.isArray(pipe.fittings)) return pipe;
    let changed = false;
    const fittings = pipe.fittings.map((fitting) => {
      const end = fitting.t >= 1 - JOINT_SLACK && fitting.t < 1 ? "to" : fitting.t <= JOINT_SLACK && fitting.t > 0 ? "from" : null;
      if (!end || !free(pipe[end])) return fitting;
      const joined = shapes.some((other) => other?.kind === "pipe" && other.id !== pipe.id && ["from", "to"].some((key) =>
        other[key]?.pipe === pipe.id && other[key]?.fitting === fitting.id && near(other.anchors?.[key], pipe[end])));
      if (!joined) return fitting;
      changed = true;
      return { ...fitting, t: end === "to" ? 1 : 0 };
    });
    return changed ? { ...pipe, fittings } : pipe;
  });
}

export function upgradeShapes(shapes, version){
  if (!Array.isArray(shapes)) return shapes;
  if (version >= 5) return rejoinValves(shapes);
  return rejoinValves(shapes).map((shape) => {
    const sized = version >= 3 ? shape : regrow(shape, SENSOR_GROWTH, () => true);
    const valved = version >= 4 ? sized : regrow(sized, BRANCH_VALVE_GROWTH, (fitting) => fitting.auto);
    return shrinkLed(valved);
  });
}

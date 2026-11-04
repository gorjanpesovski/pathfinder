import { isBranch, branchDefaults, branchParams, ownedPipes, rebuildBranch, legSpan, keepLegDistances } from "@pathfinder/diagram/branch.js";
import { readoutSpec, readoutScaleOf } from "@pathfinder/diagram/readout.js";
import { isElectricType, HYDRONIC_ELEMENTS } from "@pathfinder/diagram/elements.js";
import { nextElectricName } from "@pathfinder/diagram/electric/symbols.js";
import { pruneDangling, isFreeEnd, endpointPose } from "@pathfinder/diagram/route.js";
import { dragPointer } from "@pathfinder/core/tools/move.js";
import { cleanName } from "./io/patterns.js";

export function createBranches(ctx){
  function scaleBranchFittings({ entries }, factor){
    const branches = new Set(entries.filter((entry) => isBranch(entry.original)).map((entry) => entry.original.id));
    const round = (value) => Math.round(value * 1000) / 1000;
    for (const { shape, original } of entries) {
      if (shape.kind !== "pipe" || !branches.has(original.branchOf)) continue;
      if (original.width) shape.width = round(original.width * factor);
      if (!original.fittings) continue;
      shape.fittings = original.fittings.map((fitting) => ({
        ...fitting,
        scale: round((fitting.scale ?? 1) * factor),
        ...(fitting.readoutOffset ? { readoutOffset: { x: round(fitting.readoutOffset.x * factor), y: round(fitting.readoutOffset.y * factor) } } : {}),
        ...(readoutSpec(fitting.type) ? { readoutScale: round(readoutScaleOf(fitting) * factor) } : {})
      }));
    }
  }

  function setBranchName(value){
    for (const element of ctx.selectedElements()) {
      const others = ctx.shapes.filter((shape) => shape !== element);
      element.name = value.trim() || (isElectricType(element.type) ? nextElectricName(element.type, others) : "");
    }
  }

  function setBranchParam(name, value){
    for (const element of ctx.selectedElements()) {
      if (!isBranch(element)) continue;
      element.params = { ...branchDefaults(), ...$state.snapshot(element.params ?? {}), [name]: value };
      refreshBranch(element);
      if (name === "branch_type") setIoBranchType(ioBranchOf(element), value);
    }
  }

  function withRebuilt(shapes, element){
    const owned = ownedPipes(shapes, element.id);
    if (!owned.length) return shapes;
    const rebuilt = rebuildBranch($state.snapshot(element), $state.snapshot(owned), () => ctx.nextId++);
    const keep = new Set(rebuilt.map((pipe) => pipe.id));
    const updates = new Map(rebuilt.map((pipe) => [pipe.id, pipe]));
    const next = [];
    for (const shape of shapes) {
      if (shape.kind === "pipe" && shape.branchOf === element.id) {
        if (keep.has(shape.id)) next.push(updates.get(shape.id));
        continue;
      }
      next.push(shape);
    }
    for (const pipe of rebuilt) if (!shapes.some((shape) => shape.id === pipe.id)) next.push(pipe);
    return pruneDangling(next);
  }

  function refreshBranch(element){
    ctx.shapes = withRebuilt(ctx.shapes, element);
  }

  function ioBranchOf(shape){
    return shape.ioBranch ?? shape.id;
  }

  function hydronicPages(){
    const set = ctx.pageSets.hydronic;
    if (!set) return [{ key: "hydronic", current: ctx.app === "hydronic" }];
    return set.list.map((page) => ({ key: `hydronic:${page.id}`, current: ctx.app === "hydronic" && page.id === set.active }));
  }

  function pageList(page){
    return page.current ? ctx.shapes : ctx.documents[page.key]?.shapes ?? [];
  }

  function drawnBranchIds(){
    return new Set(hydronicPages().flatMap((page) => pageList(page).filter(isBranch).map(ioBranchOf)));
  }

  function syncIoBranches(){
    const known = new Set(ctx.ioBranchList.map((branch) => branch.id));
    const names = new Set(ctx.ioBranchList.map((branch) => branch.name));
    const added = [];
    let index = 0;
    for (const page of hydronicPages()) {
      for (const shape of pageList(page)) {
        if (!isBranch(shape)) continue;
        index += 1;
        const id = ioBranchOf(shape);
        if (known.has(id)) continue;
        known.add(id);
        const wanted = cleanName(shape.name) || `Branch_${index}`;
        let name = wanted;
        for (let count = 2; names.has(name); count += 1) name = `${wanted}_${count}`;
        names.add(name);
        added.push({ id, name, type: branchParams(shape).branch_type, valve: true });
      }
    }
    if (added.length) ctx.ioBranchList = [...ctx.ioBranchList, ...added];
  }

  function newIoBranchId(){
    return `br-${crypto.randomUUID().slice(0, 8)}`;
  }

  function addIoBranch(){
    const taken = new Set(ctx.ioBranchList.map((branch) => branch.name));
    let index = ctx.ioBranchList.length + 1;
    while (taken.has(`Branch_${index}`)) index += 1;
    const branch = { id: newIoBranchId(), name: `Branch_${index}`, type: "Heating", valve: true };
    ctx.ioBranchList = [...ctx.ioBranchList, branch];
    return branch;
  }

  function updateIoBranch(id, patch){
    const branch = ctx.ioBranchList.find((entry) => entry.id === id);
    if (!branch) return;
    if (patch.type !== undefined && patch.type !== branch.type) setIoBranchType(id, patch.type);
    const { type, ...rest } = patch;
    Object.assign(branch, rest);
  }

  function removeIoBranch(id){
    if (drawnBranchIds().has(id)) return false;
    ctx.ioBranchList = ctx.ioBranchList.filter((branch) => branch.id !== id);
    for (const entry of [...ctx.ioPoints, ...ctx.ioOthers]) if (entry.branch === id) entry.branch = null;
    return true;
  }

  function setIoBranchType(id, type){
    const branch = ctx.ioBranchList.find((entry) => entry.id === id);
    if (branch) branch.type = type;
    for (const page of hydronicPages()) {
      const matches = pageList(page).filter((shape) => isBranch(shape) && ioBranchOf(shape) === id && branchParams(shape).branch_type !== type);
      if (!matches.length) continue;
      if (page.current) {
        for (const element of matches) {
          element.params = { ...branchDefaults(), ...$state.snapshot(element.params ?? {}), branch_type: type };
          refreshBranch(element);
        }
        continue;
      }
      const doc = ctx.documents[page.key];
      let list = doc.shapes;
      for (const element of matches) {
        const next = { ...element, params: { ...branchDefaults(), ...(element.params ?? {}), branch_type: type } };
        list = withRebuilt(list.map((shape) => shape === element ? next : shape), next);
      }
      doc.shapes = list;
    }
  }

  function linkBranch(value){
    for (const element of ctx.selectedElements()) {
      if (!isBranch(element)) continue;
      let target = ctx.ioBranchList.find((entry) => entry.id === value);
      if (value === "new") {
        target = { id: newIoBranchId(), name: cleanName(element.name) || "Branch", type: branchParams(element).branch_type, valve: true };
        ctx.ioBranchList = [...ctx.ioBranchList, target];
      }
      if (!target) continue;
      element.ioBranch = target.id;
      if (branchParams(element).branch_type !== target.type) {
        element.params = { ...branchDefaults(), ...$state.snapshot(element.params ?? {}), branch_type: target.type };
        refreshBranch(element);
      }
    }
  }

  function beginLegDrag(event, pipe, end){
    const original = $state.snapshot(pipe[end]);
    if (!isFreeEnd(original)) return;
    const start = ctx.toCanvas(event);
    if (!start) return;
    const branch = ctx.shapeById(pipe.branchOf);
    const top = branch ? endpointPose(pipe.role === "supply" ? pipe.to : pipe.from, ctx.shapeIndex)?.point : null;
    const bars = ctx.shapes.filter((shape) => shape.kind === "equipment" && HYDRONIC_ELEMENTS[shape.type]?.bar);
    ctx.history.beginGesture();
    dragPointer(ctx.svgEl, event, {
      onmove: (next) => {
        const point = ctx.toCanvas(next);
        if (!point) return;
        let y = ctx.snapValue(original.y + point.y - start.y, ctx.boardHeight);
        const x = top?.x ?? original.x;
        const bar = bars.find((entry) => x > entry.x && x < entry.x + entry.width && Math.abs(entry.y - y) <= ctx.snapRadius);
        if (bar) y = bar.y;
        if (top) y = Math.max(y, top.y + 40);
        const before = branch ? legSpan(branch, pipe) : null;
        pipe[end] = { x, y: ctx.round2(y) };
        if (branch) pipe.fittings = keepLegDistances(branch, $state.snapshot(pipe), before);
      },
      onend: () => ctx.history.endGesture()
    });
  }

  return { scaleBranchFittings, setBranchName, setBranchParam, refreshBranch, beginLegDrag, ioBranchOf, drawnBranchIds, syncIoBranches, addIoBranch, updateIoBranch, removeIoBranch, linkBranch };
}

import { hydronicToPgd } from "./pgd.js";
import { ICON_SOURCES } from "@pathfinder/diagram/iconSprite.js";
import { zipFiles } from "@pathfinder/core/export/zip.js";
import { buildMasks } from "./masks.js";

const MASK_FILE = "02_Main.otws";

function saveFile(name, blob){
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickWorksheet(){
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".otws";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export function createMasksExport(ctx){
  function hydronicPages(){
    const set = ctx.pageSets.hydronic;
    if (!set) return [{ name: "Page 1", shapes: ctx.app === "hydronic" ? ctx.shapes : ctx.documents.hydronic?.shapes ?? [] }];
    return set.list.map((page) => ({
      name: page.name,
      shapes: ctx.app === "hydronic" && page.id === set.active ? ctx.shapes : ctx.documents[`hydronic:${page.id}`]?.shapes ?? []
    }));
  }

  function downloadMasks(template, name){
    const { text, counts } = buildMasks(hydronicPages(), { sources: ctx.variableSources, title: ctx.documentName ?? "", template });
    saveFile(name, new Blob([text], { type: "application/xml" }));
    const total = counts.onoff + counts.set + counts.info;
    ctx.showFileNotice(total ? `${name}: ${counts.onoff} ONOFF, ${counts.set} SET, ${counts.info} INFO mask${counts.info === 1 ? "" : "s"}` : `${name}: no linked variables, nothing generated`);
  }

  async function exportMasksInto(){
    const file = await pickWorksheet();
    if (!file) return;
    downloadMasks(await file.text(), file.name);
  }

  function exportMasksNew(){
    downloadMasks(null, MASK_FILE);
  }

  return { exportMasksInto, exportMasksNew };
}

export function createPgdExport(ctx){
  function buildPgd(){
    const target = ctx.exportTargets.pgd;
    return hydronicToPgd(ctx.shapes, { ...ctx.hydronicStyle, iconSources: ICON_SOURCES }, { width: target.width, height: target.height, design: { width: ctx.canvasWidth, height: ctx.canvasHeight }, minFont: target.minFont, name: "Page1", tags: { prefix: ctx.pgdPrefix, float: ctx.pgdFloat } });
  }

  async function copyPgd(){
    try {
      await navigator.clipboard.writeText(buildPgd().page);
      ctx.showFileNotice("pGD page copied to the clipboard");
    } catch (err) {
      ctx.showFileNotice(`Could not copy: ${err.message}`);
    }
  }

  function downloadPgdImages(){
    const result = buildPgd();
    const blob = zipFiles(result.images.map((image) => ({ name: image.name.replace(/^images\//, ""), data: image.data })));
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pathfinder-pgd-images.zip";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ctx.showFileNotice(`Downloaded ${result.images.length} pGD image${result.images.length === 1 ? "" : "s"}`);
  }

  return { buildPgd, copyPgd, downloadPgdImages };
}

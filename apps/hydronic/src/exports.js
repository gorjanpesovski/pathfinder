import { hydronicToPgd, pgdPageName } from "./pgd.js";
import { titleBarLayout } from "@pathfinder/core/titleBar.js";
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
  function pgdPages(){
    const set = ctx.pageSets.hydronic;
    const current = { name: "Page 1", shapes: ctx.shapes, titleBar: ctx.titleBar?.layout ?? null, active: true };
    if (!set) return [current];
    return set.list.map((page) => page.id === set.active
      ? { ...current, name: page.name }
      : { name: page.name, shapes: ctx.documents[`hydronic:${page.id}`]?.shapes ?? [], titleBar: titleBarLayout(page.header ?? null, ctx.titleBarConfig, ctx.canvasWidth), active: false });
  }

  function buildPage(page, name = pgdPageName(page.name) || "page1"){
    const target = ctx.exportTargets.pgd;
    return hydronicToPgd(page.shapes, { ...ctx.hydronicStyle, iconSources: ICON_SOURCES }, { width: target.width, height: target.height, design: { width: ctx.canvasWidth, height: ctx.canvasHeight }, minFont: target.minFont, name, tags: { prefix: ctx.pgdPrefix, float: ctx.pgdFloat }, titleBar: page.titleBar });
  }

  function buildPgd(){
    return buildPage(pgdPages().find((page) => page.active));
  }

  async function copyPgd(){
    try {
      await navigator.clipboard.writeText(buildPgd().page);
      ctx.showFileNotice("pGD page copied to the clipboard");
    } catch (err) {
      ctx.showFileNotice(`Could not copy: ${err.message}`);
    }
  }

  function downloadPgdPages(){
    const taken = new Set();
    const files = pgdPages().map((page) => {
      const base = pgdPageName(page.name) || "page";
      let name = base;
      for (let index = 2; taken.has(name); index += 1) name = `${base}_${index}`;
      taken.add(name);
      const result = buildPage(page, name);
      return { name: result.fileName, data: result.page };
    });
    saveFile("pathfinder-pgd-pages.zip", zipFiles(files));
    ctx.showFileNotice(`Downloaded ${files.length} pGD page${files.length === 1 ? "" : "s"}`);
  }

  function downloadPgdImages(){
    const found = new Map();
    for (const page of pgdPages()) {
      for (const image of buildPage(page).images) found.set(image.name, image.data);
    }
    saveFile("pathfinder-pgd-images.zip", zipFiles([...found].map(([name, data]) => ({ name: name.replace(/^images\//, ""), data }))));
    ctx.showFileNotice(`Downloaded ${found.size} pGD image${found.size === 1 ? "" : "s"}`);
  }

  return { buildPgd, copyPgd, downloadPgdPages, downloadPgdImages };
}

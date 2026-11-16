import { titleBarLayout, TITLE_BAR } from "@pathfinder/core/titleBar.js";

export const TITLE_APPS = ["hydronic", "network", "floorplan"];

export function titleBarFrame(app, header, config, canvas){
  if (!TITLE_APPS.includes(app) || !header) return null;
  return { layout: titleBarLayout(header, config, canvas.width) };
}

export function createTitleBar(ctx){
  function activePage(){
    const set = ctx.pageSets[ctx.app];
    return set?.list.find((page) => page.id === set.active) ?? null;
  }

  function header(){
    return activePage()?.header ?? null;
  }

  function closeTitleBar(){
    ctx.titleBarPicker = null;
    ctx.titleBarSelected = null;
    ctx.titleBarEditing = false;
  }

  function toggleTitleBar(pageId){
    const page = ctx.pageSets[ctx.app]?.list.find((entry) => entry.id === pageId);
    if (!page) return;
    closeTitleBar();
    if (page.header) delete page.header;
    else page.header = { title: page.name, titleSize: TITLE_BAR.titleSize, buttons: [] };
  }

  function editTitle(){
    ctx.titleBarPicker = null;
    ctx.titleBarSelected = null;
    ctx.titleBarEditing = true;
  }

  function setTitle(patch){
    const target = header();
    if (!target) return;
    if (typeof patch.title === "string") target.title = patch.title;
    if (patch.titleSize > 0) target.titleSize = patch.titleSize;
  }

  function openSlot(side){
    ctx.titleBarSelected = null;
    ctx.titleBarEditing = false;
    ctx.titleBarPicker = ctx.titleBarPicker === side ? null : side;
  }

  function addTitleButton(side, type){
    const target = header();
    if (!target) return;
    const id = Math.max(0, ...target.buttons.map((button) => button.id)) + 1;
    target.buttons.push({ id, type, side });
    ctx.titleBarPicker = null;
    ctx.titleBarSelected = id;
  }

  function pickTitleButton(id){
    ctx.titleBarPicker = null;
    ctx.titleBarEditing = false;
    ctx.titleBarSelected = ctx.titleBarSelected === id ? null : id;
  }

  function setTitleButton(id, patch){
    const button = header()?.buttons.find((entry) => entry.id === id);
    if (button) Object.assign(button, patch);
  }

  function moveTitleButton(id, direction){
    const buttons = header()?.buttons;
    const button = buttons?.find((entry) => entry.id === id);
    if (!button) return;
    const row = buttons.filter((entry) => entry.side === button.side);
    const visual = button.side === "left" ? row : [...row].reverse();
    const index = visual.indexOf(button);
    const other = visual[index + direction];
    if (!other) return;
    const a = buttons.indexOf(button);
    const b = buttons.indexOf(other);
    [buttons[a], buttons[b]] = [buttons[b], buttons[a]];
  }

  function titleButtonPlace(id){
    const buttons = header()?.buttons;
    const button = buttons?.find((entry) => entry.id === id);
    if (!button) return null;
    const row = buttons.filter((entry) => entry.side === button.side);
    const visual = button.side === "left" ? row : [...row].reverse();
    const index = visual.indexOf(button);
    return { first: index === 0, last: index === visual.length - 1 };
  }

  function removeTitleButton(id){
    const target = header();
    if (!target) return;
    target.buttons = target.buttons.filter((entry) => entry.id !== id);
    ctx.titleBarSelected = null;
  }

  return { closeTitleBar, toggleTitleBar, editTitle, setTitle, openSlot, addTitleButton, pickTitleButton, setTitleButton, moveTitleButton, titleButtonPlace, removeTitleButton };
}

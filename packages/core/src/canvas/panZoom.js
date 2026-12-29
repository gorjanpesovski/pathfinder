const WHEEL_SPEED = 0.0015;
const PINCH_SPEED = 0.01;
const PAGE_SCROLL = 50;
const PAGE_PAUSE = 120;

function claimsSpace(target){
  return target instanceof HTMLInputElement
    || target instanceof HTMLSelectElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLButtonElement
    || (target instanceof HTMLElement && target.isContentEditable);
}

export function panZoom(node, params){
  let viewport = params.viewport;
  let panTool = params.panTool;
  let onpage = params.onpage;
  let scrolled = 0;
  let pagedAt = 0;
  let spaceHeld = false;
  let drag = null;
  let swallowClick = false;

  function localPoint(event){
    const box = node.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function paint(){
    if (drag) node.dataset.pan = "active";
    else if (spaceHeld || panTool) node.dataset.pan = "ready";
    else delete node.dataset.pan;
  }

  function onWheel(event){
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientHeight : 1;
    if (onpage && !event.ctrlKey && !event.metaKey) {
      turnPage(event, event.deltaY * unit);
      return;
    }
    /* On a canvas with pages Ctrl is also held with a mouse wheel, whose steps are much larger than those of a pinch. */
    const pinch = event.ctrlKey && !(onpage && Math.abs(event.deltaY * unit) >= PAGE_SCROLL);
    const speed = pinch ? PINCH_SPEED : WHEEL_SPEED;
    const factor = Math.exp(-event.deltaY * unit * speed);
    viewport.zoomAt(localPoint(event), viewport.zoom * factor);
  }

  /* One page per wheel step. A touchpad sends many small steps, so they add up and pause after a page. */
  function turnPage(event, distance){
    if (event.buttons || event.timeStamp - pagedAt < PAGE_PAUSE) return;
    scrolled = Math.sign(distance) === Math.sign(scrolled) ? scrolled + distance : distance;
    if (Math.abs(scrolled) < PAGE_SCROLL) return;
    pagedAt = event.timeStamp;
    onpage(Math.sign(scrolled));
    scrolled = 0;
  }

  function onPointerDown(event){
    swallowClick = false;
    const altPan = event.altKey && !event.ctrlKey && !event.metaKey;
    const wantsPan = event.button === 1 || (event.button === 0 && (spaceHeld || panTool || altPan));
    if (!wantsPan) return;

    event.preventDefault();
    event.stopPropagation();
    node.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    swallowClick = event.button === 0;
    paint();
  }

  function onPointerMove(event){
    if (!drag || event.pointerId !== drag.id) return;
    viewport.panBy(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }

  function onPointerUp(event){
    if (!drag || event.pointerId !== drag.id) return;
    if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    drag = null;
    paint();
  }

  function onClick(event){
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function onMouseDown(event){
    if (event.button === 1) event.preventDefault();
  }

  function onKeyDown(event){
    if (event.code !== "Space" || claimsSpace(event.target)) return;
    event.preventDefault();
    if (spaceHeld) return;
    spaceHeld = true;
    paint();
  }

  function onKeyUp(event){
    if (event.code !== "Space" || !spaceHeld) return;
    event.preventDefault();
    spaceHeld = false;
    paint();
  }

  function onBlur(){
    spaceHeld = false;
    paint();
  }

  node.addEventListener("wheel", onWheel, { passive: false });
  node.addEventListener("pointerdown", onPointerDown, { capture: true });
  node.addEventListener("pointermove", onPointerMove);
  node.addEventListener("pointerup", onPointerUp);
  node.addEventListener("pointercancel", onPointerUp);
  node.addEventListener("click", onClick, { capture: true });
  node.addEventListener("mousedown", onMouseDown);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  paint();

  return {
    update(next){
      viewport = next.viewport;
      panTool = next.panTool;
      onpage = next.onpage;
      paint();
    },
    destroy(){
      node.removeEventListener("wheel", onWheel);
      node.removeEventListener("pointerdown", onPointerDown, { capture: true });
      node.removeEventListener("pointermove", onPointerMove);
      node.removeEventListener("pointerup", onPointerUp);
      node.removeEventListener("pointercancel", onPointerUp);
      node.removeEventListener("click", onClick, { capture: true });
      node.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    }
  };
}

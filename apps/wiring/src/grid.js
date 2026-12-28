/* Places the elements of a drawing in equally wide columns, page by page.
   need = room from the element to its right, upper = the same without the cable and load at the bottom,
   before = extra room the next one wants on its left up there,
   first = shift from the page edge when it opens a page, join = stay on the page of the previous element. */
const GRID = 20;
const MIN_PITCH = 120;
const WIDE = 240;

export function snapUp(value){
  return Math.ceil(value / GRID) * GRID;
}

function gapBefore(items, index){
  const { need, upper = need } = items[index - 1];
  return Math.max(need, upper + (items[index].before ?? 0));
}

/* The columns of the elements from `start` on, with this pitch, as many as fit on the page. */
function fill(items, start, end, pitch, span, wide){
  const offset = items[start].first ?? 0;
  const columns = [0];
  let skipped = 0;
  for (let index = start + 1; index < end; index += 1) {
    const gap = gapBefore(items, index);
    if (gap <= wide && gap > pitch) break;
    const step = Math.max(1, Math.ceil(gap / pitch));
    const column = columns.at(-1) + step;
    if (offset + column * pitch + items[index].need > span) break;
    columns.push(column);
    skipped += step - 1;
  }
  return { pitch, offset, columns, skipped };
}

function bestFill(items, start, end, span, wide){
  let largest = wide;
  for (let index = start + 1; index < end; index += 1) largest = Math.max(largest, snapUp(gapBefore(items, index)));
  let best = null;
  for (let pitch = largest; pitch >= MIN_PITCH; pitch -= GRID) {
    const next = fill(items, start, end, pitch, span, wide);
    const more = best ? next.columns.length - best.columns.length : 1;
    if (more > 0 || (more === 0 && next.skipped < best.skipped)) best = next;
  }
  return best;
}

export function packPages(items, span, wide = WIDE){
  const places = [];
  for (let page = 0, start = 0; start < items.length; page += 1) {
    const most = start + bestFill(items, start, items.length, span, wide).columns.length;
    let end = most;
    while (end > start && end < items.length && items[end].join) end -= 1;
    if (end === start) end = most;
    const best = bestFill(items, start, end, span, wide);
    best.columns.forEach((column, index) => {
      const { need } = items[start + index];
      places.push({ page, x: best.offset + column * best.pitch, width: Math.max(1, Math.ceil(need / best.pitch)) * best.pitch });
    });
    start = end;
  }
  return places;
}

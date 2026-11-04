<svelte:options namespace="svg"/>

<script>
  import { ROOM_STYLE, roomLabelPoint, roomColors } from "../rooms.js";
  import { categoryLabel } from "../categories.js";

  let { shapes, zoom, interactive, style = ROOM_STYLE, labelsMovable = false, selectedLabels = [] } = $props();

  const HIGHLIGHT = "#F59E0B";

  let labelled = $derived(shapes.filter((shape) => shape.kind === "room" && !shape.regulated && !shape.hideName));
</script>

<style>
  text {
    paint-order: stroke;
    stroke: #ffffff;
    stroke-linejoin: round;
    pointer-events: none;
    user-select: none;
  }

  text.pickable {
    pointer-events: all;
  }

  text.movable {
    cursor: move;
  }
</style>

<g class="room-label-layer">
  {#each labelled as shape (shape.id)}
    {@const center = roomLabelPoint(shape, style)}
    {@const size = shape.labelSize ?? style.labelSize}
    {@const pickable = labelsMovable && interactive && !shape.locked}
    {@const picked = pickable && selectedLabels.some((entry) => entry.kind === "room" && entry.shapeId === shape.id)}
    {#if picked}
      {@const width = Math.max(shape.name.length * size * 0.6, shape.category ? categoryLabel(shape.category).length * size * 0.45 : 0)}
      {@const top = center.y + (shape.category ? -0.15 : 0.35) * size - size}
      {@const bottom = shape.category ? center.y + 1.1 * size : center.y + 0.35 * size + size * 0.3}
      <rect x={center.x - width / 2 - 4 / zoom} y={top - 2 / zoom} width={width + 8 / zoom} height={bottom - top + 4 / zoom}
            rx={3 / zoom} fill="none" stroke={HIGHLIGHT} stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"/>
    {/if}
    <text class:pickable class:movable={pickable} x={center.x} data-shape-id={pickable ? shape.id : undefined} data-room-label={pickable ? "" : undefined} role="presentation" y={center.y + (shape.category ? -0.15 : 0.35) * size} text-anchor="middle" font-family={style.labelFont}
          font-size={size} font-weight="600" fill={style.labelColor} stroke-width={size * 0.22}>{shape.name}</text>
    {#if shape.category}
      <text class:pickable class:movable={pickable} data-shape-id={pickable ? shape.id : undefined} data-room-label={pickable ? "" : undefined} role="presentation"
            x={center.x} y={center.y + 0.9 * size} text-anchor="middle" font-family={style.labelFont}
            font-size={size * 0.75} fill={roomColors(shape, style).stroke} stroke-width={size * 0.2}>{categoryLabel(shape.category)}</text>
    {/if}
  {/each}
</g>

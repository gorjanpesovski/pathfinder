<svelte:options namespace="svg"/>

<script>
  import { ROOM_STYLE, roomLabelPoint, roomLabelLines, roomColors } from "../rooms.js";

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
    {@const lines = roomLabelLines(shape, style)}
    <g transform={shape.labelRotation ? `rotate(${shape.labelRotation} ${center.x} ${center.y})` : undefined}>
      {#if picked && lines.length}
        {@const width = Math.max(...lines.map((line) => line.text.length * line.size * (line.kind === "name" ? 0.6 : 0.5)))}
        {@const top = center.y + lines[0].dy - lines[0].size}
        {@const bottom = center.y + lines[lines.length - 1].dy + lines[lines.length - 1].size * 0.3}
        <rect x={center.x - width / 2 - 4 / zoom} y={top - 2 / zoom} width={width + 8 / zoom} height={bottom - top + 4 / zoom}
              rx={3 / zoom} fill="none" stroke={HIGHLIGHT} stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"/>
      {/if}
      {#each lines as line (line.kind)}
        <text class:pickable class:movable={pickable} data-shape-id={pickable ? shape.id : undefined} data-room-label={pickable ? "" : undefined} role="presentation"
              x={center.x} y={center.y + line.dy} text-anchor="middle" font-family={style.labelFont} font-size={line.size}
              font-weight={line.kind === "name" ? "600" : line.kind === "subtitle" ? "500" : undefined}
              fill={line.kind === "category" ? roomColors(shape, style).stroke : style.labelColor} stroke-width={line.size * (line.kind === "name" ? 0.22 : 0.2)}>{line.text}</text>
      {/each}
    </g>
  {/each}
</g>

<svelte:options namespace="svg"/>

<script>
  import { ROOM_STYLE, THERMOSTAT, thermostatRect, thermostatText, thermostatGlobalScale, thermostatLeader } from "../rooms.js";

  let { shapes, style = ROOM_STYLE, interactive, zoom = 1, selectedLabels = [] } = $props();

  let picked = $derived(new Set(selectedLabels.filter((key) => key.kind === "thermostat").map((key) => key.shapeId)));

  let regulated = $derived(shapes.filter((shape) => shape.kind === "room" && shape.regulated));
  let cardScale = $derived(thermostatGlobalScale(shapes, style));
</script>

<style>
  .thermostat-box {
    cursor: move;
    transition: stroke 0.1s ease;
  }

  .thermostat-box:hover {
    stroke: #2563eb;
  }

  .thermostat-dot {
    cursor: move;
  }

  .thermostat-dot:hover {
    fill: #2563eb;
  }

  text {
    pointer-events: none;
    user-select: none;
  }
</style>

<g class="thermostat-layer">
  {#each regulated as shape (shape.id)}
    {@const card = thermostatRect(shape, style, cardScale)}
    {@const text = thermostatText(card)}
    {@const leader = thermostatLeader(shape, card)}
    <g class="thermostat">
      {#if leader?.end}
        <line x1={leader.dot.x} y1={leader.dot.y} x2={leader.end.x} y2={leader.end.y} stroke={THERMOSTAT.leaderColor}
              stroke-width={THERMOSTAT.leaderWidth} stroke-linecap="round" pointer-events="none"/>
      {/if}
      {#if leader}
        <circle class="thermostat-dot" cx={leader.dot.x} cy={leader.dot.y} r={THERMOSTAT.dotRadius} fill={THERMOSTAT.leaderColor}
                data-shape-id={shape.id} data-thermostat-dot="" pointer-events={interactive && !shape.locked ? "all" : "none"}
                role="presentation"/>
      {/if}
      <rect x={card.x} y={card.y + 3 * card.scale} width={card.width} height={card.height} rx={THERMOSTAT.radius * card.scale}
            fill={THERMOSTAT.shadow} fill-opacity="0.08" pointer-events="none"/>
      <rect class="thermostat-box" x={card.x} y={card.y} width={card.width} height={card.height} rx={THERMOSTAT.radius * card.scale}
            fill={THERMOSTAT.fill} stroke={THERMOSTAT.border} stroke-width="1" vector-effect="non-scaling-stroke"
            data-shape-id={shape.id} data-thermostat="" pointer-events={interactive && !shape.locked ? "all" : "none"}
            role="presentation"/>
      {#if picked.has(shape.id)}
        <rect x={card.x - 3 / zoom} y={card.y - 3 / zoom} width={card.width + 6 / zoom} height={card.height + 6 / zoom}
              rx={(THERMOSTAT.radius * card.scale) + 3 / zoom} fill="none" stroke="#F59E0B" stroke-width="2"
              vector-effect="non-scaling-stroke" pointer-events="none"/>
      {/if}
      {#if !shape.hideName}
        <text x={text.name.x} y={text.name.y} text-anchor="middle" font-family={style.labelFont} font-size={text.name.size}
              font-weight="bold" fill={THERMOSTAT.nameColor}>{shape.name}</text>
      {/if}
      <text x={text.value.x} y={text.value.y} text-anchor="middle" font-family={style.labelFont} font-size={text.value.size}
            font-weight="bold" fill={THERMOSTAT.valueColor}>{THERMOSTAT.placeholder}</text>
      <text x={text.status.x} y={text.status.y} text-anchor="middle" font-family={style.labelFont} font-size={text.status.size}
            fill={THERMOSTAT.statusColor}>{THERMOSTAT.placeholder}</text>
    </g>
  {/each}
</g>

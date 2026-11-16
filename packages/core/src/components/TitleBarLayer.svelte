<svelte:options namespace="svg"/>

<script>
  import { TITLE_BAR, titleButtonGlyph, buttonIcon } from "../titleBar.js";
  import { ROUND_ICONS, ROUND_ICON_FILL, ROUND_ICON_BOX, ROUND_BUTTON, roundIconTransform, roundIconOutline } from "../roundIcons.js";

  let { bar, interactive = false, selected = null, editing = false, ontitle, onslot, onbutton } = $props();

  let layout = $derived(bar.layout);

  function stop(event){
    event.stopPropagation();
  }

</script>

<style>
  .pick {
    cursor: pointer;
  }

  .title-hit:hover,
  .button-ring:hover {
    stroke: #2563eb;
  }

  .slot circle.dot {
    fill: #ffffff;
    stroke: #94a3b8;
    stroke-dasharray: 4 3;
  }

  .slot:hover circle.dot {
    stroke: #2563eb;
    fill: #eff6ff;
  }

  text {
    user-select: none;
  }
</style>

<g class="title-bar-layer">
  {#if !editing}
    <text x={layout.title.x} y={layout.title.baseline} text-anchor="middle" font-family="Roboto, sans-serif" font-weight="bold"
          font-size={layout.title.size} fill={layout.title.text ? TITLE_BAR.color : "#94A3B8"} pointer-events="none">{layout.title.text || "Click to add a title"}</text>
  {/if}
  {#if interactive}
    {@const width = Math.max(layout.title.size * 4, (layout.title.text || "Click to add a title").length * layout.title.size * 0.58)}
    <rect class="pick title-hit" x={layout.title.x - width / 2 - 8} y={layout.centre - layout.title.size * 0.75} width={width + 16} height={layout.title.size * 1.5}
          rx="6" fill="transparent" stroke="transparent" stroke-width="1.5" vector-effect="non-scaling-stroke" role="button" tabindex="-1"
          aria-label="Edit the title" onpointerdown={stop} onclick={ontitle}/>
  {/if}

  {#each layout.buttons as entry (entry.button.id)}
    {@const r = entry.size / 2}
    {@const path = titleButtonGlyph(entry.button.type, r)}
    <g transform="translate({entry.x + r} {entry.y + r})">
      {#if entry.button.type === "close"}
        <circle r={r - 1} fill="#EF4444" stroke="#DC2626" stroke-width="1.5" vector-effect="non-scaling-stroke" pointer-events="none"/>
        {#if path}
          <path d={path} fill="none" stroke="#FFFFFF" stroke-width={r * 0.1} stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>
        {/if}
      {:else}
        {@const name = buttonIcon(entry.button)}
        {@const icon = ROUND_ICONS[name]}
        {@const outline = roundIconOutline(name, entry.size)}
        <circle r={entry.size * ROUND_BUTTON.radius / ROUND_ICON_BOX} fill={ROUND_BUTTON.fill} stroke={ROUND_BUTTON.stroke}
                stroke-width={ROUND_BUTTON.strokeWidth} vector-effect="non-scaling-stroke" pointer-events="none"/>
        <path d={icon.d} fill={ROUND_ICON_FILL} fill-rule={icon.rule ?? "nonzero"} stroke={outline ? ROUND_BUTTON.fill : "none"} stroke-width={outline}
              transform={roundIconTransform(name, -r, -r, entry.size)} pointer-events="none"/>
      {/if}
      {#if selected === entry.button.id}
        <circle r={r + 5} fill="none" stroke="#F59E0B" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"/>
      {/if}
      {#if interactive}
        <circle class="pick button-ring" r={r} fill="transparent" stroke="transparent" stroke-width="2" vector-effect="non-scaling-stroke"
                role="button" tabindex="-1" aria-label="Edit this button" onpointerdown={stop} onclick={() => onbutton(entry.button.id)}/>
      {/if}
    </g>
  {/each}

  {#if interactive}
    {#each layout.slots as slot (slot.side)}
      <g class="pick slot" transform="translate({slot.x} {slot.y})" role="button" tabindex="-1" aria-label="Add a button on the {slot.side}"
         onpointerdown={stop} onclick={() => onslot(slot.side)}>
        <circle class="dot" r={layout.buttonSize * 0.3} stroke-width="1.5" vector-effect="non-scaling-stroke"/>
        <path d="M -8 0 H 8 M 0 -8 V 8" stroke="#64748B" stroke-width="2" stroke-linecap="round" pointer-events="none"/>
      </g>
    {/each}
  {/if}
</g>

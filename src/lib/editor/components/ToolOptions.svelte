<script>
  import { ROOM_CATEGORIES } from "@pathfinder/floorplan/categories.js";
  import { DOOR_TYPES } from "@pathfinder/floorplan/doors.js";
  import { BASE_SUFFIXES } from "@pathfinder/floorplan/rooms.js";
  import SelectionOptions from "./SelectionOptions.svelte";
  import { tooltips } from "@pathfinder/core/actions/tooltips.js";
  import MediumPicker from "@pathfinder/diagram/components/MediumPicker.svelte";

  let {
    tool,
    elbow,
    elbows,
    lineWidth,
    snapToGrid,
    target,
    selection = null,
    door = null,
    furniture = null,
    placing = null,
    fitting = null,
    groups = null,
    onnamesize,
    onfittingnamesize,
    onreadoutscale,
    onfittingname,
    medium = "supply",
    onmedium,
    onfittingflip,
    onfittingturn,
    onvariables = null,
    onflow = null,
    onfittingscale,
    onfittingreadout,
    onmeterreadout,
    onreadoutreset,
    onbranchparam,
    onbranchname,
    iobranches,
    onbranchlink,
    ondeviceparam,
    listedit = null,
    network = null,
    onconnect,
    onadddevices,
    onelementrotate,
    onelementsize,
    ontankprobe,
    ongenericexport,
    onpanelstyle,
    pipewidth = 8,
    onpipewidth,
    onedittext,
    ontextstyle,
    onreverse,
    ontidy = null,
    onpipelayer,
    onresetsize,
    onlinewidth,
    onelbow,
    onsnap,
    ontarget,
    oncategory,
    onfurnish,
    onclearfurniture,
    onfurniturerotate,
    onfurnitureremove,
    onrotateplacing,
    onthermostat,
    onleader,
    roomlabels = null,
    thermostats = null,
    onthermostatsize,
    onthermostatlink = null,
    onopacity,
    onfitimage,
    onsetscale,
    ondoor,
    ondoorremove,
    onradius,
    onname,
    onsubtitle,
    onnumberrooms,
    parts = null,
    onpartsremove,
    onkind,
    onlabelsize,
    onlabelrotation,
    onhideedges,
    onshowname,
    ondelete,
    registers = null,
    onregisters = null
  } = $props();

  let numberField = $state("name");
  let numberStart = $state("");


  const NAMES = {
    select: "Select",
    pan: "Pan",
    floor: "Floor outline",
    "room-rect": "Rectangle",
    "room-poly": "Polygon",
    curve: "Curve",
    place: "Place",
    pipe: "Pipe",
    text: "Text",
    line: "Line",
    rect: "Rectangle"
  };

  const MAX_WIDTH = 50;
  const TARGET_TOOLS = ["room-rect", "room-poly", "curve"];

  let keepRatio = $state(true);

  function readLive(event, min, max){
    const value = Number(event.currentTarget.value);
    if (event.currentTarget.value === "" || !Number.isFinite(value) || value < min || value > max) return null;
    return Math.round(value);
  }

  function commitNumber(event, min, max, apply){
    const next = readNumber(event, min, max);
    if (next === null) return;
    event.currentTarget.value = String(next);
    apply(next);
  }

  function readNumber(event, min, max){
    const value = Number(event.currentTarget.value);
    if (event.currentTarget.value === "" || !Number.isFinite(value)) return null;
    return Math.min(max, Math.max(min, Math.round(value)));
  }

  function plural(count, word){
    return `${count} ${word}${count === 1 ? "" : "s"}`;
  }
</script>

{#snippet labelRotation(value)}
  {#if onlabelrotation}
    <label>
      Name angle
      <input type="number" min="-180" max="180" step="1" value={value ?? ""} placeholder="–"
             onchange={(e) => { const next = readNumber(e, -180, 180); if (next !== null) onlabelrotation(next); }}
             onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
      <span class="unit">°</span>
    </label>
    <button type="button" title="Turn the name 90° anticlockwise" aria-label="Turn the name anticlockwise" class="turn" onclick={() => onlabelrotation(-90, true)}><svg class="turn-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/></svg>90°</button>
    <button type="button" title="Turn the name 90° clockwise" aria-label="Turn the name clockwise" class="turn" onclick={() => onlabelrotation(90, true)}><svg class="turn-icon" viewBox="0 0 24 24" aria-hidden="true" style="transform: scaleX(-1)"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/></svg>90°</button>
  {/if}
{/snippet}

<style>
  .tool-options {
    display: flex;
    flex: 1 1 auto;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    min-width: 0;
    min-height: 40px;
    padding: 6px 14px;
    align-content: center;
    background: #ffffff;
    box-sizing: border-box;
    white-space: nowrap;
    font-size: 12px;
    color: #475569;
  }

  .tool-options.fixed {
    flex-wrap: nowrap;
  }

  .tool-options.fixed > * {
    flex-shrink: 0;
  }

  .tool-options.fixed > :global(.bar) {
    flex-shrink: 1;
  }

  .idle {
    font-weight: 400;
    color: #94a3b8;
  }

  .tool-name {
    font-family: 'Sora', 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
  }

  .sep {
    width: 1px;
    height: 18px;
    background: #e2e8f0;
  }

  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    cursor: pointer;
  }

  input[type="number"],
  input[type="text"],
  select {
    height: 26px;
    padding: 2px 6px;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    background: #ffffff;
    font-family: inherit;
    font-size: 12px;
    color: #0f172a;
    box-sizing: border-box;
  }

  input[type="number"] {
    width: 58px;
  }

  input[type="text"] {
    width: 160px;
  }

  input[type="range"] {
    width: 120px;
    accent-color: #2563eb;
  }

  input[type="checkbox"] {
    width: 14px;
    height: 14px;
    margin: 0;
    accent-color: #2563eb;
  }

  input:focus-visible,
  select:focus-visible {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
  }

  .unit {
    font-weight: 400;
    color: #94a3b8;
  }

  .segmented {
    display: inline-flex;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    overflow: hidden;
  }

  .segmented button {
    height: 24px;
    border: none;
    border-radius: 0;
  }

  .segmented button + button {
    border-left: 1px solid #cbd5e1;
  }

  button {
    height: 26px;
    padding: 0 10px;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    background: #ffffff;
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    background: #eff6ff;
    color: #1d4ed8;
  }

  button.active,
  .segmented button.active {
    background: #eff6ff;
    color: #1d4ed8;
    border-color: #93c5fd;
  }

  button:disabled {
    color: #cbd5e1;
    cursor: not-allowed;
  }

  .number-label {
    margin-left: 6px;
  }

  input.number-start {
    width: 80px;
  }

  button.turn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .turn-icon {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  input.thermostat-href,
  input.thermostat-base {
    width: 220px;
    transition: width 0.15s ease;
  }

  input.thermostat-suffix {
    width: 120px;
  }

  input.thermostat-href:focus,
  input.thermostat-base:focus {
    width: min(620px, 50vw);
  }
</style>

{#snippet kindSwitch()}
  {#if selection?.kinds}
    <div class="segmented" role="group" aria-label="Shape type">
      <button type="button" class:active={selection.kinds === "floor"} aria-pressed={selection.kinds === "floor"} onclick={() => onkind("floor")}>Floor</button>
      <button type="button" class:active={selection.kinds === "room"} aria-pressed={selection.kinds === "room"} onclick={() => onkind("room")}>Room</button>
    </div>
  {/if}
{/snippet}

<div class="tool-options" class:fixed={tool === "select" && !!groups} use:tooltips>
  {#if !(tool === "select" && groups)}
    <span class="tool-name">{NAMES[tool] ?? tool}</span>
  {/if}

  {#if tool === "select"}
    {#if !groups}
      <span class="sep" aria-hidden="true"></span>
    {/if}
    {#if groups}
      <SelectionOptions {groups} bind:keepRatio {onelementsize} {onelementrotate} {onresetsize} {onnamesize} {ontankprobe} {ongenericexport} {onpanelstyle}
                        {onbranchparam} {onbranchname} {iobranches} {onbranchlink} {ondeviceparam} {listedit} {network} {onconnect} {onadddevices} {onmedium} {onpipewidth} {onreverse} {ontidy} {onpipelayer} {onfittingreadout} {onmeterreadout} {onreadoutreset}
                        {onfittingflip} {onfittingturn} {onvariables} {onflow} {onfittingscale} {onfittingnamesize} {onreadoutscale} {onfittingname} {onedittext} {ontextstyle} {ondelete} {registers} {onregisters}/>
    {:else if furniture}
      <span>{furniture.label} · {furniture.roomName}</span>
      <button type="button" onclick={onfurnitureremove}>Remove</button>
    {:else if door}
      <span>{door.count > 1 ? `${door.count} doors` : `Door · ${door.roomName}`}</span>
      <div class="segmented" role="group" aria-label="Door type">
        {#each DOOR_TYPES as entry (entry.id)}
          <button type="button" class:active={door.type === entry.id} aria-pressed={door.type === entry.id}
                  onclick={() => ondoor({ type: entry.id })}>{entry.label}</button>
        {/each}
      </div>
      {#if door.type !== "double" && door.type !== "opening" && door.type !== "window"}
        <span>{door.type === "sliding" ? "Slides" : "Hinge"}</span>
        <div class="segmented" role="group" aria-label="Hinge side">
          <button type="button" class:active={door.hinge === "left"} aria-pressed={door.hinge === "left"}
                  onclick={() => ondoor({ hinge: "left" })}>Left</button>
          <button type="button" class:active={door.hinge === "right"} aria-pressed={door.hinge === "right"}
                  onclick={() => ondoor({ hinge: "right" })}>Right</button>
        </div>
      {/if}
      {#if door.type !== "opening" && door.type !== "window"}
        <span>{door.type === "sliding" ? "Side" : "Opens"}</span>
        <div class="segmented" role="group" aria-label="Opening direction">
          <button type="button" class:active={door.swing === "in"} aria-pressed={door.swing === "in"}
                  onclick={() => ondoor({ swing: "in" })}>Into room</button>
          <button type="button" class:active={door.swing === "out"} aria-pressed={door.swing === "out"}
                  onclick={() => ondoor({ swing: "out" })}>Out of room</button>
        </div>
      {/if}
      <label>
        Width
        <input type="number" min={door.minWidth} max={door.maxWidth} step="1" value={door.width ?? ""} placeholder="–"
               onchange={(e) => { const next = readNumber(e, door.minWidth, door.maxWidth); if (next !== null) ondoor({ width: next }); }}>
        <span class="unit">cm</span>
      </label>
      <button type="button" onclick={ondoorremove}>Remove door</button>
    {:else if parts}
      <span>{parts.doors && parts.furniture ? `${parts.count} parts` : parts.doors ? `${parts.count} doors` : `${parts.count} furniture items`}</span>
      <button type="button" onclick={onpartsremove}>Remove</button>
    {:else if selection?.points > 0}
      <span>{plural(selection.points, "corner")}</span>
      {#if selection.maxRadius > 0}
        <label>
          Radius
          <input type="range" min="0" max={selection.maxRadius} step="1" value={selection.radius}
                 oninput={(e) => onradius(Number(e.currentTarget.value))}>
          <input type="number" min="0" max={selection.maxRadius} step="1" value={selection.radius}
                 oninput={(e) => { const next = readLive(e, 0, selection.maxRadius); if (next !== null) onradius(next); }}
                 onchange={(e) => commitNumber(e, 0, selection.maxRadius, (value) => onradius(value))}>
          <span class="unit">cm</span>
        </label>
        <button type="button" disabled={selection.radius === 0} onclick={() => onradius(0)}>Square corner</button>
      {/if}
    {:else if selection?.edges > 0}
      <span>{plural(selection.edges, "edge")}</span>
      {#if selection.wallEdges > 0}
        <button type="button" onclick={() => onhideedges(selection.edgesHidden !== "all")}
                title="A hidden wall keeps the room's shape but draws no wall line, e.g. where a corridor opens into the room">
          {selection.edgesHidden === "all" ? "Show wall" : "Hide wall"}
        </button>
      {/if}
    {:else if selection?.count > 1}
      <span>{selection.grouped ? `Group · ${plural(selection.count, "shape")}` : `${plural(selection.count, "shape")} selected`}</span>
      {@render kindSwitch()}
      {#if selection.rooms > 1 && onnumberrooms}
        <span class="number-label">Number</span>
        <div class="segmented" role="group" aria-label="Number which text">
          <button type="button" class:active={numberField === "name"} aria-pressed={numberField === "name"} onclick={() => numberField = "name"}>Name</button>
          <button type="button" class:active={numberField === "subtitle"} aria-pressed={numberField === "subtitle"} onclick={() => numberField = "subtitle"}>Subtitle</button>
        </div>
        <label>
          from
          <input type="text" class="number-start" placeholder="e.g. 149" bind:value={numberStart}
                 onkeydown={(e) => e.key === "Enter" && numberStart.trim() && onnumberrooms({ field: numberField, start: numberStart })}>
        </label>
        <button type="button" disabled={!numberStart.trim()} title="Numbers the rooms in the order you selected them"
                onclick={() => onnumberrooms({ field: numberField, start: numberStart })}>Apply</button>
      {/if}
    {:else if selection}
      {#if selection.kinds}
        {@render kindSwitch()}
      {:else}
        <span>{selection.kindLabel}</span>
      {/if}
      {#if selection.shape.kind === "room"}
        <label>
          Name
          <input type="text" value={selection.shape.name}
                 onchange={(e) => onname(e.currentTarget.value)}
                 onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
        </label>
        <label>
          Subtitle
          <input type="text" value={selection.shape.subtitle ?? ""} placeholder="e.g. 138"
                 onchange={(e) => onsubtitle(e.currentTarget.value)}
                 onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
        </label>
      {/if}
      {#if selection.legacy}
        <label>
          Stroke (all traces)
          <input type="number" min="1" max={MAX_WIDTH} step="1" value={lineWidth}
                 oninput={(e) => { const next = readLive(e, 1, MAX_WIDTH); if (next !== null) onlinewidth(next); }}
                 onchange={(e) => commitNumber(e, 1, MAX_WIDTH, (value) => onlinewidth(value))}>
        </label>
      {/if}
      {#if selection.shape.kind === "image"}
        <label>
          Opacity
          <input type="range" min="5" max="100" step="5" value={Math.round(selection.shape.opacity * 100)}
                 oninput={(e) => onopacity(Number(e.currentTarget.value) / 100)}>
          <span class="unit">{Math.round(selection.shape.opacity * 100)}%</span>
        </label>
        <button type="button" onclick={onfitimage}>Fit to display</button>
        {#if onsetscale}
          <button type="button" title="Click both ends of a length you know on the image and type it in metres" onclick={onsetscale}>Set scale</button>
        {/if}
      {/if}
    {:else if thermostats}
      <span>{plural(thermostats.count, "thermostat")}</span>
      <label>
        Size
        <input type="number" min="10" max="400" step="5" value={thermostats.size ?? ""} placeholder="–"
               onchange={(e) => { const next = readNumber(e, 10, 400); if (next !== null) onthermostatsize(next); }}
               onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
        <span class="unit">%</span>
      </label>
      {#if thermostats.manual}
        <button type="button" title="Go back to the shared size that fits every room" onclick={() => onthermostatsize(null)}>Auto size</button>
      {/if}
      <label title="Lets the thermostat sit outside the room, joined by a line to a dot inside it">
        <input type="checkbox" checked={thermostats.leader === "all"} indeterminate={thermostats.leader === "mixed"}
               onchange={(e) => onleader(e.currentTarget.checked)}>
        Leader line
      </label>
      <label>
        <input type="checkbox" checked={thermostats.nameShown === "all"} indeterminate={thermostats.nameShown === "mixed"}
               onchange={(e) => onshowname(e.currentTarget.checked)}>
        Room name
      </label>
      {#if onthermostatlink}
        <label title="The atvise object display the thermostat is exported as (xlink:href)">
          Object
          <input type="text" class="thermostat-href" list="thermostat-objects" value={thermostats.href ?? ""} placeholder="Mixed"
                 onchange={(e) => onthermostatlink("href", e.currentTarget.value)}
                 onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
          <datalist id="thermostat-objects">
            <option value={thermostats.defaultHref}></option>
          </datalist>
        </label>
        <label title={thermostats.base ? `Base: ${thermostats.base}` : "The start of the base parameter, e.g. AGENT.OBJECTS.Prostorska_Regulacija_KNX.7N"}>
          Path
          <input type="text" class="thermostat-base" value={thermostats.path ?? ""} placeholder={thermostats.path === null ? "Mixed" : "none"}
                 onchange={(e) => onthermostatlink("path", e.currentTarget.value)}
                 onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
        </label>
        <label title="Added to the end of the path, with a dot between them">
          Suffix
          <select value={thermostats.suffix ?? "mixed"} onchange={(e) => onthermostatlink("suffix", e.currentTarget.value)}>
            {#if thermostats.suffix === null}
              <option value="mixed" disabled>Mixed</option>
            {/if}
            {#each BASE_SUFFIXES as option (option.id)}
              <option value={option.id}>{option.label}</option>
            {/each}
          </select>
        </label>
        {#if thermostats.suffix === "custom"}
          <input type="text" class="thermostat-suffix" aria-label="Custom suffix" value={thermostats.suffixText ?? ""} placeholder={thermostats.suffixText === null ? "Mixed" : "Suffix"}
                 onchange={(e) => onthermostatlink("suffixText", e.currentTarget.value)}
                 onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
        {/if}
      {/if}
    {:else if roomlabels}
      <span>{plural(roomlabels.count, "room name")}</span>
      <label>
        Name size
        <input type="number" min="6" max="120" step="1" value={roomlabels.labelSize ?? ""} placeholder="–"
               onchange={(e) => { const next = readNumber(e, 6, 120); if (next !== null) onlabelsize(next); }}
               onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
      </label>
      {@render labelRotation(roomlabels.labelRotation)}
    {:else}
      <span class="idle">Nothing selected · click an element, or drag to select an area</span>
    {/if}
    {#if selection && selection.roomCount > 0 && selection.points === 0 && selection.edges === 0}
      <label>
        Name size
        <input type="number" min="6" max="120" step="1" value={selection.labelSize ?? ""} placeholder="–"
               onchange={(e) => { const next = readNumber(e, 6, 120); if (next !== null) onlabelsize(next); }}
               onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
      </label>
      {@render labelRotation(selection.labelRotation)}
      <label>
        Category
        <select value={selection.category} onchange={(e) => oncategory(e.currentTarget.value)}>
          {#if selection.category === "mixed"}
            <option value="mixed" disabled>Mixed</option>
          {/if}
          <option value="">Room</option>
          {#each ROOM_CATEGORIES as category}
            <option value={category.id}>{category.label}</option>
          {/each}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={selection.nameShown === "all"}
               indeterminate={selection.nameShown === "mixed"}
               onchange={(e) => onshowname(e.currentTarget.checked)}>
        Name
      </label>
      <label>
        <input type="checkbox" checked={selection.thermostat === "all"}
               indeterminate={selection.thermostat === "mixed"}
               onchange={(e) => onthermostat(e.currentTarget.checked)}>
        Thermostat
      </label>
      {#if selection.thermostat === "all"}
        <label title="Lets the thermostat sit outside the room, joined by a line to a dot inside it">
          <input type="checkbox" checked={selection.leader === "all"}
                 indeterminate={selection.leader === "mixed"}
                 onchange={(e) => onleader(e.currentTarget.checked)}>
          Leader line
        </label>
      {/if}
      {#if selection.furnish}
        <button type="button" disabled={!selection.furnish.supported}
                title={selection.furnish.supported ? "Lay out furniture for this room's category" : "Set a category first"}
                onclick={onfurnish}>{selection.furnish.count ? "Refurnish" : "Furnish"}</button>
        {#if selection.furnish.count}
          <button type="button" onclick={onclearfurniture}>Clear furniture</button>
        {/if}
      {/if}
    {/if}
  {:else if tool === "place"}
    {#if placing}
      <span class="sep" aria-hidden="true"></span>
      <span>{placing.label}</span>
      {#if placing.label !== "Door" && placing.rotatable !== false}
        <button type="button" onclick={onrotateplacing}>Rotate 90° (R)</button>
      {/if}
    {/if}
  {:else if tool === "pipe"}
    <span class="sep" aria-hidden="true"></span>
    <MediumPicker value={medium} onchange={onmedium}/>
    <label>
      Width
      <input type="number" min="1" max="40" step="1" value={pipewidth}
             oninput={(e) => { const next = readLive(e, 1, 40); if (next !== null) onpipewidth(next); }}
             onchange={(e) => commitNumber(e, 1, 40, (value) => onpipewidth(value))}>
    </label>
  {:else if tool !== "pan" && tool !== "text"}
    <span class="sep" aria-hidden="true"></span>
    {#if TARGET_TOOLS.includes(tool)}
      <span>Creates</span>
      <div class="segmented" role="group" aria-label="Shape to create">
        <button type="button" class:active={target === "floor"} aria-pressed={target === "floor"}
                onclick={() => ontarget("floor")}>Floor</button>
        <button type="button" class:active={target === "room"} aria-pressed={target === "room"}
                onclick={() => ontarget("room")}>Room</button>
        <button type="button" class:active={target === "wall"} aria-pressed={target === "wall"}
                onclick={() => ontarget("wall")}>Wall</button>
      </div>
    {/if}
    {#if tool === "line" || tool === "rect"}
      <label>
        Stroke
        <input type="number" min="1" max={MAX_WIDTH} step="1" value={lineWidth}
               oninput={(e) => { const next = readLive(e, 1, MAX_WIDTH); if (next !== null) onlinewidth(next); }}
               onchange={(e) => commitNumber(e, 1, MAX_WIDTH, (value) => onlinewidth(value))}>
      </label>
    {/if}
    {#if tool === "line"}
      <label>
        Routing
        <select value={elbow} onchange={(e) => onelbow(e.currentTarget.value)}>
          {#each elbows as option}
            <option value={option.id}>{option.label}</option>
          {/each}
        </select>
      </label>
    {/if}
    <label>
      <input type="checkbox" checked={snapToGrid} onchange={(e) => onsnap(e.currentTarget.checked)}>
      Snap to grid
    </label>
  {/if}
</div>

<script>
  import Modal from "@pathfinder/core/components/Modal.svelte";
  import { HYDRONIC_ELEMENTS } from "@pathfinder/diagram/elements.js";
  import { VALVE_POSITIONS, flowKind, sourceLabel, sourceVariable } from "@pathfinder/diagram/flow.js";

  let { title, pipe = null, fitting = null, sources = [], links = [], automatic = false, onlinks, onauto, onvalue, onclose } = $props();

  const KIND_LABELS = { pump: "Pump", valve: "Valve", threeWay: "Three-way valve" };

  function kindLabel(source){
    return source.element ? HYDRONIC_ELEMENTS[source.fitting.type]?.label ?? "Element" : KIND_LABELS[source.kind];
  }
  const JOINED = ["AB_A", "A_B"];

  function linkOf(source){
    return links.find((link) => link.fittingId === source.fitting.id) ?? null;
  }

  function toggle(source){
    const link = linkOf(source);
    onlinks(link
      ? links.filter((entry) => entry !== link)
      : [...links, source.kind === "threeWay" ? { fittingId: source.fitting.id, positions: [...JOINED] } : { fittingId: source.fitting.id }]);
  }

  function toggleAny(source){
    const link = linkOf(source);
    if (!link) return;
    onlinks(links.map((entry) => {
      if (entry !== link) return entry;
      const { any, ...rest } = entry;
      return any ? rest : { ...rest, any: true };
    }));
  }

  function togglePosition(source, id){
    const link = linkOf(source);
    if (!link) return;
    const positions = link.positions?.includes(id) ? link.positions.filter((entry) => entry !== id) : [...(link.positions ?? []), id];
    onlinks(links.map((entry) => entry === link ? { ...entry, positions: VALVE_POSITIONS.map((position) => position.id).filter((key) => positions.includes(key)) } : entry));
  }

  function commit(key, value, current){
    if (value.trim() !== current) onvalue(key, value.trim());
  }
</script>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13px;
  }

  .source {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    min-height: 32px;
  }

  .source label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 220px;
    cursor: pointer;
  }

  .source label span {
    font-weight: 600;
    color: #334155;
  }

  .source label small {
    font-size: 11px;
    color: #64748b;
  }

  .positions {
    display: flex;
    gap: 4px;
  }

  .positions button {
    height: 26px;
    padding: 0 9px;
    border: 1px solid #cbd5e1;
    border-radius: 13px;
    background: #ffffff;
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
  }

  .positions button.on {
    border-color: #2563eb;
    background: #eff6ff;
    color: #1d4ed8;
  }

  .field {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
  }

  .field > span {
    font-weight: 600;
    color: #334155;
  }

  input[type="text"] {
    height: 34px;
    padding: 2px 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 12px;
    color: #0f172a;
  }

  input[type="text"]:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
  }

  .note {
    margin: 0 0 4px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #f1f5f9;
    font-size: 12px;
    color: #475569;
  }

  .empty {
    margin: 0;
    padding: 12px 14px;
    border-radius: 8px;
    background: #fffbeb;
    font-size: 12px;
    color: #92400e;
  }

  .footer-button {
    height: 32px;
    padding: 0 14px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
    cursor: pointer;
  }

  .footer-button:hover {
    background: #f1f5f9;
  }

  .footer-button.primary {
    border-color: #2563eb;
    background: #2563eb;
    color: #ffffff;
  }

  .footer-button.primary:hover {
    background: #1d4ed8;
  }
</style>

<Modal {title} subtitle={pipe ? "The pipe shows its colour while every Required one and at least one Either one lets water through, and turns grey otherwise." : fitting?.type === "threeWayValve" ? "The value this valve reports in each position. Leave a position empty if the valve never uses it." : "The value that means water flows. Leave it empty for anything above 0, or true."} width={620} {onclose}>
  <div class="rows">
    {#if pipe}
      {#if automatic && links.length}
        <p class="note">Connected automatically. Ticking or unticking anything turns this pipe to manual.</p>
      {/if}
      {#if !sources.length}
        <p class="empty">There are no pumps or valves in this drawing yet.</p>
      {/if}
      {#each sources as source (source.fitting.id)}
        {@const link = linkOf(source)}
        <div class="source">
          <label>
            <input type="checkbox" checked={!!link} onchange={() => toggle(source)}>
            <span>{sourceLabel(source)}</span>
            <small>{kindLabel(source)}{sourceVariable(source) ? "" : " · no variable"}</small>
          </label>
          {#if link}
            <div class="positions" role="group" aria-label="How this one counts">
              <button type="button" class:on={!link.any} aria-pressed={!link.any} title="The pipe only flows while this one lets water through"
                      onclick={() => link.any && toggleAny(source)}>Required</button>
              <button type="button" class:on={!!link.any} aria-pressed={!!link.any} title="The pipe flows while at least one of the Either ones lets water through"
                      onclick={() => !link.any && toggleAny(source)}>Either</button>
            </div>
          {/if}
          {#if link && source.kind === "threeWay"}
            <div class="positions" role="group" aria-label="Positions with flow in this pipe">
              {#each VALVE_POSITIONS as position (position.id)}
                <button type="button" class:on={link.positions?.includes(position.id)} aria-pressed={!!link.positions?.includes(position.id)}
                        onclick={() => togglePosition(source, position.id)}>{position.label}</button>
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    {:else if fitting?.type === "threeWayValve"}
      {#each VALVE_POSITIONS as position (position.id)}
        {@const current = fitting.positions?.[position.id] ?? position.fallback}
        <label class="field">
          <span>{position.label} value</span>
          <input type="text" value={current} spellcheck="false" autocomplete="off" placeholder="Not used"
                 onchange={(e) => commit(position.id, e.currentTarget.value, current)} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
        </label>
      {/each}
    {:else if fitting}
      <label class="field">
        <span>{flowKind(fitting) === "pump" ? "On" : "Open"} when value is</span>
        <input type="text" value={fitting.openValue ?? ""} spellcheck="false" autocomplete="off" placeholder="Above 0 or true"
               onchange={(e) => commit("open", e.currentTarget.value, fitting.openValue ?? "")} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}>
      </label>
    {/if}
  </div>
  {#snippet footer()}
    {#if pipe && !automatic}
      <button type="button" class="footer-button" onclick={onauto}>Use automatic</button>
    {/if}
    <button type="button" class="footer-button primary" onclick={onclose}>Done</button>
  {/snippet}
</Modal>

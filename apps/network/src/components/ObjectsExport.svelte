<script>
  import { connectConfig } from "../connect.js";
  import { objectsCsv, objectName, topicOf, OBJECT_CSV_DEFAULTS } from "../objectsCsv.js";
  import { HYDRONIC_ELEMENTS } from "@pathfinder/diagram/elements.js";
  import Modal from "@pathfinder/core/components/Modal.svelte";

  let { shapes, allShapes, name = null, onnotice, onclose } = $props();

  const KEY = "pathfinder.objectsCsv";

  let options = $state(read());
  let topics = $derived(connectConfig(allShapes).topics);
  let devices = $derived(shapes
    .filter((shape) => shape.kind === "equipment" && ["ip", "rtu"].includes(HYDRONIC_ELEMENTS[shape.type]?.device))
    .sort((a, b) => a.y - b.y || a.x - b.x));
  let excluded = $state(new Set());
  let entries = $derived(devices.filter((device) => !excluded.has(device.id)).map((device) => ({
    name: device.name || HYDRONIC_ELEMENTS[device.type].label,
    connection: topics.get(device.id) ?? null,
    symbols: device.params?.symbols ?? []
  })));
  let result = $derived(objectsCsv(entries, options));

  function read(){
    try {
      return { ...OBJECT_CSV_DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
      return { ...OBJECT_CSV_DEFAULTS };
    }
  }

  function remember(){
    try {
      localStorage.setItem(KEY, JSON.stringify(options));
    } catch {}
  }

  function toggle(id){
    const next = new Set(excluded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    excluded = next;
  }

  function download(){
    remember();
    const url = URL.createObjectURL(new Blob([result.text], { type: "text/csv;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `${name ? name.replace(/[^\w.-]+/g, "_") : "Pathfinder"}.atvise-objects.csv` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onclose();
    onnotice?.(`Saved ${result.objects} object${result.objects === 1 ? "" : "s"} with ${result.variables} mirrored variable${result.variables === 1 ? "" : "s"}${result.skipped.length ? ` · ${result.skipped.length} skipped` : ""}`);
  }
</script>

<style>
  .content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 13px;
    color: #334155;
  }

  p {
    margin: 0;
    color: #64748b;
  }

  .fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 12px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-weight: 600;
  }

  label.wide {
    grid-column: 1 / -1;
  }

  input[type="text"] {
    height: 32px;
    padding: 2px 8px;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 12px;
  }

  ul {
    margin: 0;
    padding: 6px 8px;
    max-height: 240px;
    overflow: auto;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
    list-style: none;
  }

  li label {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    font-weight: 500;
  }

  .topic,
  .count {
    font-size: 11.5px;
    font-weight: 400;
    color: #94a3b8;
  }

  .count.none {
    color: #b45309;
  }

  .skipped li {
    color: #b45309;
  }

  .go {
    height: 32px;
    padding: 0 16px;
    border: 1px solid #2563eb;
    border-radius: 6px;
    background: #2563eb;
    font-family: inherit;
    font-size: 12px;
    font-weight: 700;
    color: #ffffff;
    cursor: pointer;
  }

  .go:disabled {
    border-color: #cbd5e1;
    background: #e2e8f0;
    color: #94a3b8;
    cursor: not-allowed;
  }
</style>

<Modal title="atvise objects (CSV)" subtitle="Object instances with every register mirrored, for Node Actions → ATVISE → CSVImport" width={680} {onclose}>
  <div class="content">
    <div class="fields">
      <label class="wide">
        Object folder
        <input type="text" bind:value={options.folder} placeholder="e.g. Prostorska_Regulacija.Nadstropje (under AGENT.OBJECTS)">
      </label>
      <label class="wide">
        Object type
        <input type="text" bind:value={options.type} placeholder="e.g. ObjectTypes.PROJECT.Prostorska_Regulacija">
      </label>
      <label>
        Data source
        <input type="text" bind:value={options.source} placeholder="Connect">
      </label>
      <label>
        Namespace
        <input type="text" bind:value={options.namespace} placeholder="1">
      </label>
      <label class="wide">
        Topic prefix (optional)
        <input type="text" bind:value={options.prefix} placeholder="e.g. Nadstropje, when the connect topics sit in a folder">
      </label>
    </div>
    <p>Devices on this page. Topics follow the atvise connect export of all pages.</p>
    <ul>
      {#each devices as device (device.id)}
        {@const total = device.params?.symbols?.length ?? 0}
        {@const connection = topics.get(device.id)}
        <li>
          <label>
            <input type="checkbox" checked={!excluded.has(device.id)} onchange={() => toggle(device.id)}>
            {objectName(device.name || HYDRONIC_ELEMENTS[device.type].label)}
            <span class="topic">{connection ? `→ ${topicOf(connection, options)}` : "→ no topic"}</span>
            <span class="count" class:none={!total}>{total ? `${total} register${total === 1 ? "" : "s"}` : "no registers"}</span>
          </label>
        </li>
      {/each}
    </ul>
    {#if result.skipped.length}
      <p>Skipped:</p>
      <ul class="skipped">
        {#each result.skipped as reason}
          <li>{reason}</li>
        {/each}
      </ul>
    {/if}
  </div>
  {#snippet footer()}
    <button type="button" class="go" disabled={!result.objects} onclick={download}>Download CSV ({result.objects} object{result.objects === 1 ? "" : "s"}, {result.variables} variables)</button>
  {/snippet}
</Modal>

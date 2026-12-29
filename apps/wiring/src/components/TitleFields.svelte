<script>
  import { TITLE_FIELDS } from "../titleBlock.js";

  /* defaults = what the sheet shows while a field is empty. */
  let { title, defaults = {}, onchange } = $props();
</script>

<style>
  .title-fields {
    display: grid;
    grid-template-columns: 170px minmax(0, 1fr);
    align-items: start;
    gap: 12px 16px;
  }

  label {
    padding-top: 7px;
    font-size: 13px;
    font-weight: 500;
    color: #0f172a;
  }

  small {
    display: block;
    margin-top: 1px;
    font-size: 12px;
    font-weight: 400;
    color: #64748b;
  }

  input,
  textarea {
    width: 100%;
    padding: 7px 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.4;
    color: #0f172a;
    box-sizing: border-box;
    resize: none;
  }

  input:focus,
  textarea:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
  }
</style>

<div class="title-fields">
  {#each TITLE_FIELDS as entry (entry.key)}
    <label for="title-{entry.key}">{entry.label}<small>{entry.field}</small></label>
    {#if entry.lines}
      <textarea id="title-{entry.key}" rows={entry.lines} value={title[entry.key] ?? ""} placeholder={defaults[entry.key] ?? ""} spellcheck="false"
                oninput={(e) => onchange(entry.key, e.currentTarget.value)}></textarea>
    {:else}
      <input id="title-{entry.key}" type="text" value={title[entry.key] ?? ""} placeholder={defaults[entry.key] ?? entry.placeholder ?? ""} spellcheck="false" autocomplete="off"
             oninput={(e) => onchange(entry.key, e.currentTarget.value)}>
    {/if}
  {/each}
</div>

<svelte:options namespace="svg"/>

<script>
  let { item } = $props();

  const W = 243;
  const H = 83;
  const BORDER = "#475569";
  const NAME = "#1E293B";
  const TEXT = "#475569";
  const MUTED = "#64748B";
  const IDLE = "#CBD5E1";
  const RING = "#94A3B8";
  const FONT = "Roboto, 'IBM Plex Sans', sans-serif";

  let fill = $derived(`device-fill-${item.id}`);
  let detailed = $derived(item.device === "ip" || item.device === "rtu");
  let transform = $derived([
    item.rotation ? `rotate(${item.rotation} ${item.cx} ${item.cy})` : "",
    `translate(${item.cx - item.width / 2} ${item.cy - item.height / 2})`,
    `scale(${item.width / W} ${item.height / H})`
  ].join(" "));

  function fit(text, limit){
    return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
  }
</script>

<g {transform}>
  <defs>
    <linearGradient id={fill} x1="0.5" x2="0.5" y1="0.43734" y2="1.01491">
      <stop offset="0" stop-color="#F8FAFC"/>
      <stop offset="1" stop-color="#F1F5F9"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width={W} height={H} rx="6.075" ry="6.225" fill="url(#{fill})" stroke={BORDER} stroke-width="2"/>
  {#if detailed}
    <text x="15.223" y="23.702" font-family={FONT} font-size="18" font-weight="bold" fill={NAME}>{fit(item.name, 20)}</text>
    <text x="15.223" y="47.303" font-family={FONT} font-size="18" fill={TEXT}>{fit(item.address, 17)}</text>
    <text x="15.223" y="71.637" font-family={FONT} font-size="18" font-weight="bold" fill={MUTED}>...</text>
    <text x="198.038" y="47.303" font-family={FONT} font-size="18" fill={TEXT}>S</text>
    <text x="198.038" y="71.637" font-family={FONT} font-size="18" fill={TEXT}>R</text>
    <circle cx="223.479" cy="41.304" r="7" fill={IDLE} stroke={RING} stroke-width="1"/>
    <circle cx="223.479" cy="65.637" r="7" fill={IDLE} stroke={RING} stroke-width="1"/>
  {:else if item.device === "gateway"}
    <text x={W / 2} y="35.5" text-anchor="middle" font-family={FONT} font-size="18" font-weight="bold" fill={NAME}>{fit(item.name, 22)}</text>
    <text x={W / 2} y="59.5" text-anchor="middle" font-family={FONT} font-size="18" fill={TEXT}>{fit(item.address, 22)}</text>
  {:else}
    <text x={W / 2} y={H / 2 + 6} text-anchor="middle" font-family={FONT} font-size="18" font-weight="bold" fill={NAME}>{fit(item.name, 22)}</text>
  {/if}
</g>

<svelte:options namespace="svg"/>

<script>
  let { shapes, sources, interactive } = $props();

  let images = $derived(shapes.filter((shape) => shape.kind === "image"));

  function placement(image){
    const cx = image.x + image.width / 2;
    const cy = image.y + image.height / 2;
    const sx = image.mirror?.x ? -1 : 1;
    const sy = image.mirror?.y ? -1 : 1;
    if (!image.rotation && sx === 1 && sy === 1) return undefined;
    return `rotate(${image.rotation ?? 0} ${cx} ${cy}) translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
  }
</script>

<style>
  .hit {
    cursor: move;
  }
</style>

<g class="image-layer">
  {#each images as image (image.id)}
    {#if sources[image.imageId]}
      <image href={sources[image.imageId]} x={image.x} y={image.y} width={image.width} height={image.height}
             opacity={image.opacity} preserveAspectRatio="none" data-shape-id={image.id} transform={placement(image)}
             class:hit={interactive && !image.locked}
             pointer-events={interactive && !image.locked ? "all" : "none"} role="presentation"/>
    {/if}
  {/each}
</g>

<!-- Minijogo de brincar: toque nos grãos antes que caiam no chão. -->
<script lang="ts">
  let { onDone }: { onDone: (score: number) => void } = $props();

  const DURATION = 8000;
  let grains = $state<{ id: number; x: number; fall: number; gold: boolean }[]>([]);
  let score = $state(0);
  let left = $state(DURATION / 1000);
  let over = $state(false);

  $effect(() => {
    let id = 0;
    const spawn = setInterval(() => {
      const gold = Math.random() < 0.15;
      grains.push({ id: id++, x: 8 + Math.random() * 84, fall: gold ? 1.4 : 1.8 + Math.random() * 0.8, gold });
    }, 420);
    const clock = setInterval(() => (left = Math.max(0, left - 1)), 1000);
    const end = setTimeout(() => {
      clearInterval(spawn);
      over = true;
      grains = [];
      setTimeout(() => onDone(score), 1300);
    }, DURATION);
    return () => { clearInterval(spawn); clearInterval(clock); clearTimeout(end); };
  });

  function catchGrain(id: number, gold: boolean) {
    if (over) return;
    score += gold ? 3 : 1;
    grains = grains.filter(g => g.id !== id);
    navigator.vibrate?.(15);
  }
</script>

<div class="fixed inset-0 z-20 flex flex-col bg-gradient-to-b from-sky-700 to-emerald-800 select-none">
  <div class="flex justify-between p-5 text-xl font-bold">
    <span>🌾 {score}</span>
    <span class="font-mono tabular-nums">{left}s</span>
  </div>
  <p class="text-center text-sm text-sky-100">Toque nos grãos! Os dourados valem 3.</p>

  <div class="relative flex-1 overflow-hidden">
    {#each grains as g (g.id)}
      <button
        class="grain absolute -top-10 size-14 text-4xl"
        style:left="{g.x}%"
        style:animation-duration="{g.fall}s"
        onpointerdown={() => catchGrain(g.id, g.gold)}
        onanimationend={() => (grains = grains.filter(x => x.id !== g.id))}
        aria-label={g.gold ? 'grão dourado' : 'grão'}
      >{g.gold ? '🌟' : '🌽'}</button>
    {/each}

    {#if over}
      <div class="absolute inset-0 flex flex-col items-center justify-center gap-2">
        <p class="text-3xl font-black">Pegou {score}!</p>
        <p class="text-xl">+{Math.min(35, score * 3)} ⭐</p>
      </div>
    {/if}
  </div>
</div>

<style>
  .grain { transform: translateX(-50%); animation: fall linear forwards; touch-action: none; }
  @keyframes fall { to { top: 100%; } }
</style>

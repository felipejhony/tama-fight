<!-- Briga provisória (o amigo 2 pode refinar): roteiro de fight.ts tocado pelo tempo da arena. -->
<script lang="ts">
  import { PHASE_MS, type RoomState } from '../../../shared/types.ts';
  import { fightScript, hpAt } from './fight';
  import Pet from './Pet.svelte';

  let { room }: { room: RoomState } = $props();

  const POS = [{ x: 22, y: 68 }, { x: 78, y: 68 }, { x: 50, y: 30 }];
  const SFX = ['POW!', 'BAM!', 'PÁ!', 'TÓIN!', 'CRÁ!'];
  const FEATHERS = [[-30, -20], [25, -28], [-18, 22], [30, 15], [0, -35]];

  const fight = $derived(fightScript(room.ranking ?? [room.players.map(p => p.id)]));
  const progress = $derived(Math.min(1, 1 - room.msLeft / PHASE_MS.arena));
  const lastIdx = $derived(fight.hits.findLastIndex(h => h.t <= progress));
  const hit = $derived(fight.hits[lastIdx]);
  const done = $derived(progress > 0.93);
  const idx = (id: string) => room.players.findIndex(p => p.id === id);
  const hitPos = $derived(hit ? POS[idx(hit.to)] : POS[0]);
  const winners = $derived(new Set(room.ranking?.[0] ?? []));

  const els: Record<string, HTMLElement> = {};
  let shown = -1; // último golpe já animado (não reativo de propósito)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  $effect(() => {
    if (lastIdx <= shown || !hit) return;
    shown = lastIdx;
    navigator.vibrate?.(40);
    const a = els[hit.from], t = els[hit.to];
    if (!a || !t || still) return;
    const ra = a.getBoundingClientRect(), rt = t.getBoundingClientRect();
    const dx = (rt.left - ra.left) * 0.6, dy = (rt.top - ra.top) * 0.6;
    a.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? 12 : -12}deg)`, offset: 0.45 }, { transform: 'none' }],
      { duration: 420, easing: 'ease-in-out' });
    t.animate([{ transform: 'none', filter: 'none' }, { transform: `translate(${dx * 0.25}px, ${dy * 0.25}px)`, filter: 'brightness(2.2)', offset: 0.5 }, { transform: 'none', filter: 'none' }],
      { duration: 420, delay: 160, easing: 'ease-out' });
  });
</script>

<div class="relative h-96 overflow-hidden rounded-[50%] border-8 border-amber-800 bg-[radial-gradient(circle,#b45309_0%,#78350f_70%)]">
  {#each room.players as p, i (p.id)}
    {@render fighter(p.id, p.nick, p.color, POS[i].x, POS[i].y, hpAt(fight, p.id, progress), progress >= fight.koAt[p.id])}
  {/each}

  {#if hit && !done}
    {#key lastIdx}
      <div class="pointer-events-none absolute z-20" style:left="{hitPos.x}%" style:top="{hitPos.y - 8}%">
        <span class="pow absolute -translate-1/2 text-2xl font-black text-yellow-300 [text-shadow:2px_2px_0_#b91c1c]">💥{SFX[lastIdx % SFX.length]}</span>
        <span class="dmg absolute -translate-x-1/2 font-bold text-red-300">-{hit.dmg}</span>
        {#each FEATHERS as [fx, fy]}
          <span class="feather absolute size-2 rounded-full" style:--fx="{fx}px" style:--fy="{fy}px"
            style:background={['#a78bfa', '#5eead4', '#fdba74'][room.players[idx(hit.to)]?.color ?? 0]}></span>
        {/each}
      </div>
    {/key}
  {/if}

  {#if done}
    <p class="absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 text-center text-4xl font-black text-yellow-300 [text-shadow:3px_3px_0_#b91c1c]">
      {winners.size > 1 ? 'EMPATE!' : 'VITÓRIA!'}
    </p>
  {/if}
</div>

{#snippet fighter(id: string, nick: string, color: 0 | 1 | 2, x: number, y: number, hp: number, ko: boolean)}
  <div class="absolute flex w-28 -translate-1/2 flex-col items-center" style:left="{x}%" style:top="{y}%">
    <span class="text-xs font-bold">{nick}{done && winners.has(id) ? ' 👑' : ''}</span>
    <div class="mb-1 h-2 w-20 overflow-hidden rounded-full bg-slate-900">
      <div class="h-full transition-all duration-300 {hp > 50 ? 'bg-teal-400' : hp > 20 ? 'bg-amber-400' : 'bg-red-500'}" style:width="{hp}%"></div>
    </div>
    <div bind:this={els[id]} class="transition-transform duration-500 {ko ? 'rotate-90 opacity-60 grayscale' : ''}">
      <Pet stage="adult" {color} size={92} flip={x > 50}
        reaction={ko ? 'sleeping' : done && winners.has(id) ? 'playing' : hp < 30 ? 'tired' : 'idle'} />
    </div>
    {#if ko}<span class="text-sm font-black text-red-400">K.O.</span>{/if}
  </div>
{/snippet}

<style>
  .pow { animation: pop 0.5s ease-out forwards; }
  .dmg { animation: up 0.8s ease-out forwards; top: 10px; }
  .feather { animation: burst 0.6s ease-out forwards; }
  @keyframes pop { from { scale: 0.3; opacity: 1; } 60% { scale: 1.3; } to { scale: 1; opacity: 0; } }
  @keyframes up { to { translate: -50% -30px; opacity: 0; } }
  @keyframes burst { to { translate: var(--fx) var(--fy); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .pow, .dmg, .feather { animation-duration: 0s; } }
</style>

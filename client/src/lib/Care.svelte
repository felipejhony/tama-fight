<!-- Quarto do galo: arrastar milho até o bico, apagar a luz para dormir e minijogo para brincar. -->
<script lang="ts">
  import type { Action, ClientToServer, Player, Reaction, RoomState, Stats } from '../../../shared/types.ts';
  import { effect } from './mock';
  import Pet from './Pet.svelte';
  import CatchGame from './CatchGame.svelte';

  let { room, me, conn }: { room: RoomState; me: Player; conn: ClientToServer } = $props();

  const ICON: Record<keyof Stats, string> = { hunger: '🌽', energy: '⚡', joy: '⭐' };
  const METERS = [['hunger', 'Saciedade'], ['energy', 'Energia'], ['joy', 'Alegria']] as const;
  const HINT: Record<Reaction, string> = {
    idle: '', eating: 'Nham nham!', sleeping: 'Zzz…', playing: 'Có-có-ricó!',
    hungry: 'Está com fome!', tired: 'Está cansado… apague a luz.', sad: 'Está triste. Brinque com ele!',
  };
  const ring = (v: number) => (v > 60 ? '#2dd4bf' : v > 30 ? '#fbbf24' : '#ef4444');

  const stage = $derived(room.phase === 'egg' ? 'egg' : room.phase === 'baby' ? 'baby' : 'adult');
  const locked = $derived(room.phase === 'egg');

  let petEl = $state<HTMLElement>();
  let drag = $state<{ x: number; y: number } | null>(null);
  let gaming = $state(false);
  let floats = $state<{ id: number; text: string }[]>([]);

  function send(a: Action, score?: number) {
    conn.action(a, score);
    navigator.vibrate?.(30);
    const text = (Object.entries(effect(a, score)) as [keyof Stats, number][])
      .filter(([, v]) => v !== 0).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)}${ICON[k]}`).join(' ');
    if (!text) return;
    const id = Math.random();
    floats.push({ id, text });
    setTimeout(() => (floats = floats.filter(f => f.id !== id)), 900);
  }

  // Arrastar o milho: solta em cima do galo = come.
  function grab(e: PointerEvent) {
    if (locked || me.asleep) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY };
  }
  function moveDrag(e: PointerEvent) {
    if (drag) drag = { x: e.clientX, y: e.clientY };
  }
  function drop() {
    if (!drag || !petEl) return;
    const r = petEl.getBoundingClientRect();
    const hit = drag.x > r.left - 20 && drag.x < r.right + 20 && drag.y > r.top - 20 && drag.y < r.bottom + 20;
    drag = null;
    if (hit) send('feed');
  }
</script>

<!-- medidores redondos -->
<div class="flex justify-around">
  {#each METERS as [key, label] (key)}
    {@render meter(key, label, Math.round(me.stats[key]))}
  {/each}
</div>

{#snippet meter(key: keyof Stats, label: string, v: number)}
  <div class="flex flex-col items-center gap-1" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
    <div class="grid size-16 place-items-center rounded-full {v <= 30 ? 'animate-pulse' : ''}"
      style:background="conic-gradient({ring(v)} {v}%, #334155 0)">
      <div class="grid size-12 place-items-center rounded-full bg-slate-900 text-2xl">{ICON[key]}</div>
    </div>
    <span class="text-xs text-slate-400">{label}</span>
  </div>
{/snippet}

<!-- quarto -->
<section class="relative flex flex-col items-center overflow-hidden rounded-3xl bg-gradient-to-b from-indigo-300/30 from-60% to-amber-900/60 to-60% pt-6 pb-3">
  <div class="absolute top-3 left-4 text-3xl" aria-hidden="true">🖼️</div>
  <div class="absolute top-3 right-4 text-3xl" aria-hidden="true">{me.asleep ? '🌙' : '🪟'}</div>
  <div bind:this={petEl} class="relative z-10"><Pet {stage} color={me.color} reaction={me.reaction} size={170} /></div>
  {#each floats as f (f.id)}
    <span class="float-up pointer-events-none absolute top-6 z-10 text-lg font-bold">{f.text}</span>
  {/each}
  <p class="z-10 h-6 text-sm text-slate-100" aria-live="polite">
    {locked ? 'Seu ovo está chocando…' : HINT[me.reaction]}
  </p>
  {#if me.asleep}<div class="pointer-events-none absolute inset-0 bg-slate-950/75 transition"></div>{/if}
</section>

<!-- ações -->
<div class="grid grid-cols-3 gap-2">
  <button
    class="flex touch-none flex-col items-center rounded-xl bg-slate-700 p-3 font-bold disabled:opacity-40"
    disabled={locked || me.asleep}
    onpointerdown={grab}
    onpointermove={moveDrag}
    onpointerup={drop}
    onpointercancel={() => (drag = null)}
    onclick={e => e.detail === 0 && send('feed')}
    aria-label="Milho: arraste até o galo"
  ><span class="text-3xl">🌽</span><span>Arraste</span></button>

  <button
    class="flex flex-col items-center rounded-xl p-3 font-bold disabled:opacity-40 {me.asleep ? 'bg-amber-300 text-slate-900' : 'bg-slate-700'}"
    disabled={locked}
    onclick={() => send(me.asleep ? 'wake' : 'sleep')}
  ><span class="text-3xl">💡</span><span>{me.asleep ? 'Acender' : 'Apagar luz'}</span></button>

  <button
    class="flex flex-col items-center rounded-xl bg-slate-700 p-3 font-bold disabled:opacity-40"
    disabled={locked || me.asleep || me.stats.energy < 10}
    onclick={() => (gaming = true)}
  ><span class="text-3xl">🎮</span><span>Brincar</span></button>
</div>
{#if !locked && !me.asleep}<p class="text-center text-xs text-slate-500">Arraste o 🌽 até o galo para alimentar</p>{/if}

{#if drag}
  <span class="pointer-events-none fixed z-30 -translate-1/2 text-4xl" style:left="{drag.x}px" style:top="{drag.y}px">🌽</span>
{/if}

{#if gaming}
  <CatchGame onDone={score => { gaming = false; send('play', score); }} />
{/if}

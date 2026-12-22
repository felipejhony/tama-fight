<script lang="ts">
  import type { RoomState } from '../../shared/types.ts';
  import { createMock } from './lib/mock';
  import Pet from './lib/Pet.svelte';
  import Care from './lib/Care.svelte';
  import Arena from './lib/Arena.svelte';

  // shortcut: só o servidor falso; quando o servidor real existir, trocar por socket.io-client com a mesma interface.
  let room = $state<RoomState | null>(null);
  let myId = $state('');
  let nick = $state('');
  const conn = createMock(s => (room = s), new URLSearchParams(location.search).has('fast') ? 10 : 1);

  const me = $derived(room?.players.find(p => p.id === myId));
  const care = $derived(room?.phase === 'egg' || room?.phase === 'baby' || room?.phase === 'adult');
  const clock = $derived.by(() => {
    const t = Math.max(0, Math.ceil((room?.msLeft ?? 0) / 1000));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  });

  const PHASE_NAME = { lobby: 'Sala de espera', egg: 'Ovo', baby: 'Pintinho', adult: 'Galo', arena: 'Briga!', podium: 'Pódio' };
  const PLACES = ['🥇', '🥈', '🥉'];

  function join(e: SubmitEvent) {
    e.preventDefault();
    if (nick.trim()) conn.join(nick.trim(), id => (myId = id));
  }
  const playerOf = (id: string) => room?.players.find(p => p.id === id);
</script>

<main class="mx-auto flex min-h-dvh max-w-sm flex-col gap-4 p-5 text-slate-100">
  <h1 class="text-center text-3xl font-black tracking-wide">ARENA <span class="text-teal-300">PET</span></h1>

  {#if !me || !room}
    <div class="flex justify-center gap-2"><Pet stage="adult" color={0} size={80} /><Pet stage="adult" color={1} size={80} reaction="playing" /><Pet stage="adult" color={2} size={80} flip /></div>
    <form onsubmit={join} class="flex flex-col gap-3">
      <label for="nick" class="text-sm text-slate-400">Seu apelido</label>
      <input id="nick" bind:value={nick} maxlength="12" class="rounded-xl bg-slate-800 p-3 text-lg" autocomplete="off" />
      <button class="rounded-xl bg-teal-400 p-3 font-bold text-slate-900">Entrar</button>
    </form>
  {:else}
    <header class="flex items-baseline justify-between">
      <span class="text-xl font-bold">{PHASE_NAME[room.phase]}</span>
      {#if room.phase !== 'lobby'}<span class="font-mono text-2xl tabular-nums">{clock}</span>{/if}
    </header>

    {#if room.phase === 'lobby'}
      <ul class="flex flex-col gap-2">
        {#each room.players as p (p.id)}
          <li class="flex items-center gap-3 rounded-xl bg-slate-800 p-3">
            <Pet stage="egg" color={p.color} size={48} />
            <span class="flex-1">{p.nick}{p.id === myId ? ' (você)' : ''}</span>
            <span class={p.ready ? 'text-teal-300' : 'text-slate-500'}>{p.ready ? 'Pronto' : 'Aguardando'}</span>
          </li>
        {/each}
      </ul>
      <button
        onclick={() => conn.ready(!me.ready)}
        class="rounded-xl p-4 text-lg font-bold {me.ready ? 'bg-slate-700' : 'bg-teal-400 text-slate-900'}"
      >{me.ready ? 'Cancelar' : 'Estou pronto!'}</button>

    {:else if care}
      <Care {room} {me} {conn} />

    {:else if room.phase === 'arena'}
      <Arena {room} />

    {:else if room.phase === 'podium'}
      <ol class="flex flex-col gap-3">
        {#each room.ranking ?? [] as group, i}
          <li class="flex items-center gap-3 rounded-xl p-3 text-lg {i === 0 ? 'bg-amber-400/20 ring-2 ring-amber-300' : 'bg-slate-800'}">
            <span class="text-3xl">{PLACES[i] ?? i + 1}</span>
            {#each group.map(playerOf) as p}
              {#if p}<Pet stage="adult" color={p.color} size={i === 0 ? 64 : 48} reaction={i === 0 ? 'playing' : 'idle'} />{/if}
            {/each}
            <span>{group.map(id => playerOf(id)?.nick ?? id).join(' e ')}{group.length > 1 ? ' (empate)' : ''}</span>
          </li>
        {/each}
      </ol>
      <p class="text-center text-slate-400">Revanche em instantes…</p>
    {/if}
  {/if}
</main>

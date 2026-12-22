<script lang="ts">
  import type { Action, RoomState } from '../../shared/types';
  import { createMock } from './lib/mock';
  import { createRemote } from './lib/remote';
  import Pet from './lib/Pet.svelte';

  // Servidor real por padrão (mesmo IP, porta 3000). ?server=IP:porta muda o endereço.
  // ?mock usa o servidor falso com bots (com ?fast fica 10x mais rápido).
  const params = new URLSearchParams(location.search);
  const serverUrl = 'http://' + (params.get('server') ?? `${location.hostname}:3000`);
  let room = $state<RoomState | null>(null);
  let myId = $state('');
  let nick = $state('');
  let error = $state<string | null>(null);
  const conn = params.has('mock')
    ? createMock(s => (room = s), params.has('fast') ? 10 : 1)
    : createRemote(serverUrl, s => (room = s), msg => (error = msg));

  const me = $derived(room?.players.find(p => p.id === myId));
  const care = $derived(room?.phase === 'egg' || room?.phase === 'baby' || room?.phase === 'adult');
  const stage = $derived(room?.phase === 'egg' ? 'egg' : room?.phase === 'baby' ? 'baby' : 'adult');
  const clock = $derived.by(() => {
    const t = Math.max(0, Math.ceil((room?.msLeft ?? 0) / 1000));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  });

  const PHASE_NAME = { lobby: 'Sala de espera', egg: 'Ovo', baby: 'Filhote', adult: 'Adulto', arena: 'Arena', podium: 'Pódio' };
  const BARS = [['hunger', 'Saciedade'], ['energy', 'Energia'], ['joy', 'Alegria']] as const;
  const BUTTONS: [Action, string][] = [['feed', 'Alimentar'], ['rest', 'Descansar'], ['play', 'Brincar']];
  const PLACES = ['🥇', '🥈', '🥉'];

  function join(e: SubmitEvent) {
    e.preventDefault();
    if (nick.trim()) conn.join(nick.trim(), id => (myId = id));
  }
  const nickOf = (id: string) => room?.players.find(p => p.id === id)?.nick ?? id;
</script>

<main class="mx-auto flex min-h-dvh max-w-sm flex-col gap-6 bg-slate-900 p-6 text-slate-100">
  <h1 class="text-center text-3xl font-black tracking-wide">ARENA <span class="text-teal-300">PET</span></h1>
  {#if error}<p role="alert" class="rounded-lg bg-rose-900/60 p-3 text-center text-sm">{error}</p>{/if}

  {#if !me || !room}
    <form onsubmit={join} class="flex flex-col gap-3">
      <label for="nick" class="text-sm text-slate-400">Seu apelido</label>
      <input id="nick" bind:value={nick} maxlength="12" class="rounded-lg bg-slate-800 p-3 text-lg" autocomplete="off" />
      <button class="rounded-lg bg-teal-400 p-3 font-bold text-slate-900">Entrar</button>
    </form>
  {:else}
    <header class="flex items-baseline justify-between">
      <span class="text-xl font-bold">{PHASE_NAME[room.phase]}</span>
      {#if room.phase !== 'lobby'}<span class="font-mono text-2xl tabular-nums" aria-live="off">{clock}</span>{/if}
    </header>

    {#if room.phase === 'lobby'}
      <ul class="flex flex-col gap-2">
        {#each room.players as p (p.id)}
          <li class="flex items-center gap-3 rounded-lg bg-slate-800 p-3">
            <Pet stage="egg" color={p.color} />
            <span class="flex-1">{p.nick}{p.id === myId ? ' (você)' : ''}</span>
            <span class={p.ready ? 'text-teal-300' : 'text-slate-500'}>{p.ready ? 'Pronto' : 'Aguardando'}</span>
          </li>
        {/each}
      </ul>
      <button
        onclick={() => conn.ready(!me.ready)}
        class="rounded-lg p-4 text-lg font-bold {me.ready ? 'bg-slate-700' : 'bg-teal-400 text-slate-900'}"
      >{me.ready ? 'Cancelar' : 'Estou pronto!'}</button>

    {:else if care}
      <div class="flex h-40 items-center justify-center"><Pet {stage} color={me.color} reaction={me.reaction} /></div>
      <div class="flex flex-col gap-3">
        {#each BARS as [key, label]}
          <div>
            <div class="flex justify-between text-sm text-slate-400"><span>{label}</span><span>{Math.round(me.stats[key])}</span></div>
            <div class="h-3 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={label} aria-valuenow={Math.round(me.stats[key])} aria-valuemin={0} aria-valuemax={100}>
              <div class="h-full bg-teal-400 transition-all" style="width: {me.stats[key]}%"></div>
            </div>
          </div>
        {/each}
      </div>
      <div class="grid grid-cols-3 gap-2">
        {#each BUTTONS as [a, label]}
          <button
            onclick={() => conn.action(a)}
            disabled={room.phase === 'egg'}
            class="rounded-lg bg-slate-700 p-4 font-bold active:scale-95 disabled:opacity-40"
          >{label}</button>
        {/each}
      </div>
      {#if room.phase === 'egg'}<p class="text-center text-slate-400">Seu ovo está chocando…</p>{/if}

    {:else if room.phase === 'arena'}
      <!-- shortcut: placeholder da luta; o amigo 2 entrega a animação a partir de room.ranking. -->
      <div class="flex flex-1 items-center justify-around">
        {#each room.players as p (p.id)}
          <div class="flex flex-col items-center gap-2 animate-bounce"><Pet stage="adult" color={p.color} /><span>{p.nick}</span></div>
        {/each}
      </div>

    {:else if room.phase === 'podium'}
      <ol class="flex flex-col gap-3">
        {#each room.ranking ?? [] as group, i}
          <li class="flex items-center gap-3 rounded-lg bg-slate-800 p-3 text-lg">
            <span class="text-3xl">{PLACES[i] ?? i + 1}</span>
            <span>{group.map(nickOf).join(' e ')}{group.length > 1 ? ' (empate)' : ''}</span>
          </li>
        {/each}
      </ol>
      <p class="text-center text-slate-400">Revanche em instantes…</p>
    {/if}
  {/if}
</main>

<!-- Galo de briga em SVG: ovo → pintinho → galo. O amigo 2 pode refinar mantendo as mesmas props. -->
<script lang="ts">
  import type { Reaction } from '../../../shared/types';

  let { stage, color, reaction = 'idle', size = 112, flip = false }: {
    stage: 'egg' | 'baby' | 'adult';
    color: 0 | 1 | 2;
    reaction?: Reaction;
    size?: number;
    flip?: boolean; // vira o galo para a esquerda (arena)
  } = $props();

  const BODY = ['#a78bfa', '#5eead4', '#fdba74'];
  const DARK = ['#6d28d9', '#0f766e', '#c2410c'];
  const RED = '#ef4444';
  const BEAK = '#f59e0b';
  const INK = '#1e1b4b';

  const body = $derived(BODY[color]);
  const dark = $derived(DARK[color]);
  // posição do olho de cada fase (para lágrima e "zzz")
  const eye = $derived(stage === 'baby' ? { x: 65, y: 40 } : { x: 75, y: 35 });
</script>

{#snippet eyeShape(x: number, y: number, r: number)}
  {#if reaction === 'sleeping'}
    <path d="M{x - r} {y} q{r} {r} {r * 2} 0" stroke={INK} stroke-width="2" fill="none" stroke-linecap="round" />
  {:else}
    <circle cx={x} cy={y} r={r} fill="white" />
    <circle cx={x + r * 0.3} cy={y} r={r * 0.55} fill={INK} />
    {#if reaction === 'tired'}
      <rect x={x - r - 1} y={y - r - 1} width={r * 2 + 2} height={r + 1} fill={body} />
    {/if}
  {/if}
{/snippet}

<svg
  viewBox="0 0 100 100"
  width={size}
  height={size}
  class="pet {stage} r-{reaction}"
  style:transform={flip ? 'scaleX(-1)' : undefined}
  role="img"
  aria-label="{stage === 'egg' ? 'ovo' : stage === 'baby' ? 'pintinho' : 'galo'} ({reaction})"
>
  <ellipse cx="50" cy="95" rx="28" ry="4" fill="black" opacity=".25" />

  {#if stage === 'egg'}
    <g class="wobble">
      <ellipse cx="50" cy="60" rx="25" ry="32" fill="#fef3c7" />
      <circle cx="40" cy="48" r="4" fill={body} />
      <circle cx="60" cy="62" r="5" fill={body} />
      <circle cx="44" cy="74" r="3" fill={body} />
      <circle cx="58" cy="40" r="2.5" fill={body} />
      <ellipse cx="41" cy="44" rx="5" ry="8" fill="white" opacity=".5" />
    </g>

  {:else if stage === 'baby'}
    <g class="bob">
      <g stroke={BEAK} stroke-width="3" stroke-linecap="round">
        <path d="M44 80 v10 m-4 0 h8" /><path d="M56 80 v10 m-4 0 h8" />
      </g>
      <ellipse cx="50" cy="64" rx="23" ry="20" fill={body} />
      <circle cx="60" cy="43" r="14" fill={body} />
      <path d="M57 30 q1 -9 5 -2 q3 -7 5 1" stroke={dark} stroke-width="2.5" fill="none" stroke-linecap="round" />
      <path d="M36 62 q10 -8 20 2 q-10 10 -20 -2 z" fill={dark} opacity=".35" />
      <g class="head">
        <path d="M72 41 l9 3 l-9 4 z" fill={BEAK} />
        {@render eyeShape(eye.x, eye.y, 3)}
        <circle cx="61" cy="48" r="3" fill="#fb7185" opacity=".6" />
      </g>
    </g>

  {:else}
    <g class="bob">
      <!-- cauda -->
      <path d="M34 60 Q8 46 12 14 Q22 38 38 50 Z" fill={dark} />
      <path d="M33 62 Q4 58 2 30 Q16 50 36 56 Z" fill={dark} opacity=".75" />
      <path d="M36 56 Q20 30 28 8 Q30 34 42 50 Z" fill={body} />
      <!-- pernas com espora -->
      <g stroke={BEAK} stroke-width="3" stroke-linecap="round">
        <path d="M46 78 l-2 14 m-5 0 h9" /><path d="M58 78 l2 14 m-4 0 h9" />
        <path d="M45 86 l-4 -1" /><path d="M59 86 l-4 -1" />
      </g>
      <!-- corpo e peito estufado -->
      <ellipse cx="52" cy="62" rx="25" ry="19" fill={body} />
      <ellipse cx="66" cy="60" rx="10" ry="13" fill="white" opacity=".18" />
      <path d="M38 60 q14 -10 28 2 q-12 13 -28 -2 z" fill={dark} opacity=".45" />
      <!-- pescoço e cabeça -->
      <ellipse cx="66" cy="48" rx="10" ry="13" fill={body} />
      <g class="head">
        <circle cx="71" cy="37" r="13" fill={body} />
        <path d="M60 28 Q61 16 66 25 Q69 13 73 24 Q78 15 80 28 Z" fill={RED} />
        <path d="M83 33 l10 4 l-10 5 z" fill={BEAK} />
        <ellipse cx="82" cy="47" rx="3" ry="5.5" fill={RED} />
        {@render eyeShape(eye.x, eye.y, 3.4)}
        <!-- sobrancelha de briga -->
        {#if reaction !== 'sleeping' && reaction !== 'sad'}
          <path d="M70 28 l10 3.5" stroke={INK} stroke-width="2.4" stroke-linecap="round" />
        {/if}
      </g>
    </g>
  {/if}

  <!-- efeitos por reação -->
  {#if stage !== 'egg'}
    {#if reaction === 'eating'}
      <g fill="#facc15"><circle cx="88" cy="90" r="2.5" /><circle cx="94" cy="92" r="2.5" /><circle cx="83" cy="93" r="2" /></g>
    {:else if reaction === 'sleeping'}
      <g class="zzz" fill="white" font-weight="bold" font-family="sans-serif">
        <text x={eye.x + 6} y={eye.y - 14} font-size="9">z</text>
        <text x={eye.x + 13} y={eye.y - 22} font-size="12">Z</text>
      </g>
    {:else if reaction === 'playing'}
      <g fill="#fde047" font-size="12"><text x="6" y="22">✦</text><text x="86" y="18">✦</text><text x="90" y="70">✦</text></g>
    {:else if reaction === 'sad'}
      <path class="tear" d="M{eye.x} {eye.y + 4} q-3 6 0 8 q3 -2 0 -8 z" fill="#60a5fa" />
    {:else if reaction === 'hungry'}
      <g class="bubble"><circle cx="90" cy="12" r="9" fill="white" /><text x="90" y="16" font-size="11" text-anchor="middle">🌽</text></g>
    {/if}
  {/if}
</svg>

<style>
  .pet { overflow: visible; }
  .pet * { transform-box: fill-box; }
  .wobble { transform-origin: 50% 100%; animation: wobble 1.6s ease-in-out infinite; }
  .bob { animation: bob 1.4s ease-in-out infinite; }
  .head { transform-origin: 20% 90%; }
  .r-playing .bob { animation: hop 0.45s ease-in-out infinite; }
  .r-eating .head { animation: peck 0.35s ease-in-out infinite; }
  .r-sleeping .bob { animation: bob 3s ease-in-out infinite; }
  .r-hungry .bob, .r-sad .bob { animation: shake 0.8s ease-in-out infinite; }
  .r-tired .bob { animation: bob 2.4s ease-in-out infinite; }
  .zzz { animation: rise 1.6s ease-in-out infinite; }
  .tear { animation: drop 1.2s ease-in infinite; }
  .bubble { animation: bob 1s ease-in-out infinite; }

  @keyframes bob { 50% { transform: translateY(-3px); } }
  @keyframes hop { 50% { transform: translateY(-12px); } }
  @keyframes peck { 50% { transform: rotate(25deg); } }
  @keyframes shake { 25% { transform: translateX(-2px); } 75% { transform: translateX(2px); } }
  @keyframes wobble { 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
  @keyframes rise { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(-8px); } }
  @keyframes drop { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(10px); } }

  @media (prefers-reduced-motion: reduce) {
    .pet * { animation: none !important; }
  }
</style>

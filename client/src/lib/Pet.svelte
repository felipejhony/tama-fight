<!-- Placeholder: o amigo 2 troca por SVG + animações mantendo as mesmas props. -->
<script lang="ts">
  import type { Reaction } from '../../../shared/types';

  let { stage, color, reaction = 'idle' }: {
    stage: 'egg' | 'baby' | 'adult';
    color: 0 | 1 | 2;
    reaction?: Reaction;
  } = $props();

  const COLORS = ['#a78bfa', '#5eead4', '#fdba74'];
  const FACE: Record<Reaction, string> = {
    idle: '•ᴗ•', eating: '•o•', sleeping: '-_-', playing: '^ᴗ^', hungry: '•﹏•', tired: 'u_u', sad: 'ಥ_ಥ',
  };
  const SIZE = { egg: 'size-16 rounded-[50%_50%_45%_45%]', baby: 'size-20 rounded-2xl', adult: 'size-28 rounded-xl' };
</script>

<div
  class="{SIZE[stage]} flex items-center justify-center font-bold text-slate-900 transition-all"
  style="background: {COLORS[color]}"
  role="img"
  aria-label="pet {stage} {reaction}"
>
  {stage === 'egg' ? '' : FACE[reaction]}
</div>

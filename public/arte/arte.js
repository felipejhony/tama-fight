/* Arena Pet · arte (amigo 2). Script clássico (funciona até via file://). Expõe window.ArenaArte.
 *
 *   ArenaArte.mount(el, { color, stage, reaction })  -> { set({ stage?, reaction? }), svg }
 *   ArenaArte.arena(el, result, { durationMs })      -> { stop() }   (result = state.result)
 *   ArenaArte.podium(el, result)                     -> { stop() }
 *   ArenaArte.stageForPhase(phase)                   -> 'egg' | 'baby' | 'adult' | null
 *
 * Cores: purple | green | orange · Estágios: egg | baby | adult
 * Reações (PetReaction do protocolo): idle eating sleeping playing hungry tired sad happy
 */
(function () {
  const PAL = {
    purple: { c: '#8b6cf0', d: '#5b3fc4', l: '#e0d6ff' },
    green: { c: '#35c98f', d: '#1c8f63', l: '#cdf6e5' },
    orange: { c: '#ff9a3c', d: '#c9570f', l: '#ffe2c2' },
  };
  const NAMES = { purple: 'roxo', green: 'verde', orange: 'laranja' };
  const REACTIONS = ['idle', 'eating', 'sleeping', 'playing', 'hungry', 'tired', 'sad', 'happy'];

  // ---------- SVG do pet ----------

  // Enfeite de cabeça: cada cor tem silhueta própria (orelhas, broto, chama).
  function crown(color, cx, top, rx, big) {
    const k = big ? 1 : 0.8;
    if (color === 'purple') {
      const ear = (s) => {
        const x = cx + s * rx * 0.62;
        return `<path d="M${x - s * 20 * k} ${top + 14} L${x + s * 6 * k} ${top - 26 * k} L${x + s * 24 * k} ${top + 22} Z" fill="var(--c)" stroke="var(--d)" stroke-width="3" stroke-linejoin="round"/>
                <path d="M${x - s * 4 * k} ${top + 8} L${x + s * 6 * k} ${top - 12 * k} L${x + s * 15 * k} ${top + 14} Z" fill="var(--l)"/>`;
      };
      return `<g class="crown">${ear(-1)}${ear(1)}</g>`;
    }
    if (color === 'green') {
      return `<g class="crown"><path d="M${cx} ${top + 6} Q${cx + 2} ${top - 14 * k} ${cx - 2} ${top - 22 * k}" stroke="var(--d)" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M${cx - 2} ${top - 22 * k} Q${cx - 30 * k} ${top - 40 * k} ${cx - 36 * k} ${top - 14 * k} Q${cx - 12 * k} ${top - 10 * k} ${cx - 2} ${top - 22 * k}Z" fill="var(--c)" stroke="var(--d)" stroke-width="3" stroke-linejoin="round"/>
        <path d="M${cx - 2} ${top - 22 * k} Q${cx + 28 * k} ${top - 44 * k} ${cx + 36 * k} ${top - 18 * k} Q${cx + 12 * k} ${top - 10 * k} ${cx - 2} ${top - 22 * k}Z" fill="var(--c)" stroke="var(--d)" stroke-width="3" stroke-linejoin="round"/></g>`;
    }
    return `<g class="crown flame"><path d="M${cx - 22 * k} ${top + 12} Q${cx - 30 * k} ${top - 14 * k} ${cx - 12 * k} ${top - 24 * k} Q${cx - 10 * k} ${top - 6 * k} ${cx - 2} ${top - 4} Q${cx - 4} ${top - 32 * k} ${cx + 8 * k} ${top - 40 * k} Q${cx + 14 * k} ${top - 16 * k} ${cx + 22 * k} ${top - 12 * k} Q${cx + 32 * k} ${top - 2} ${cx + 22 * k} ${top + 12}Z" fill="#ffd166" stroke="var(--d)" stroke-width="3" stroke-linejoin="round"/></g>`;
  }

  function body(color, stage) {
    const adult = stage === 'adult';
    const cx = 100, cy = adult ? 120 : 140, rx = adult ? 58 : 42, ry = adult ? 58 : 38;
    const ex = rx * 0.36, ey = cy - ry * 0.12, my = cy + ry * 0.3;
    const top = cy - ry;
    return `
    <g class="rig">
      ${adult ? `<ellipse class="tail" cx="${cx + rx - 4}" cy="${cy + 30}" rx="16" ry="9" fill="var(--d)"/>` : ''}
      ${crown(color, cx, top, rx, adult)}
      <ellipse class="foot" cx="${cx - rx * 0.5}" cy="176" rx="${adult ? 17 : 13}" ry="7" fill="var(--d)"/>
      <ellipse class="foot" cx="${cx + rx * 0.5}" cy="176" rx="${adult ? 17 : 13}" ry="7" fill="var(--d)"/>
      <ellipse class="torso" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--c)" stroke="var(--d)" stroke-width="3.5"/>
      <ellipse cx="${cx}" cy="${cy + ry * 0.55}" rx="${rx * 0.52}" ry="${ry * 0.36}" fill="var(--l)"/>
      <g class="belly-lines"><path d="M${cx - 14} ${cy + ry * 0.5} q4 -5 8 0 t8 0 t8 0" stroke="var(--d)" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
      ${adult ? ['-1', '1'].map((s) => `<ellipse class="arm arm${s}" cx="${cx + s * (rx + 2)}" cy="${cy + 8}" rx="11" ry="18" fill="var(--c)" stroke="var(--d)" stroke-width="3.5" style="--a:${s * -18}deg"/>`).join('') : ''}
      <ellipse cx="${cx - rx * 0.64}" cy="${my - 2}" rx="8" ry="5" fill="#ff7a9c" opacity=".45"/>
      <ellipse cx="${cx + rx * 0.64}" cy="${my - 2}" rx="8" ry="5" fill="#ff7a9c" opacity=".45"/>
      ${[-1, 1].map((s) => `<g class="eyeg">
        <ellipse class="eye" cx="${cx + s * ex}" cy="${ey}" rx="7.5" ry="9.5" fill="#1d1a33"/>
        <circle class="eye-hl" cx="${cx + s * ex + 2.5}" cy="${ey - 3.5}" r="2.6" fill="#fff"/>
        <ellipse class="lid" cx="${cx + s * ex}" cy="${ey}" rx="9" ry="11" fill="var(--c)"/>
        <path class="closed" d="M${cx + s * ex - 8} ${ey} q8 8 16 0" stroke="#1d1a33" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      </g>`).join('')}
      <path class="m m-idle" d="M${cx - 9} ${my} Q${cx} ${my + 9} ${cx + 9} ${my}" stroke="#1d1a33" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path class="m m-sad" d="M${cx - 9} ${my + 6} Q${cx} ${my - 4} ${cx + 9} ${my + 6}" stroke="#1d1a33" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path class="m m-flat" d="M${cx - 6} ${my + 2} h12" stroke="#1d1a33" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse class="m m-open" cx="${cx}" cy="${my + 3}" rx="8" ry="7" fill="#1d1a33"/>
      <path class="m m-happy" d="M${cx - 12} ${my - 2} Q${cx} ${my + 18} ${cx + 12} ${my - 2} Z" fill="#1d1a33"/>
      <path class="tear" d="M${cx - ex - 2} ${ey + 11} q-5 8 0 12 q5 -4 0 -12z" fill="#7ad7ff"/>
    </g>`;
  }

  function egg(color) {
    return `<g class="rig egg">
      <path d="M100 38 C140 38 160 108 160 138 C160 164 134 180 100 180 C66 180 40 164 40 138 C40 108 60 38 100 38Z" fill="var(--l)" stroke="var(--d)" stroke-width="3.5"/>
      <circle cx="78" cy="96" r="9" fill="var(--c)"/><circle cx="122" cy="124" r="12" fill="var(--c)"/>
      <circle cx="86" cy="150" r="7" fill="var(--c)"/><circle cx="116" cy="82" r="6" fill="var(--c)"/>
      <path class="crack" d="M70 112 L88 124 L80 138 L102 148 L96 164" stroke="var(--d)" stroke-width="3.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    </g>`;
  }

  // Elementos de cena que cada reação liga (comida, bola, zzz, brilhos).
  const PROPS = `
    <g class="prop food"><circle cx="40" cy="112" r="9" fill="#ff6b6b"/><path d="M40 103 q3 -8 9 -9" stroke="#3a8f4a" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <g class="prop food f2"><circle cx="40" cy="112" r="6" fill="#ffd166"/></g>
    <g class="prop ball"><circle cx="164" cy="150" r="14" fill="#fff" stroke="#1d1a33" stroke-width="3"/><path d="M152 146 q12 -8 24 0 M152 156 q12 8 24 0" stroke="#e8485f" stroke-width="3" fill="none"/></g>
    <g class="prop zzz" font-family="Fredoka,system-ui,sans-serif" font-weight="700" fill="#cfd6ff"><text class="z1" x="138" y="62" font-size="26">z</text><text class="z2" x="152" y="42" font-size="20">z</text><text class="z3" x="164" y="26" font-size="15">z</text></g>
    <g class="prop sparks" fill="#ffe27a"><path class="s1" d="M30 60 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"/><path class="s2" d="M168 70 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/><path class="s3" d="M150 30 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z"/></g>`;

  function svg(color, stage, reaction) {
    const p = PAL[color] || PAL.purple;
    const inner = stage === 'egg' ? egg(color) : body(color, stage);
    return `<svg class="ap-pet stage-${stage} rx-${reaction || 'idle'}" viewBox="0 0 200 200" role="img" aria-label="Pet ${NAMES[color] || ''}" style="--c:${p.c};--d:${p.d};--l:${p.l}">
      <ellipse class="shadow" cx="100" cy="182" rx="${stage === 'adult' ? 62 : 46}" ry="8"/>${inner}${stage === 'egg' ? '' : PROPS}</svg>`;
  }

  // ---------- Montagem com evolução ----------

  function mount(el, opts) {
    const color = opts.color || 'purple';
    let stage = opts.stage || 'egg';
    let reaction = opts.reaction || 'idle';
    el.classList.add('ap-slot');
    el.innerHTML = svg(color, stage, reaction);
    let timer = null;
    return {
      get svg() { return el.firstElementChild; },
      set(next) {
        if (next.stage && next.stage !== stage) {
          stage = next.stage;
          if (next.reaction) reaction = next.reaction;
          clearTimeout(timer);
          el.classList.add('evolving');
          // Troca o desenho no pico do clarão.
          timer = setTimeout(() => {
            el.innerHTML = svg(color, stage, reaction);
            timer = setTimeout(() => el.classList.remove('evolving'), 700);
          }, 550);
        } else if (next.reaction && next.reaction !== reaction) {
          reaction = next.reaction;
          const s = el.firstElementChild;
          if (s) REACTIONS.forEach((r) => s.classList.toggle('rx-' + r, r === reaction));
        }
      },
    };
  }

  const stageForPhase = (phase) => ({ egg: 'egg', baby: 'baby', adult: 'adult', arena: 'adult', podium: 'adult' }[phase] || null);

  // ---------- Arena ----------

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function arena(el, result, opts) {
    const total = (opts && opts.durationMs) || 30000;
    const rank = result.ranking;
    const hi = Math.max(...rank.map((r) => r.score)), lo = Math.min(...rank.map((r) => r.score));
    // Vida final: o melhor termina inteiro, o pior nocauteado, os demais proporcionais ao score.
    const endHp = rank.map((r) => (hi > lo ? Math.round(((r.score - lo) / (hi - lo)) * 100) : 100));
    const hp = rank.map(() => 100);
    const winners = new Set(result.winners);
    el.className = 'ap-arena';
    el.innerHTML = `<div class="ap-banner" aria-live="polite">Luta!</div><div class="ap-ring">${rank.map((r, i) => `
      <div class="ap-fighter" data-i="${i}">
        <div class="ap-name">${esc(r.nickname)}</div>
        <div class="ap-hp"><div class="ap-hp-fill" style="width:100%"></div></div>
        <div class="ap-slot"></div><div class="ap-dmg"></div>
      </div>`).join('')}</div>`;
    const fighters = [...el.querySelectorAll('.ap-fighter')];
    const pets = rank.map((r, i) => mount(fighters[i].querySelector('.ap-slot'), { color: r.color, stage: 'adult', reaction: 'idle' }));
    const banner = el.querySelector('.ap-banner');
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));

    // Alvos: quem precisa perder vida. Se ninguém perde (empate), todos só se estudam.
    const targets = rank.map((_, i) => i).filter((i) => endHp[i] < 100);
    const N = 10;
    const dmgLeft = endHp.map((e) => 100 - e);
    const perTarget = targets.map((t) => Math.ceil(dmgLeft[t] / Math.ceil(N / targets.length)));
    for (let k = 0; k < N; k++) {
      const t = targets.length ? targets[k % targets.length] : k % rank.length;
      const a = rank.map((_, i) => i).filter((i) => i !== t).sort((x, y) => endHp[y] - endHp[x])[k % Math.max(1, rank.length - 1)];
      const d = targets.length ? Math.min(hp[t] - endHp[t], perTarget[targets.indexOf(t)]) : 0;
      at(total * (0.1 + 0.7 * (k / N)), () => strike(a, t, d));
    }

    function strike(a, t, d) {
      if (a === undefined || !pets[a] || a === t) return;
      const A = fighters[a], T = fighters[t];
      const ra = A.getBoundingClientRect(), rt = T.getBoundingClientRect();
      const dx = (rt.left - ra.left) * 0.62, dy = (rt.top - ra.top) * 0.4;
      A.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-dx * 0.12}px,0) scale(1.05)`, offset: 0.25 },
        { transform: `translate(${dx}px,${dy}px) scale(1.12)`, offset: 0.5 }, { transform: 'translate(0,0)' }],
        { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', zIndex: 3 });
      at(325, () => {
        hp[t] -= d;
        T.querySelector('.ap-hp-fill').style.width = Math.max(0, hp[t]) + '%';
        T.classList.remove('hit'); void T.offsetWidth; T.classList.add('hit');
        pets[t].set({ reaction: 'sad' });
        const n = T.querySelector('.ap-dmg');
        n.textContent = d ? '-' + d : 'defendeu!'; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop');
        at(500, () => pets[t].set({ reaction: 'idle' }));
      });
    }

    at(total * 0.88, () => {
      rank.forEach((r, i) => {
        const win = winners.has(r.playerId);
        fighters[i].classList.add(win ? 'winner' : endHp[i] === 0 ? 'ko' : 'beaten');
        pets[i].set({ reaction: win ? 'happy' : 'sad' });
      });
      const names = rank.filter((r) => winners.has(r.playerId)).map((r) => esc(r.nickname));
      banner.textContent = names.length > 1 ? 'Empate: ' + names.join(' e ') : names[0] + ' venceu!';
      banner.classList.add('final');
    });
    return { stop: () => timers.forEach(clearTimeout) };
  }

  // ---------- Pódio ----------

  function podium(el, result) {
    const winners = new Set(result.winners);
    const sorted = [...result.ranking].sort((a, b) => a.place - b.place);
    // 2º · 1º · 3º quando há três; senão na ordem natural.
    const order = sorted.length === 3 ? [sorted[1], sorted[0], sorted[2]] : sorted;
    const h = { 1: 150, 2: 108, 3: 76 };
    el.className = 'ap-podium';
    el.innerHTML = `<div class="ap-confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) =>
      `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.35}s;--r:${(i * 53) % 360}deg;--h:${(i * 47) % 360}"></i>`).join('')}</div>
      <div class="ap-steps">${order.map((r) => `
      <div class="ap-step place-${r.place}${winners.has(r.playerId) ? ' win' : ''}" style="--h:${h[r.place] || 60}px">
        <div class="ap-slot"></div>
        <div class="ap-pedestal"><b>${r.place}º</b><span class="ap-pname">${esc(r.nickname)}</span><span class="ap-pscore">${r.score.toFixed(1)}</span></div>
      </div>`).join('')}</div>`;
    const steps = [...el.querySelectorAll('.ap-step')];
    order.forEach((r, i) => mount(steps[i].querySelector('.ap-slot'), { color: r.color, stage: 'adult', reaction: winners.has(r.playerId) ? 'happy' : r.place === sorted[sorted.length - 1].place ? 'sad' : 'idle' }));
    return { stop() {} };
  }

  window.ArenaArte = { mount, svg, arena, podium, stageForPhase, REACTIONS };
})();

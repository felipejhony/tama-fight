// Roteiro da briga, gerado a partir da classificação. É determinístico (mesma classificação = mesma briga),
// então os três celulares mostram a mesma luta sem o servidor mandar cada golpe.

export interface Hit {
  t: number; // momento do golpe, de 0 a 1 do tempo da arena
  from: string;
  to: string;
  dmg: number;
}
export interface Fight {
  hits: Hit[];
  koAt: Record<string, number>; // momento do nocaute; Infinity = termina de pé
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fightScript(ranking: string[][]): Fight {
  const ids = ranking.flat();
  const rand = rng([...ids.join()].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7));
  const koAt: Record<string, number> = {};
  const finalHp: Record<string, number> = {};

  // 1º grupo termina de pé; os outros caem, do último colocado para o 2º.
  ranking.forEach((group, i) => {
    const hp = i === 0 ? (ranking.length === 1 ? 30 : 35 + Math.round(rand() * 25)) : 0;
    for (const id of group) {
      koAt[id] = i === 0 ? Infinity : 0.8 - (i - 1) * 0.35;
      finalHp[id] = hp;
    }
  });

  const end = (id: string) => Math.min(koAt[id], 0.92);
  const hits: Hit[] = [];
  for (const to of ids) {
    const others = ids.filter(o => o !== to);
    if (!others.length) continue;
    const last = Math.min(end(to), Math.max(...others.map(end)));
    const n = 4 + Math.floor(rand() * 3);
    const times = Array.from({ length: n }, () => 0.05 + rand() * (last - 0.05)).sort((a, b) => a - b);
    if (koAt[to] !== Infinity) times[n - 1] = koAt[to]; // o golpe final é o do nocaute
    const total = 100 - finalHp[to];
    const weights = times.map(() => 0.5 + rand());
    const wsum = weights.reduce((a, b) => a + b, 0);
    let dealt = 0;
    times.forEach((t, k) => {
      const dmg = k === n - 1 ? total - dealt : Math.round((total * weights[k]) / wsum);
      dealt += dmg;
      const alive = others.filter(o => koAt[o] > t);
      const pool = alive.length ? alive : others.filter(o => koAt[o] === Math.max(...others.map(x => koAt[x])));
      hits.push({ t, from: pool[Math.floor(rand() * pool.length)], to, dmg });
    });
  }
  hits.sort((a, b) => a.t - b.t);
  return { hits, koAt };
}

export const hpAt = (f: Fight, id: string, progress: number) =>
  Math.max(0, 100 - f.hits.reduce((s, h) => s + (h.to === id && h.t <= progress ? h.dmg : 0), 0));

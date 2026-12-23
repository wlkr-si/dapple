export const GLASSES = ['water', 'crown', 'flint', 'diamond'] as const;
export const TINTS = ['clear', 'ruby', 'amber', 'emerald', 'cobalt', 'amethyst', 'stained'] as const;
export const LAMPS = ['window', 'bulb', 'beam'] as const;
export const MOTIONS = ['still', 'orbit', 'zigzag', 'trace'] as const;

export type Glass = (typeof GLASSES)[number];
export type Tint = (typeof TINTS)[number];
export type Lamp = (typeof LAMPS)[number];
export type Motion = (typeof MOTIONS)[number];

export interface Scene { word: string; glass: Glass; tint: Tint; lamp: Lamp; motion: Motion; x: number; y: number; drop: boolean; smash: boolean }

export const FIRST: Scene = { word: 'Dapple', glass: 'flint', tint: 'stained', lamp: 'bulb', motion: 'still', x: 0.02, y: -0.6, drop: false, smash: false };
export const DAY: Scene = { ...FIRST, lamp: 'window', x: -0.4, y: -0.8 };
export const LONGEST = 48;

const within = (value: string | null, fallback: number) => {
  const n = value === null ? NaN : Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(-1, n)) : fallback;
};

export const fitting = (word: string) => [...word].slice(0, LONGEST).join('').replace(/\p{Surrogate}/gu, '');

export function read(url: URL): Scene {
  const q = url.searchParams;
  let word = q.get('word') ?? '';
  try {
    word ||= decodeURIComponent(url.pathname.slice(1));
  } catch {
    word = '';
  }
  word = fitting(word);
  return {
    word: word === FIRST.word ? '' : word,
    glass: GLASSES.find((g) => g === q.get('glass')) ?? FIRST.glass,
    tint: TINTS.find((t) => t === q.get('tint')) ?? FIRST.tint,
    lamp: LAMPS.find((l) => l === q.get('light')) ?? FIRST.lamp,
    motion: MOTIONS.find((m) => m === q.get('motion')) ?? FIRST.motion,
    x: within(q.get('x'), FIRST.x),
    y: within(q.get('y'), FIRST.y),
    drop: q.get('drop') === '1',
    smash: q.get('drop') === '1' && q.get('smash') === '1',
  };
}

const TAKEN = ['api', 'healthz', 'mcp', 'assets', 'brand'];
const plain = (word: string) => !/[./\\]/.test(word) && !TAKEN.includes(word);

export function query(scene: Scene) {
  const q = new URLSearchParams();
  const word = scene.word.trim();
  if (!plain(word)) q.set('word', word);
  if (scene.glass !== FIRST.glass) q.set('glass', scene.glass);
  if (scene.tint !== FIRST.tint) q.set('tint', scene.tint);
  if (scene.lamp !== FIRST.lamp) q.set('light', scene.lamp);
  if (scene.motion !== FIRST.motion) q.set('motion', scene.motion);
  if (Math.abs(scene.x - FIRST.x) > 0.004) q.set('x', scene.x.toFixed(2));
  if (Math.abs(scene.y - FIRST.y) > 0.004) q.set('y', scene.y.toFixed(2));
  if (scene.drop) q.set('drop', '1');
  if (scene.drop && scene.smash) q.set('smash', '1');
  return q;
}

export function path(scene: Scene) {
  const q = query(scene).toString();
  const word = scene.word.trim();
  return `/${word === FIRST.word || !word || !plain(word) ? '' : encodeURIComponent(word)}${q ? `?${q}` : ''}`;
}

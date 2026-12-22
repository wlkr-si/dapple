export const GLASSES = ['water', 'crown', 'flint', 'diamond'] as const;
export const LAMPS = ['window', 'bulb', 'beam'] as const;

export type Glass = (typeof GLASSES)[number];
export type Lamp = (typeof LAMPS)[number];

export interface Scene { word: string; glass: Glass; lamp: Lamp; x: number; y: number }

export const FIRST: Scene = { word: 'Dapple', glass: 'flint', lamp: 'beam', x: -0.55, y: -0.35 };
export const LONGEST = 48;

const within = (value: string | null, fallback: number) => {
  const n = value === null ? NaN : Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(-1, n)) : fallback;
};

export function read(url: URL): Scene {
  let word = '';
  try {
    word = decodeURIComponent(url.pathname.slice(1)).slice(0, LONGEST);
  } catch {
    word = '';
  }
  const q = url.searchParams;
  return {
    word: word || FIRST.word,
    glass: GLASSES.find((g) => g === q.get('glass')) ?? FIRST.glass,
    lamp: LAMPS.find((l) => l === q.get('light')) ?? FIRST.lamp,
    x: within(q.get('x'), FIRST.x),
    y: within(q.get('y'), FIRST.y),
  };
}

export function query(scene: Scene) {
  const q = new URLSearchParams();
  if (scene.glass !== FIRST.glass) q.set('glass', scene.glass);
  if (scene.lamp !== FIRST.lamp) q.set('light', scene.lamp);
  if (Math.abs(scene.x - FIRST.x) > 0.004) q.set('x', scene.x.toFixed(2));
  if (Math.abs(scene.y - FIRST.y) > 0.004) q.set('y', scene.y.toFixed(2));
  return q;
}

export function path(scene: Scene) {
  const q = query(scene).toString();
  const word = scene.word.trim();
  return `/${word === FIRST.word || !word ? '' : encodeURIComponent(word)}${q ? `?${q}` : ''}`;
}

export function picture(scene: Scene, night: boolean, w: number, h: number) {
  const q = query(scene);
  q.set('w', String(w));
  q.set('h', String(h));
  q.set('hour', night ? 'night' : 'day');
  return `/${encodeURIComponent(scene.word.trim() || FIRST.word)}.png?${q}`;
}

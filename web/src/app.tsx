import * as React from 'react';
import * as stylex from '@stylexjs/stylex';
import { ArrowDownToLine, ArrowUpFromLine, Check, Clapperboard, Copy, Download, Hammer, RotateCcw, Share, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/wlkr/button';
import { IconButton } from '@/components/wlkr/icon-button';
import { Input } from '@/components/wlkr/input';
import { Popover } from '@/components/wlkr/popover';
import { Segmented } from '@/components/wlkr/segmented';
import { Select } from '@/components/wlkr/select';
import { SiteFooter } from '@/components/wlkr/site-footer';
import { ThemeToggle } from '@/components/wlkr/theme-toggle';
import { color, control, media, radius, space, text, weight } from './components/wlkr/tokens.stylex';
import { useDisplayTheme } from '@/hooks/use-display-theme';
import { Engine, type Stats } from './engine/engine';
import { films } from './engine/tape';
import { DAY, FIRST, GLASSES, LAMPS, MOTIONS, TINTS, fitting, path, read, type Glass, type Lamp, type Motion, type Scene, type Tint } from './link';
import { Sounds } from './sounds';
import { useLamp } from './use-lamp';
import { useTilt } from './use-tilt';

const REPO = 'https://github.com/wlkr-si/dapple';
const THEME = 'dapple-theme';
const QUIET = 'dapple-quiet';
const wide = '@media (min-width: 1180px)';
const snug = '@media (min-width: 1180px) and (max-width: 1279px)';
const phone = '@media (max-width: 479px)';
const tiny = '@media (max-width: 345px)';

const styles = stylex.create({
  page: { position: { default: 'absolute', ':is([data-typing])': 'fixed' }, insetInline: 0, top: 0, height: 'var(--room, 100svh)', overflow: 'hidden', backgroundColor: color.surfacePage },
  wall: { position: 'absolute', inset: 0, touchAction: 'none', cursor: { default: 'crosshair', ':is([data-over])': 'grab', ':is([data-held])': 'grabbing' }, userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' },
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
    opacity: { default: 0, ':is([data-lit])': 1 },
    '--fade': { default: '130px', ':is([data-loose])': '12px' },
    transitionProperty: 'opacity, --fade',
    transitionDuration: '700ms, 500ms',
    transitionTimingFunction: 'cubic-bezier(.23, 1, .32, 1)',
    maskImage: 'linear-gradient(to bottom, transparent 0, #000 96px, #000 calc(100% - var(--deck, 120px) - var(--fade)), transparent calc(100% - var(--deck, 120px)))',
  },
  lamp: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 44,
    height: 44,
    marginLeft: -22,
    marginTop: -22,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: 'transparent',
    cursor: { default: 'grab', ':active': 'grabbing' },
    touchAction: 'none',
    outlineWidth: { default: 0, ':focus-visible': 2 },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: color.focusRing,
    '::before': {
      content: '""',
      position: 'absolute',
      inset: 15,
      borderRadius: 999,
      backgroundColor: color.contentPrimary,
      transitionProperty: { default: 'transform', [media.reducedMotion]: 'none' },
      transitionDuration: '140ms',
      transitionTimingFunction: 'cubic-bezier(.23, 1, .32, 1)',
      transform: { default: 'scale(1)', ':active': 'scale(1.35)' },
    },
  },
  top: { position: 'absolute', insetInline: 0, top: 0, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', paddingLeft: `max(${space[4]}, env(safe-area-inset-left))`, paddingRight: `max(${space[4]}, env(safe-area-inset-right))`, paddingTop: `max(${space[5]}, env(safe-area-inset-top))`, pointerEvents: 'none' },
  name: { margin: 0, fontSize: text.lg, fontWeight: weight.semibold, letterSpacing: '-.02em', lineHeight: 1.35 },
  line: { margin: 0, fontSize: text.md, lineHeight: 1.4, color: color.contentSecondary },
  link: { color: 'inherit', textDecoration: 'none', pointerEvents: 'auto', outlineOffset: 4 },
  tools: { display: 'flex', alignItems: 'center', gap: space[1], pointerEvents: 'auto', marginRight: -12, marginTop: -10 },
  deck: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    boxSizing: 'border-box',
    display: 'grid',
    justifyItems: 'center',
    gap: space[4],
    paddingLeft: `max(${space[4]}, env(safe-area-inset-left))`,
    paddingRight: `max(${space[4]}, env(safe-area-inset-right))`,
    paddingBottom: `max(${space[4]}, env(safe-area-inset-bottom))`,
    pointerEvents: 'none',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: { default: '1fr auto auto auto', [wide]: 'minmax(140px, 220px) auto auto auto auto auto auto auto' },
    alignItems: 'center',
    justifyContent: 'center',
    justifyItems: { default: 'center', [wide]: 'stretch' },
    columnGap: { default: space[2], [wide]: space[3] },
    rowGap: space[3],
    width: '100%',
    pointerEvents: 'auto',
  },
  field: { width: '100%', gridRow: '1', gridColumn: '1' },
  light: { gridColumn: { default: '1 / -1', [wide]: '2' }, gridRow: { default: '2', [wide]: '1' }, justifySelf: { default: 'start', [wide]: 'stretch' } },
  motions: {
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space['0_5'],
    height: control.hMd,
    padding: space['0_5'],
    borderRadius: radius.md,
    backgroundColor: color.fillSubtle,
    gridColumn: { default: '1 / -1', [wide]: '3' },
    gridRow: { default: '2', [wide]: '1', [tiny]: '4' },
    justifySelf: { default: 'end', [wide]: 'stretch', [tiny]: 'start' },
  },
  tint: { gridColumn: { default: '1 / -1', [wide]: '4' }, gridRow: { default: '3', [wide]: '1' }, justifySelf: { default: 'start', [wide]: 'stretch' } },
  glass: { gridColumn: { default: '1 / -1', [wide]: '5' }, gridRow: { default: '3', [wide]: '1', [tiny]: '4' }, justifySelf: { default: 'end', [wide]: 'stretch' }, minWidth: 88 },
  dot: { display: 'block', width: 14, height: 14, marginInline: { default: -4, [wide]: 0 }, borderRadius: 999, boxShadow: 'inset 0 0 0 1px rgba(128,128,128,.35)' },
  clear: { backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,.9), rgba(150,150,150,.35))' },
  ruby: { backgroundColor: '#d63a36' },
  amber: { backgroundColor: '#f2a01f' },
  emerald: { backgroundColor: '#2fbf63' },
  cobalt: { backgroundColor: '#3a4fe0' },
  amethyst: { backgroundColor: '#b04fe0' },
  stained: { backgroundImage: 'conic-gradient(#d63a36, #f2a01f, #2fbf63, #3a4fe0, #b04fe0, #d63a36)' },
  said: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
  drop: { gridColumn: { default: '2', [wide]: '6' }, gridRow: '1', width: { default: 92, [phone]: 58 } },
  smash: { gridColumn: { default: '3', [wide]: '7' }, gridRow: '1' },
  share: { gridColumn: { default: '4', [wide]: '8' }, gridRow: '1' },
  sign: { display: { default: 'inline-flex', [phone]: 'none' } },
  tilt: { pointerEvents: 'auto', marginTop: space[1] },
  tally: { margin: 0, pointerEvents: 'auto', color: color.contentSecondary, fontSize: text.xs, lineHeight: 1.5, fontVariantNumeric: 'tabular-nums' },
  foot: { marginTop: '100svh' },
  smashed: { display: { default: 'inline', [snug]: 'none', [phone]: 'none' } },
  shared: { display: { default: 'inline', [phone]: 'none' } },
  menu: { display: 'grid', minWidth: 190 },
  lost: { margin: 0, padding: space[2], fontSize: text.sm, color: color.contentSecondary },
});

const named = (scene: Scene) => {
  const word = scene.word.trim() || FIRST.word;
  if (scene.drop && scene.smash) return `${word}, smashed`;
  return word === FIRST.word ? 'Dapple' : `${word} in glass`;
};
const titled = (s: string) => s[0].toUpperCase() + s.slice(1);
const millions = (rays: number) => `${(rays / 1e6).toFixed(rays < 1e7 ? 1 : 0)} million rays`;
const say = ({ rays, roamed }: Stats) => (roamed && roamed.rate > 5e5 ? `${millions(roamed.rate)}/s` : rays < 5e5 ? 'Light' : millions(rays));

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function opening(): Scene {
  const bare = location.pathname === '/' && !location.search;
  if (bare && !document.documentElement.classList.contains('dark')) return { ...DAY, word: '' };
  const scene = read(new URL(location.href));
  return calm() ? { ...scene, motion: 'still' } : scene;
}

const PATHS: Record<Exclude<Motion, 'still'>, React.ReactNode> = {
  orbit: <><ellipse cx="10" cy="10" rx="9" ry="6" /><circle cx="15.4" cy="5.2" r="2.8" fill="currentColor" stroke="none" /></>,
  zigzag: <><path d="M1 15 5.7 5l4.8 10L15.6 5" /><circle cx="16.4" cy="4.4" r="2.8" fill="currentColor" stroke="none" /></>,
  trace: <><circle cx="8.2" cy="10" r="6.2" /><path d="M0 10h16" /><circle cx="17" cy="10" r="2.8" fill="currentColor" stroke="none" /></>,
};

export function App() {
  const [scene, setScene] = React.useState<Scene>(opening);
  const tally = React.useRef<HTMLSpanElement>(null);
  const where = React.useRef<HTMLSpanElement>(null);
  const gpuAllowed = React.useRef(true);
  const [broken, setBroken] = React.useState(false);
  const [life, setLife] = React.useState(0);
  const { dark } = useDisplayTheme(THEME);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const wall = React.useRef<HTMLDivElement>(null);
  const handle = React.useRef<HTMLButtonElement>(null);
  const engine = React.useRef<Engine | null>(null);
  const field = React.useRef<HTMLInputElement>(null);
  const page = React.useRef<HTMLElement>(null);
  const deck = React.useRef<HTMLDivElement>(null);
  const size = React.useRef({ width: 1, height: 1 });
  const [sounds] = React.useState(() => new Sounds());
  const [quiet, setQuiet] = React.useState(() => localStorage.getItem(QUIET) === '1');
  const tilt = useTilt(scene.drop, (leanX, leanY) => engine.current?.set({ leanX, leanY }));

  const sceneNow = React.useRef(scene);
  React.useEffect(() => { sceneNow.current = scene; });

  const paintHandle = React.useCallback((x: number, y: number) => {
    const { width, height } = size.current;
    if (handle.current) handle.current.style.transform = `translate3d(${(0.5 + x / 2) * width}px, ${(0.5 + y / 2) * height}px, 0)`;
  }, []);

  const lamp = useLamp(scene, (spot, moving) => {
    paintHandle(spot.x, spot.y);
    engine.current?.set({ x: spot.x, y: spot.y, sketch: moving });
    if (!moving) setScene((s) => (s.x === spot.x && s.y === spot.y ? s : { ...s, ...spot }));
  });

  const roaming = React.useRef(scene.motion !== 'still');
  const halt = () => {
    if (!roaming.current) return;
    roaming.current = false;
    engine.current?.set({ motion: 0 });
    setScene((s) => ({ ...s, motion: 'still' }));
  };
  const play = (motion: Motion) => {
    if (!quiet) sounds.wake();
    if (scene.motion !== motion) return setScene((s) => ({ ...s, motion }));
    halt();
    const p = lamp.now.current;
    if (calm()) lamp.place(p.x, p.y);
    else lamp.glide(p.x + p.vx * 0.1, p.y + p.vy * 0.1);
  };
  const reset = () => {
    halt();
    const first = dark ? FIRST : DAY;
    setScene((s) => ({ ...first, word: s.word, x: s.x, y: s.y }));
    if (calm()) lamp.place(first.x, first.y);
    else lamp.glide(first.x, first.y);
  };

  React.useEffect(() => {
    const e = new Engine(canvas.current!, gpuAllowed.current);
    let gone = false;
    e.onfallback = () => {
      if (gone) return;
      gpuAllowed.current = false;
      setLife((n) => n + 1);
    };
    const measure = () => {
      const box = wall.current!.getBoundingClientRect();
      size.current = box;
      const cores = globalThis.crossOriginIsolated ? navigator.hardwareConcurrency || 4 : 1;
      const pocket = Math.min(box.width, box.height) < 480;
      const most = e.usingGpu ? (!pocket ? 1.5e6 : 0.9e6) : cores >= 8 && !pocket ? 1.5e6 : cores >= 4 ? 0.9e6 : 0.42e6;
      const scale = Math.min(devicePixelRatio, Math.sqrt(most / (box.width * box.height)));
      const below = deck.current!.offsetHeight;
      document.documentElement.style.setProperty('--deck', `${below}px`);
      const free = box.height - below;
      const middle = (free * 0.5 + 18) / box.height;
      e.set({ w: Math.max(160, Math.round(box.width * scale)), h: Math.max(120, Math.round(box.height * scale)), cy: middle, wide: box.width < 720 ? 0.86 : 0.66, tall: Math.min(0.46, (free - 150) / box.height), floor: (free - 14) / box.height });
      paintHandle(lamp.now.current.x, lamp.now.current.y);
    };
    const watch = new ResizeObserver(measure);
    e.ready.then(() => {
      if (gone) return;
      const still = calm();
      let told = 0;
      if (where.current) where.current.textContent = e.usingGpu ? 'traced on your GPU' : 'traced in Blood on your CPU';
      e.onstats = (s) => {
        canvas.current?.setAttribute('data-lit', '');
        if (s.roamed && roaming.current) {
          lamp.follow(s.roamed);
          paintHandle(s.roamed.x, s.roamed.y);
        }
        if (s.broken !== undefined && s.broken !== sceneNow.current.smash && sceneNow.current.drop) setScene((was) => ({ ...was, smash: s.broken! }));
        const now = performance.now();
        if (!s.settled && now - told < 160) return;
        told = now;
        if (tally.current) tally.current.textContent = say(s);
        if (where.current) where.current.textContent = s.gpu ? 'traced on your GPU' : 'traced in Blood on your CPU';
      };
      e.onover = (over) => { wall.current?.toggleAttribute('data-over', over); };
      e.onsound = (key, rate, wave) => sounds.learn(key, rate, wave);
      e.onstruck = (struck) => sounds.play(struck);
      e.onstopped = () => setLife((n) => (n < 3 ? n + 1 : n));
      const s = sceneNow.current;
      const waits = s.drop && !still;
      if (still && s.drop && s.smash) e.smash();
      if (waits) setTimeout(() => {
        if (!sceneNow.current.drop) return;
        if (s.smash) engine.current?.smash();
        engine.current?.set({ loose: true });
      }, 1300);
      e.set({ tint: TINTS.indexOf(s.tint), still, sound: localStorage.getItem(QUIET) !== '1', loose: s.drop && !waits, leanX: 0, leanY: 1, word: s.word || FIRST.word, glass: GLASSES.indexOf(s.glass), lamp: LAMPS.indexOf(s.lamp), motion: MOTIONS.indexOf(s.motion), x: s.x, y: s.y, night: document.documentElement.classList.contains('dark'), sketch: false, patience: 7000 });
      watch.observe(wall.current!);
      engine.current = e;
      if (!still) {
        if (s.motion === 'still') {
          lamp.now.current.x = Math.max(-1, s.x - 0.6);
          lamp.now.current.y = Math.max(-1, s.y - 0.1);
          lamp.glide(s.x, s.y);
        }
        if (matchMedia('(pointer: fine)').matches) field.current?.focus({ preventScroll: true });
      }
    }, () => {
      if (gone) return;
      if (e.gpuTried && gpuAllowed.current) {
        gpuAllowed.current = false;
        setLife((n) => n + 1);
      } else {
        setBroken(true);
      }
    });
    return () => {
      gone = true;
      watch.disconnect();
      engine.current = null;
      e.close();
    };
  }, [life]);

  React.useEffect(() => { engine.current?.set({ word: scene.word.trim() || FIRST.word }); }, [scene.word]);
  React.useEffect(() => { engine.current?.set({ glass: GLASSES.indexOf(scene.glass) }); }, [scene.glass]);
  React.useEffect(() => { engine.current?.set({ tint: TINTS.indexOf(scene.tint) }); }, [scene.tint]);
  React.useEffect(() => { engine.current?.set({ lamp: LAMPS.indexOf(scene.lamp) }); }, [scene.lamp]);
  React.useEffect(() => { engine.current?.set({ loose: scene.drop }); }, [scene.drop]);
  React.useEffect(() => {
    roaming.current = scene.motion !== 'still';
    if (roaming.current) lamp.follow(lamp.now.current);
    engine.current?.set({ motion: MOTIONS.indexOf(scene.motion) });
  }, [scene.motion]);
  React.useEffect(() => {
    engine.current?.set({ sound: !quiet });
    localStorage.setItem(QUIET, quiet ? '1' : '0');
  }, [quiet]);
  React.useEffect(() => {
    if (dark === null) return;
    engine.current?.set({ night: dark });
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', dark ? '#010101' : '#ffffff');
  }, [dark]);

  React.useEffect(() => {
    const wait = setTimeout(() => {
      history.replaceState(null, '', path(scene));
      document.title = named(scene);
    }, 250);
    return () => clearTimeout(wait);
  }, [scene]);

  React.useEffect(() => {
    const room = () => {
      const view = visualViewport;
      const typing = !!view && view.scale === 1 && view.height < innerHeight - 120;
      page.current?.toggleAttribute('data-typing', typing);
      if (typing) document.documentElement.style.setProperty('--room', `${Math.round(view.height)}px`);
      else document.documentElement.style.removeProperty('--room');
    };
    room();
    visualViewport?.addEventListener('resize', room);
    const keys = (event: KeyboardEvent) => {
      const at = document.activeElement;
      if (event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1 || event.key === ' ') return;
      if (at && at !== document.body && at !== handle.current) return;
      field.current?.focus();
      field.current?.select();
    };
    window.addEventListener('keydown', keys);
    return () => {
      visualViewport?.removeEventListener('resize', room);
      window.removeEventListener('keydown', keys);
    };
  }, []);

  const drag = React.useRef<{ id: number; caught: boolean; trail: { x: number; y: number; t: number }[] } | null>(null);
  const tapped = React.useRef({ t: 0, x: 0, y: 0 });
  const held = React.useRef<{ id: number; taken: boolean; x: number; y: number } | null>(null);
  const spot = (event: React.PointerEvent) => ({
    x: ((event.clientX - wall.current!.getBoundingClientRect().left) / size.current.width) * 2 - 1,
    y: ((event.clientY - wall.current!.getBoundingClientRect().top) / size.current.height) * 2 - 1,
  });
  const aim = (id: number, p: { x: number; y: number }, near: boolean) => {
    halt();
    drag.current = { id, caught: near, trail: [] };
    if (near) lamp.place(p.x, p.y, true);
    else lamp.glide(p.x, p.y);
  };
  const down = async (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    const id = event.pointerId;
    event.currentTarget.setPointerCapture(id);
    field.current?.blur();
    if (!quiet) sounds.wake();
    const p = spot(event);
    const reach = Math.hypot((p.x - lamp.now.current.x) * size.current.width, (p.y - lamp.now.current.y) * size.current.height) / 2;
    if (reach < 24 && !drag.current) return aim(id, p, true);
    if (held.current || !engine.current) {
      if (!drag.current) aim(id, p, reach < 30);
      return;
    }
    const before = tapped.current;
    tapped.current = { t: event.timeStamp, x: event.clientX, y: event.clientY };
    if (event.timeStamp - before.t < 340 && Math.hypot(event.clientX - before.x, event.clientY - before.y) < 24) {
      tapped.current.t = 0;
      return engine.current.smash({ x: 0.5 + p.x / 2, y: 0.5 + p.y / 2 });
    }
    const mine = { id, taken: false, x: p.x, y: p.y };
    held.current = mine;
    const slack = (event.pointerType === 'mouse' ? 3 : 14) / size.current.width;
    const found = await engine.current.grab(0.5 + p.x / 2, 0.5 + p.y / 2, slack);
    if (found) {
      mine.taken = true;
      if (held.current === mine) {
        wall.current?.setAttribute('data-held', '');
        engine.current?.drag(0.5 + mine.x / 2, 0.5 + mine.y / 2);
      } else engine.current?.free();
      return;
    }
    const still = held.current === mine;
    if (still) held.current = null;
    if (drag.current) return;
    aim(id, mine, false);
    if (!still) drag.current = null;
  };
  const move = (event: React.PointerEvent) => {
    const p = spot(event);
    const h = held.current;
    if (h && h.id === event.pointerId) {
      h.x = p.x;
      h.y = p.y;
      if (h.taken) engine.current?.drag(0.5 + p.x / 2, 0.5 + p.y / 2);
      return;
    }
    const d = drag.current;
    if (!d && event.pointerType === 'mouse' && event.buttons === 0) engine.current?.hover(0.5 + p.x / 2, 0.5 + p.y / 2);
    if (!d || d.id !== event.pointerId) return;
    d.trail = [...d.trail.filter((t) => event.timeStamp - t.t < 90), { ...p, t: event.timeStamp }];
    if (!d.caught) {
      const gap = Math.hypot(p.x - lamp.now.current.x, p.y - lamp.now.current.y);
      if (gap < 0.03) d.caught = true;
      else return lamp.glide(p.x, p.y);
    }
    lamp.place(p.x, p.y, true);
  };
  const up = (event: React.PointerEvent) => {
    if (!quiet) sounds.wake();
    const h = held.current;
    if (h && h.id === event.pointerId) {
      held.current = null;
      wall.current?.removeAttribute('data-held');
      if (h.taken) engine.current?.free();
      return;
    }
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (!d.caught) return;
    const first = d.trail[0];
    const last = d.trail.at(-1);
    const p = lamp.now.current;
    const span = first && last ? last.t - first.t : 0;
    if (!first || !last || span < 16 || event.timeStamp - last.t > 60 || calm()) return lamp.place(p.x, p.y);
    const vx = ((last.x - first.x) / span) * 1000;
    const vy = ((last.y - first.y) / span) * 1000;
    p.vx = vx;
    p.vy = vy;
    lamp.glide(p.x + vx * 0.11, p.y + vy * 0.11);
  };
  const nudge = (event: React.KeyboardEvent) => {
    const by = event.shiftKey ? 0.16 : 0.04;
    const step = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[event.key];
    if (!step) return;
    event.preventDefault();
    halt();
    lamp.place(lamp.now.current.tx + step[0], lamp.now.current.ty + step[1]);
  };

  const word = scene.word.trim() || FIRST.word;
  return (
    <>
    <main ref={page} {...stylex.props(styles.page)}>
      <div ref={wall} {...stylex.props(styles.wall)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <canvas key={life} ref={canvas} data-loose={scene.drop ? '' : undefined} role="img" aria-label={`${scene.drop && scene.smash ? `${word}, smashed` : `${word} in glass`}, lit by a ${scene.lamp}`} {...stylex.props(styles.canvas)} />
        <button ref={handle} type="button" aria-label="Light. Drag it, or use the arrow keys." onKeyDown={nudge} {...stylex.props(styles.lamp)} />
      </div>
      <header {...stylex.props(styles.top)}>
        <div>
          <h1 {...stylex.props(styles.name)}><a href="/" {...stylex.props(styles.link)}>Dapple</a></h1>
          {tilt.wanted
            ? <div {...stylex.props(styles.tilt)}><Button variant="secondary" size="sm" onClick={tilt.ask}><Smartphone />Tilt to pour</Button></div>
            : <p {...stylex.props(styles.line)}>Type a word, light it, smash it.</p>}
        </div>
        <div {...stylex.props(styles.tools)}>
          <IconButton variant="plain" size="lg" aria-label="Reset" title="Reset" onClick={reset}><RotateCcw /></IconButton>
          <IconButton variant="plain" size="lg" aria-label={quiet ? 'Turn sound on' : 'Turn sound off'} onClick={() => { if (quiet) sounds.wake(); setQuiet(!quiet); }}>{quiet ? <VolumeX /> : <Volume2 />}</IconButton>
          <ThemeToggle storageKey={THEME} />
        </div>
      </header>
      <div ref={deck} {...stylex.props(styles.deck)}>
        {broken && <p role="alert">This browser can’t run WebAssembly SIMD, which the light needs.</p>}
        <div {...stylex.props(styles.row)}>
          <Input ref={field} size="lg" value={scene.word} aria-label="Word to write in glass" placeholder="Your name, or ❤️ 🌙 💎" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
            onChange={(event) => setScene((s) => ({ ...s, word: fitting(event.target.value) }))}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
            xstyle={styles.field} />
          <Segmented xstyle={styles.light} aria-label="Light" value={scene.lamp} onValueChange={(v) => setScene((s) => ({ ...s, lamp: v as Lamp }))} options={LAMPS.map((value) => ({ value, label: titled(value) }))} />
          <div role="group" aria-label="Move the light" {...stylex.props(styles.motions)}>
            {(['orbit', 'zigzag', 'trace'] as const).map((motion) => (
              <Button key={motion} variant="ghost" size="icon-sm" quiet={scene.motion !== motion} aria-label={titled(motion)} title={titled(motion)} aria-pressed={scene.motion === motion} onClick={() => play(motion)}>
                <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{PATHS[motion]}</svg>
              </Button>
            ))}
          </div>
          <Segmented xstyle={styles.tint} aria-label="Colour" value={scene.tint} onValueChange={(v) => setScene((s) => ({ ...s, tint: v as Tint }))} options={TINTS.map((value) => ({ value, label: <><span {...stylex.props(styles.dot, styles[value])} /><span {...stylex.props(styles.said)}>{titled(value)}</span></> }))} />
          <Select xstyle={styles.glass} aria-label="Glass" value={scene.glass} onChange={(event) => setScene((s) => ({ ...s, glass: event.target.value as Glass }))}>{GLASSES.map((value) => <option key={value} value={value}>{titled(value)}</option>)}</Select>
          <Button variant="secondary" size="lg" xstyle={styles.drop} onClick={() => { if (!quiet) sounds.wake(); setScene((s) => ({ ...s, drop: !s.drop, smash: false })); }}><span {...stylex.props(styles.sign)}>{scene.drop ? <ArrowUpFromLine /> : <ArrowDownToLine />}</span>{scene.drop ? 'Lift' : 'Drop'}</Button>
          <Button variant="secondary" size="lg" xstyle={styles.smash} aria-label="Smash" onClick={() => { if (!quiet) sounds.wake(); engine.current?.smash(); }}><Hammer /><span {...stylex.props(styles.smashed)}>Smash</span></Button>
          <ShareMenu scene={{ ...scene, word }} engine={engine} onlost={() => setLife((n) => n + 1)} />
        </div>
        <p {...stylex.props(styles.tally)}>
          <span ref={tally}>Light</span> <span ref={where}>traced in Blood on your CPU</span>
        </p>
      </div>
    </main>
    <SiteFooter github={REPO} xstyle={styles.foot} />
    </>
  );
}

type Making = { what: 'picture' | 'clip'; part: number };

function hand(file: File) {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function ShareMenu({ scene, engine, onlost }: { scene: Scene; engine: React.RefObject<Engine | null>; onlost: () => void }) {
  const [copied, setCopied] = React.useState(false);
  const [making, setMaking] = React.useState<Making | null>(null);
  const [moves, setMoves] = React.useState(false);
  const [made, setMade] = React.useState<{ file: File; look: string } | null>(null);
  const { dark } = useDisplayTheme(THEME);
  const [lost, setLost] = React.useState(false);
  const look = [scene.word, scene.glass, scene.tint, scene.lamp, scene.motion, scene.drop && scene.smash, dark].join(' ');
  const clip = made?.look === look ? made.file : null;
  const make = async (what: Making['what']) => {
    setMaking({ what, part: 0 });
    setLost(false);
    const active = engine.current;
    try {
      const progress = (part: number) => setMaking({ what, part });
      const blob = await (what === 'clip' ? active!.dance(progress) : active!.print(progress));
      const file = new File([blob], `${scene.word}.${what === 'clip' ? 'mp4' : 'png'}`, { type: blob.type });
      if (what === 'clip' && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) setMade({ file, look });
      else hand(file);
    } catch {
      setLost(true);
      if (engine.current === active) onlost();
    } finally {
      setMaking(null);
    }
  };
  const pass = async () => {
    try {
      await navigator.share({ files: [clip!] });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') hand(clip!);
    }
  };
  const link = () => new URL(path(scene), location.origin).href;
  const warm = async (open: boolean) => {
    if (!open) return;
    if (engine.current) void films(engine.current.stage).then(setMoves);
    try {
      const page = await (await fetch(path(scene))).text();
      const card = new DOMParser().parseFromString(page, 'text/html').querySelector('meta[property="og:image"]')?.getAttribute('content');
      if (card) await fetch(new URL(card).pathname + new URL(card).search);
    } catch {
      return;
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      prompt('Copy this link', link());
    }
  };
  return (
    <Popover aria-label="Share" side="top" onOpenChange={warm} align="end" trigger={<Button size="lg" xstyle={styles.share} aria-label="Share"><Share /><span {...stylex.props(styles.shared)}>Share</span></Button>}>
      <div {...stylex.props(styles.menu)}>
        <Button variant="ghost" align="start" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Copy link'}</Button>
        <Button variant="ghost" align="start" asChild>
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(scene.drop && scene.smash ? `${scene.word}, smashed` : `${scene.word} in glass`)}&url=${encodeURIComponent(link())}`} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z" /></svg>
            Post on X
          </a>
        </Button>
        {moves && (clip
          ? <Button variant="ghost" align="start" onClick={pass}><Share />Send clip</Button>
          : <Button variant="ghost" align="start" onClick={() => make('clip')} disabled={making !== null} aria-live="polite"><Clapperboard />{making?.what === 'clip' ? `Filming, ${Math.round(making.part * 100)}%` : 'Make a clip'}</Button>)}
        <Button variant="ghost" align="start" onClick={() => make('picture')} disabled={making !== null} aria-live="polite"><Download />{making?.what === 'picture' ? `Tracing it large, ${Math.round(making.part * 100)}%` : 'Download picture'}</Button>
        {lost && <p role="alert" {...stylex.props(styles.lost)}>That didn’t work. Try again.</p>}
      </div>
    </Popover>
  );
}

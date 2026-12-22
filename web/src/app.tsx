import * as React from 'react';
import * as stylex from '@stylexjs/stylex';
import { Check, Copy, Download, Share } from 'lucide-react';
import { Button } from '@/components/wlkr/button';
import { Input } from '@/components/wlkr/input';
import { Popover } from '@/components/wlkr/popover';
import { Segmented } from '@/components/wlkr/segmented';
import { ThemeToggle } from '@/components/wlkr/theme-toggle';
import { color, media, space, text, weight } from './components/wlkr/tokens.stylex';
import { useDisplayTheme } from '@/hooks/use-display-theme';
import { Engine, type Stats } from './engine/engine';
import { FIRST, GLASSES, LAMPS, LONGEST, path, read, type Glass, type Lamp, type Scene } from './link';
import { useLamp } from './use-lamp';

const REPO = 'https://github.com/wlkr-si/dapple';
const THEME = 'dapple-theme';
const wide = '@media (min-width: 720px)';

const styles = stylex.create({
  page: { position: 'fixed', insetInline: 0, top: 0, height: 'var(--room, 100dvh)', overflow: 'hidden', backgroundColor: color.surfacePage },
  wall: { position: 'absolute', inset: 0, touchAction: 'none', cursor: 'crosshair', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' },
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
    opacity: { default: 0, ':is([data-lit])': 1 },
    transitionProperty: 'opacity',
    transitionDuration: '700ms',
    transitionTimingFunction: 'cubic-bezier(.23, 1, .32, 1)',
    maskImage: 'linear-gradient(to bottom, transparent 0, #000 96px, #000 calc(100% - var(--deck, 120px) - 130px), transparent calc(100% - var(--deck, 120px) - 4px))',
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
    gridTemplateColumns: { default: '1fr auto', [wide]: 'minmax(200px, 280px) auto auto auto' },
    alignItems: 'center',
    justifyContent: 'center',
    justifyItems: { default: 'center', [wide]: 'stretch' },
    columnGap: space[4],
    rowGap: space[3],
    width: '100%',
    pointerEvents: 'auto',
  },
  field: { width: '100%', gridRow: '1', gridColumn: '1' },
  light: { gridColumn: { default: '1 / -1', [wide]: '2' }, gridRow: { default: '2', [wide]: '1' } },
  glass: { gridColumn: { default: '1 / -1', [wide]: '3' }, gridRow: { default: '3', [wide]: '1' } },
  share: { gridColumn: { default: '2', [wide]: '4' }, gridRow: '1' },
  foot: { display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', gap: space[4], minHeight: 20, color: color.contentSecondary, fontSize: text.xs, fontVariantNumeric: 'tabular-nums', pointerEvents: 'auto' },
  quiet: { color: { default: color.contentSecondary, [media.hover]: { default: color.contentSecondary, ':hover': color.contentPrimary } }, textDecoration: 'none' },
  roomy: { display: { default: 'none', [wide]: 'inline' } },
  badge: { display: 'block', height: 26, width: 'auto', marginRight: -9 },
  menu: { display: 'grid' },
});

const titled = (s: string) => s[0].toUpperCase() + s.slice(1);
const say = ({ rays }: Stats) => (rays < 5e5 ? 'Light' : `${(rays / 1e6).toFixed(rays < 1e7 ? 1 : 0)} million rays`);

export function App() {
  const [scene, setScene] = React.useState<Scene>(() => read(new URL(location.href)));
  const tally = React.useRef<HTMLSpanElement>(null);
  const [broken, setBroken] = React.useState(false);
  const { dark } = useDisplayTheme(THEME);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const wall = React.useRef<HTMLDivElement>(null);
  const handle = React.useRef<HTMLButtonElement>(null);
  const engine = React.useRef<Engine | null>(null);
  const field = React.useRef<HTMLInputElement>(null);
  const deck = React.useRef<HTMLDivElement>(null);
  const size = React.useRef({ width: 1, height: 1 });

  const paintHandle = React.useCallback((x: number, y: number) => {
    const { width, height } = size.current;
    if (handle.current) handle.current.style.transform = `translate3d(${(0.5 + x / 2) * width}px, ${(0.5 + y / 2) * height}px, 0)`;
  }, []);

  const lamp = useLamp(scene, (spot, moving) => {
    paintHandle(spot.x, spot.y);
    engine.current?.set({ x: spot.x, y: spot.y, sketch: moving });
    if (!moving) setScene((s) => (s.x === spot.x && s.y === spot.y ? s : { ...s, ...spot }));
  });

  React.useEffect(() => {
    const e = new Engine(canvas.current!);
    let gone = false;
    const measure = () => {
      const box = wall.current!.getBoundingClientRect();
      size.current = box;
      const cores = globalThis.crossOriginIsolated ? navigator.hardwareConcurrency || 4 : 1;
      const most = cores >= 8 ? 1.5e6 : cores >= 4 ? 0.9e6 : 0.42e6;
      const scale = Math.min(devicePixelRatio, Math.sqrt(most / (box.width * box.height)));
      const below = deck.current!.offsetHeight;
      document.documentElement.style.setProperty('--deck', `${below}px`);
      const free = box.height - below;
      const middle = (free * 0.5 + 18) / box.height;
      e.set({ w: Math.max(160, Math.round(box.width * scale)), h: Math.max(120, Math.round(box.height * scale)), cy: middle, wide: box.width < 720 ? 0.86 : 0.66, tall: Math.min(0.46, (free - 150) / box.height) });
      paintHandle(lamp.now.current.x, lamp.now.current.y);
    };
    const watch = new ResizeObserver(measure);
    e.ready.then(() => {
      if (gone) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let told = 0;
      e.onstats = (s) => {
        canvas.current?.setAttribute('data-lit', '');
        const now = performance.now();
        if (!s.settled && now - told < 160) return;
        told = now;
        if (tally.current) tally.current.textContent = say(s);
      };
      const s = read(new URL(location.href));
      e.set({ word: s.word || FIRST.word, glass: GLASSES.indexOf(s.glass), lamp: LAMPS.indexOf(s.lamp), x: s.x, y: s.y, night: document.documentElement.classList.contains('dark'), sketch: false, patience: 7000 });
      watch.observe(wall.current!);
      engine.current = e;
      if (!still) {
        lamp.now.current.x = Math.max(-1, s.x - 0.6);
        lamp.now.current.y = Math.max(-1, s.y - 0.1);
        lamp.glide(s.x, s.y);
        if (matchMedia('(pointer: fine)').matches) field.current?.focus({ preventScroll: true });
      }
    }, () => setBroken(true));
    return () => {
      gone = true;
      watch.disconnect();
      engine.current = null;
      e.close();
    };
  }, []);

  React.useEffect(() => { engine.current?.set({ word: scene.word.trim() || FIRST.word }); }, [scene.word]);
  React.useEffect(() => { engine.current?.set({ glass: GLASSES.indexOf(scene.glass) }); }, [scene.glass]);
  React.useEffect(() => { engine.current?.set({ lamp: LAMPS.indexOf(scene.lamp) }); }, [scene.lamp]);
  React.useEffect(() => {
    if (dark === null) return;
    engine.current?.set({ night: dark });
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', dark ? '#010101' : '#ffffff');
  }, [dark]);

  React.useEffect(() => {
    const wait = setTimeout(() => {
      history.replaceState(null, '', path(scene));
      document.title = scene.word.trim() && scene.word.trim() !== FIRST.word ? `${scene.word.trim()} in glass, by Dapple` : 'Dapple';
    }, 250);
    return () => clearTimeout(wait);
  }, [scene]);

  React.useEffect(() => {
    const room = () => document.documentElement.style.setProperty('--room', `${Math.round(visualViewport?.height ?? innerHeight)}px`);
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
  const spot = (event: React.PointerEvent) => ({
    x: ((event.clientX - wall.current!.getBoundingClientRect().left) / size.current.width) * 2 - 1,
    y: ((event.clientY - wall.current!.getBoundingClientRect().top) / size.current.height) * 2 - 1,
  });
  const down = (event: React.PointerEvent) => {
    if (event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    field.current?.blur();
    const p = spot(event);
    const near = Math.hypot((p.x - lamp.now.current.x) * size.current.width, (p.y - lamp.now.current.y) * size.current.height) < 60;
    drag.current = { id: event.pointerId, caught: near, trail: [] };
    if (near) lamp.place(p.x, p.y, true);
    else lamp.glide(p.x, p.y);
  };
  const move = (event: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const p = spot(event);
    d.trail = [...d.trail.filter((t) => event.timeStamp - t.t < 90), { ...p, t: event.timeStamp }];
    if (!d.caught) {
      const gap = Math.hypot(p.x - lamp.now.current.x, p.y - lamp.now.current.y);
      if (gap < 0.03) d.caught = true;
      else return lamp.glide(p.x, p.y);
    }
    lamp.place(p.x, p.y, true);
  };
  const up = (event: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (!d.caught) return;
    const first = d.trail[0];
    const last = d.trail.at(-1);
    const p = lamp.now.current;
    const span = first && last ? last.t - first.t : 0;
    if (!first || !last || span < 16 || event.timeStamp - last.t > 60 || matchMedia('(prefers-reduced-motion: reduce)').matches) return lamp.place(p.x, p.y);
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
    lamp.place(lamp.now.current.tx + step[0], lamp.now.current.ty + step[1]);
  };

  const word = scene.word.trim() || FIRST.word;
  return (
    <main {...stylex.props(styles.page)}>
      <div ref={wall} {...stylex.props(styles.wall)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <canvas ref={canvas} role="img" aria-label={`${word} in glass, lit by a ${scene.lamp}`} {...stylex.props(styles.canvas)} />
        <button ref={handle} type="button" aria-label="Light. Drag it, or use the arrow keys." onKeyDown={nudge} {...stylex.props(styles.lamp)} />
      </div>
      <header {...stylex.props(styles.top)}>
        <div>
          <h1 {...stylex.props(styles.name)}><a href="/" {...stylex.props(styles.link)}>Dapple</a></h1>
          <p {...stylex.props(styles.line)}>Type a word. Drag the light.</p>
        </div>
        <div {...stylex.props(styles.tools)}><ThemeToggle storageKey={THEME} /></div>
      </header>
      <div ref={deck} {...stylex.props(styles.deck)}>
        {broken && <p role="alert">This browser can’t run WebAssembly SIMD, which the light needs.</p>}
        <div {...stylex.props(styles.row)}>
          <Input ref={field} size="lg" value={scene.word} maxLength={LONGEST} aria-label="Word to write in glass" placeholder="Your name, or ❤️ 🌙 💎" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
            onChange={(event) => setScene((s) => ({ ...s, word: event.target.value }))}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
            xstyle={styles.field} />
          <Segmented xstyle={styles.light} aria-label="Light" value={scene.lamp} onValueChange={(v) => setScene((s) => ({ ...s, lamp: v as Lamp }))} options={LAMPS.map((value) => ({ value, label: titled(value) }))} />
          <Segmented xstyle={styles.glass} aria-label="Glass" value={scene.glass} onValueChange={(v) => setScene((s) => ({ ...s, glass: v as Glass }))} options={GLASSES.map((value) => ({ value, label: titled(value) }))} />
          <ShareMenu scene={{ ...scene, word }} print={(progress) => engine.current!.print(progress)} />
        </div>
        <footer {...stylex.props(styles.foot)}>
          <a href={REPO} {...stylex.props(styles.quiet)}>
            <span ref={tally}>Light</span> traced in Blood<span {...stylex.props(styles.roomy)}> on your CPU</span>
          </a>
          <a href="https://wlkr.si" {...stylex.props(styles.link)}>
            <img src={dark ? '/brand/part-of-wlkr-si-dark.svg' : '/brand/part-of-wlkr-si-light.svg'} alt="Part of WLKR.SI" {...stylex.props(styles.badge)} />
          </a>
        </footer>
      </div>
    </main>
  );
}

function ShareMenu({ scene, print }: { scene: Scene; print: (progress: (part: number) => void) => Promise<Blob> }) {
  const [copied, setCopied] = React.useState(false);
  const [part, setPart] = React.useState<number | null>(null);
  const save = async () => {
    setPart(0);
    try {
      const url = URL.createObjectURL(await print(setPart));
      const a = Object.assign(document.createElement('a'), { href: url, download: `${scene.word}.png` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } finally {
      setPart(null);
    }
  };
  const link = () => new URL(path(scene), location.origin).href;
  const warm = async (open: boolean) => {
    if (!open) return;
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
    <Popover aria-label="Share" side="top" onOpenChange={warm} align="end" trigger={<Button size="lg" xstyle={styles.share}><Share />Share</Button>}>
      <div {...stylex.props(styles.menu)}>
        <Button variant="ghost" align="start" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Copy link'}</Button>
        <Button variant="ghost" align="start" asChild>
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(`${scene.word} in glass`)}&url=${encodeURIComponent(link())}`} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z" /></svg>
            Post on X
          </a>
        </Button>
        <Button variant="ghost" align="start" onClick={save} disabled={part !== null} aria-live="polite"><Download />{part === null ? 'Download picture' : `Tracing it large, ${Math.round(part * 100)}%`}</Button>
      </div>
    </Popover>
  );
}

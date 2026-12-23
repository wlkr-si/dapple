import * as React from 'react';

export interface Spot { x: number; y: number }

const clamp = (n: number) => Math.min(1, Math.max(-1, n));
const STILL = 0.0004;

export function useLamp(first: Spot, onmove: (spot: Spot, moving: boolean) => void) {
  const now = React.useRef({ ...first, vx: 0, vy: 0, tx: first.x, ty: first.y });
  const frame = React.useRef(0);
  const last = React.useRef(0);
  const report = React.useRef(onmove);
  React.useEffect(() => { report.current = onmove; });

  const tick = React.useCallback((time: number) => {
    const s = now.current;
    const dt = Math.min(0.032, Math.max(0, time - last.current) / 1000 || 0.016);
    last.current = Math.max(time, last.current);
    const stiffness = 210;
    const damping = 27;
    s.vx += (stiffness * (s.tx - s.x) - damping * s.vx) * dt;
    s.vy += (stiffness * (s.ty - s.y) - damping * s.vy) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const resting = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) < STILL && Math.abs(s.vx) + Math.abs(s.vy) < 0.01;
    if (resting) Object.assign(s, { x: s.tx, y: s.ty, vx: 0, vy: 0 });
    report.current({ x: s.x, y: s.y }, !resting);
    frame.current = resting ? 0 : requestAnimationFrame(tick);
  }, []);

  const glide = React.useCallback((x: number, y: number) => {
    now.current.tx = clamp(x);
    now.current.ty = clamp(y);
    if (!frame.current) {
      last.current = performance.now();
      frame.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  const place = React.useCallback((x: number, y: number, moving = false) => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    Object.assign(now.current, { x: clamp(x), y: clamp(y), tx: clamp(x), ty: clamp(y), vx: 0, vy: 0 });
    report.current({ x: now.current.x, y: now.current.y }, moving);
  }, []);

  const follow = React.useCallback(({ x, y }: Spot) => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const s = now.current;
    const time = performance.now();
    const dt = Math.max(0.008, (time - last.current) / 1000);
    last.current = time;
    Object.assign(s, { x, y, tx: x, ty: y, vx: (x - s.x) / dt, vy: (y - s.y) / dt });
  }, []);

  React.useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return { now, glide, place, follow };
}

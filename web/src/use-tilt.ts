import * as React from 'react';

type Asking = { requestPermission?: () => Promise<'granted' | 'denied'> };

const motion = typeof DeviceMotionEvent === 'undefined' ? null : (DeviceMotionEvent as unknown as Asking);
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const asks = touch && Boolean(motion?.requestPermission);
const apple = typeof navigator !== 'undefined' && navigator.vendor.startsWith('Apple');

export function useTilt(active: boolean, onlean: (x: number, y: number) => void) {
  const [allowed, setAllowed] = React.useState(!asks);
  const [refused, setRefused] = React.useState(false);
  const report = React.useRef(onlean);
  React.useEffect(() => { report.current = onlean; });

  React.useEffect(() => {
    if (!active || !allowed || !motion || !touch) return;
    let x = 0;
    let y = 1;
    let way = 0;
    let told = { x: 0, y: 1 };
    const feel = ({ accelerationIncludingGravity: a }: DeviceMotionEvent) => {
      if (!a || a.x === null || a.y === null) return;
      const across = a.x / 9.81;
      const down = -a.y / 9.81;
      const angle = screen.orientation?.angle ?? 0;
      const [gx, gy] = angle === 90 ? [down, -across] : angle === 270 ? [-down, across] : angle === 180 ? [-across, -down] : [across, down];
      if (!way && Math.abs(gy) > 0.35) way = Math.sign(gy);
      const sign = way || (apple ? 1 : -1);
      x += (gx * sign - x) * 0.4;
      y += (gy * sign - y) * 0.4;
      const size = Math.max(1, Math.hypot(x, y) / 2.5);
      const next = { x: x / size, y: y / size };
      if (Math.hypot(next.x - told.x, next.y - told.y) < 0.03) return;
      told = next;
      report.current(next.x, next.y);
    };
    addEventListener('devicemotion', feel);
    return () => {
      removeEventListener('devicemotion', feel);
      report.current(0, 1);
    };
  }, [active, allowed]);

  const ask = async () => {
    try {
      const answer = await motion!.requestPermission!();
      setAllowed(answer === 'granted');
      setRefused(answer !== 'granted');
    } catch {
      setRefused(true);
    }
  };
  return { ask, wanted: active && asks && !allowed && !refused };
}

import font from './built/Geist-Bold.ttf?url';
import threaded from './built/dapple.wasm?url';
import alone from './built/dapple-solo.wasm?url';
import { Real, Slot } from './abi';
import type { Shape } from './tape';

export interface Picture {
  word: string;
  glass: number;
  lamp: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cy: number;
  wide: number;
  tall: number;
  night: boolean;
  sketch: boolean;
  patience: number;
  floor: number;
  loose: boolean;
  leanX: number;
  leanY: number;
  still: boolean;
  sound: boolean;
}

export interface Struck { key: string; level: number; x: number }

export interface Stats { rays: number; spent: number; hands: number; settled: boolean }

export type ToLead =
  | { kind: 'open'; module: WebAssembly.Module; font: ArrayBuffer; memory?: WebAssembly.Memory; control?: SharedArrayBuffer; hands: number }
  | { kind: 'picture'; change: Partial<Picture> }
  | { kind: 'ack' }
  | { kind: 'reach'; x: number; y: number; slack: number; take: boolean }
  | { kind: 'drag'; x: number; y: number }
  | { kind: 'free' }
  | { kind: 'print'; w: number; h: number; fps: number; dwell: number; moving: boolean };

export type FromLead =
  | { kind: 'open' }
  | { kind: 'reached'; take: boolean; found: boolean }
  | { kind: 'sound'; key: string; rate: number; wave: Float32Array<ArrayBuffer> }
  | { kind: 'struck'; struck: Struck[] }
  | { kind: 'printing'; part: number }
  | { kind: 'printed'; w: number; h: number; data: ArrayBuffer }
  | { kind: 'danced'; data: ArrayBuffer }
  | { kind: 'failed'; why: string }
  | ({ kind: 'frame'; w: number; h: number; at?: number; data?: ArrayBuffer } & Stats);

function room() {
  for (const maximum of [16384, 8192, 4096, 2048]) {
    try {
      return new WebAssembly.Memory({ initial: 256, maximum, shared: true });
    } catch {
      continue;
    }
  }
  return undefined;
}

export class Engine {
  onstats: (stats: Stats) => void = () => {};
  onover: (over: boolean) => void = () => {};
  onsound: (key: string, rate: number, wave: Float32Array<ArrayBuffer>) => void = () => {};
  onstruck: (struck: Struck[]) => void = () => {};
  private reaching?: (found: boolean) => void;
  readonly ready: Promise<void>;
  private lead: Worker;
  private others: Worker[] = [];
  private memory?: WebAssembly.Memory;
  private image?: ImageData;
  private closed = false;
  private printing?: { progress: (part: number) => void; done: (blob: Blob) => void; failed: (error: Error) => void };

  constructor(private canvas: HTMLCanvasElement) {
    this.lead = new Worker(new URL('./lead.ts', import.meta.url), { type: 'module' });
    this.ready = this.open();
  }

  set(change: Partial<Picture>) {
    this.lead.postMessage({ kind: 'picture', change } satisfies ToLead);
  }

  hover(x: number, y: number) {
    this.lead.postMessage({ kind: 'reach', x, y, slack: 0, take: false } satisfies ToLead);
  }

  grab(x: number, y: number, slack: number) {
    this.lead.postMessage({ kind: 'reach', x, y, slack, take: true } satisfies ToLead);
    return new Promise<boolean>((resolve) => { this.reaching = resolve; });
  }

  drag(x: number, y: number) {
    this.lead.postMessage({ kind: 'drag', x, y } satisfies ToLead);
  }

  free() {
    this.lead.postMessage({ kind: 'free' } satisfies ToLead);
  }

  close() {
    this.closed = true;
    this.lead.terminate();
    for (const worker of this.others) worker.terminate();
  }

  print(progress: (part: number) => void) {
    const { width, height } = this.canvas;
    const long = matchMedia('(pointer: coarse)').matches ? 2160 : 3840;
    const scale = long / Math.max(width, height);
    const upright = height > width;
    this.lead.postMessage({ kind: 'print', w: upright ? Math.round(width * scale) : 3840 * (long / 3840), h: upright ? long : 2160 * (long / 3840), fps: 0, dwell: 0, moving: false } satisfies ToLead);
    return new Promise<Blob>((done, failed) => { this.printing = { progress, done, failed }; });
  }

  get stage(): Shape {
    const { width, height } = this.canvas;
    const phone = matchMedia('(pointer: coarse)').matches;
    const upright = height > width;
    if (!this.memory) return { ...(upright ? { w: 720, h: 900 } : { w: 1280, h: 720 }), fps: 30, dwell: 26 };
    return { ...(upright ? { w: 1080, h: 1350 } : { w: 1920, h: 1080 }), fps: phone ? 30 : 60, dwell: 11 };
  }

  dance(progress: (part: number) => void) {
    this.lead.postMessage({ kind: 'print', ...this.stage, moving: true } satisfies ToLead);
    return new Promise<Blob>((done, failed) => { this.printing = { progress, done, failed }; });
  }

  private async finish({ w, h, data }: Extract<FromLead, { kind: 'printed' }>) {
    const sheet = new OffscreenCanvas(w, h);
    sheet.getContext('2d', { alpha: false })!.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
    this.printing?.done(await sheet.convertToBlob({ type: 'image/png' }));
    this.printing = undefined;
  }

  private async open() {
    this.memory = globalThis.crossOriginIsolated === true && typeof SharedArrayBuffer !== 'undefined' ? room() : undefined;
    const shared = this.memory !== undefined;
    const cores = navigator.hardwareConcurrency || 4;
    const phone = matchMedia('(pointer: coarse)').matches;
    const hands = shared ? Math.max(1, Math.min(phone ? 4 : 8, cores - 1)) : 1;
    const [module, letters] = await Promise.all([
      WebAssembly.compileStreaming(fetch(shared ? threaded : alone)),
      fetch(font).then((r) => r.arrayBuffer()),
    ]);
    if (this.closed) return;
    const opened = new Promise<void>((resolve) => {
      this.lead.onmessage = ({ data }: MessageEvent<FromLead>) => {
        if (data.kind === 'open') resolve();
        else if (data.kind === 'frame') this.show(data);
        else if (data.kind === 'printing') this.printing?.progress(data.part);
        else if (data.kind === 'reached') {
          if (data.take) this.reaching?.(data.found);
          else this.onover(data.found);
        } else if (data.kind === 'sound') this.onsound(data.key, data.rate, data.wave);
        else if (data.kind === 'struck') this.onstruck(data.struck);
        else if (data.kind === 'danced') {
          this.printing?.done(new Blob([data.data], { type: 'video/mp4' }));
          this.printing = undefined;
        } else if (data.kind === 'failed') {
          this.printing?.failed(new Error(data.why));
          this.printing = undefined;
        } else void this.finish(data);
      };
    });
    if (shared) {
      const control = new SharedArrayBuffer(Slot.Size * 4 + Real.Size * 8);
      for (let hand = 1; hand < hands; hand += 1) {
        const worker = new Worker(new URL('./hand.ts', import.meta.url), { type: 'module' });
        worker.postMessage({ module, memory: this.memory, control, hand });
        this.others.push(worker);
      }
      this.lead.postMessage({ kind: 'open', module, font: letters, memory: this.memory, control, hands } satisfies ToLead);
    } else {
      this.lead.postMessage({ kind: 'open', module, font: letters, hands } satisfies ToLead);
    }
    await opened;
  }

  private show(frame: Extract<FromLead, { kind: 'frame' }>) {
    requestAnimationFrame(() => {
      const { w, h } = frame;
      if (!this.image || this.image.width !== w || this.image.height !== h) {
        this.image = new ImageData(w, h);
        this.canvas.width = w;
        this.canvas.height = h;
      }
      const bytes = w * h * 4;
      this.image.data.set(frame.data ? new Uint8Array(frame.data) : new Uint8Array(this.memory!.buffer, frame.at!, bytes));
      this.canvas.getContext('2d', { alpha: false })!.putImageData(this.image, 0, 0);
      this.lead.postMessage({ kind: 'ack' } satisfies ToLead);
      this.onstats(frame);
    });
  }
}

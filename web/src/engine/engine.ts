import font from './built/Geist-Bold.ttf?url';
import threaded from './built/dapple.wasm?url';
import alone from './built/dapple-solo.wasm?url';
import { Real, Slot } from './abi';
import type { Shape } from './tape';

export interface Picture {
  word: string;
  glass: number;
  tint: number;
  lamp: number;
  motion: number;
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

export interface Stats { rays: number; spent: number; hands: number; gpu?: boolean; settled: boolean; broken?: boolean; roamed?: { x: number; y: number; rate: number } }

export type ToLead =
  | { kind: 'open'; module: WebAssembly.Module | ArrayBuffer; font: ArrayBuffer; memory?: WebAssembly.Memory; control?: SharedArrayBuffer; hands: number; canvas?: OffscreenCanvas }
  | { kind: 'picture'; change: Partial<Picture> }
  | { kind: 'ack' }
  | { kind: 'reach'; x: number; y: number; slack: number; take: boolean }
  | { kind: 'drag'; x: number; y: number }
  | { kind: 'free' }
  | { kind: 'smash'; at?: { x: number; y: number } }
  | { kind: 'print'; w: number; h: number; fps: number; dwell: number; moving: boolean };

export type FromLead =
  | { kind: 'open'; gpu?: boolean; maxBufferBytes?: number }
  | { kind: 'gpu-lost'; why: string }
  | { kind: 'reached'; take: boolean; found: boolean }
  | { kind: 'sound'; key: string; rate: number; wave: Float32Array<ArrayBuffer> }
  | { kind: 'struck'; struck: Struck[] }
  | { kind: 'printing'; part: number }
  | { kind: 'printed'; w: number; h: number; data: ArrayBuffer }
  | { kind: 'danced'; film: Blob }
  | { kind: 'failed'; why: string }
  | { kind: 'stopped'; why: string }
  | ({ kind: 'frame'; w: number; h: number; at?: number; data?: ArrayBuffer } & Stats);

const PAGE = 65536;
const LIVING = 100e6;
const PER_PIXEL = 62;

function room() {
  for (const maximum of [16384, 8192, 4096, 2048]) {
    try {
      return { memory: new WebAssembly.Memory({ initial: 256, maximum, shared: true }), spare: maximum * PAGE - LIVING };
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
  onstopped: () => void = () => {};
  onfallback: () => void = () => {};
  private reaching: ((found: boolean) => void)[] = [];
  readonly ready: Promise<void>;
  private lead: Worker;
  private others: Worker[] = [];
  private memory?: WebAssembly.Memory;
  private spare = 400e6;
  private image?: ImageData;
  private closed = false;
  private live = false;
  private gpu = false;
  private gpuMaxBytes = 0;
  private gpuAttempted = false;
  private width = 0;
  private height = 0;
  private printing?: { progress: (part: number) => void; done: (blob: Blob) => void; failed: (error: Error) => void };

  constructor(private canvas: HTMLCanvasElement, private allowGpu = true) {
    this.lead = new Worker(new URL('./lead.ts', import.meta.url), { type: 'module' });
    this.ready = this.open();
  }

  get usingGpu() {
    return this.gpu;
  }

  get gpuTried() {
    return this.gpuAttempted;
  }

  set(change: Partial<Picture>) {
    if (change.w) this.width = change.w;
    if (change.h) this.height = change.h;
    this.lead.postMessage({ kind: 'picture', change } satisfies ToLead);
  }

  hover(x: number, y: number) {
    this.lead.postMessage({ kind: 'reach', x, y, slack: 0, take: false } satisfies ToLead);
  }

  grab(x: number, y: number, slack: number) {
    this.lead.postMessage({ kind: 'reach', x, y, slack, take: true } satisfies ToLead);
    return new Promise<boolean>((resolve) => { this.reaching.push(resolve); });
  }

  drag(x: number, y: number) {
    this.lead.postMessage({ kind: 'drag', x, y } satisfies ToLead);
  }

  smash(at?: { x: number; y: number }) {
    this.lead.postMessage({ kind: 'smash', at } satisfies ToLead);
  }

  free() {
    this.lead.postMessage({ kind: 'free' } satisfies ToLead);
  }

  close() {
    this.closed = true;
    this.lead.terminate();
    for (const worker of this.others) worker.terminate();
  }

  private fit(w: number, h: number) {
    if (this.gpu) {
      const pad = 4;
      const bytes = (w + pad) * (h + pad) * 16;
      if (bytes <= this.gpuMaxBytes) return { w: Math.max(2, Math.floor(w / 2) * 2), h: Math.max(2, Math.floor(h / 2) * 2) };
      const by = Math.sqrt(this.gpuMaxBytes / bytes);
      let fw = Math.max(2, Math.floor(((w + pad) * by - pad) / 2) * 2);
      let fh = Math.max(2, Math.floor(((h + pad) * by - pad) / 2) * 2);
      while ((fw + pad) * (fh + pad) * 16 > this.gpuMaxBytes && fw > 2 && fh > 2) {
        fw -= 2;
        fh -= 2;
      }
      return { w: fw, h: fh };
    }
    const by = Math.min(1, Math.sqrt(this.spare / (w * h * PER_PIXEL)));
    return { w: Math.round((w * by) / 2) * 2, h: Math.round((h * by) / 2) * 2 };
  }

  private size() {
    return {
      width: this.width || this.canvas.clientWidth || this.canvas.width,
      height: this.height || this.canvas.clientHeight || this.canvas.height,
    };
  }

  print(progress: (part: number) => void) {
    const { width, height } = this.size();
    const long = matchMedia('(pointer: coarse)').matches ? 2160 : 3840;
    const upright = height > width;
    const size = upright ? this.fit((width * long) / height, long) : this.fit(long, (long * 9) / 16);
    this.lead.postMessage({ kind: 'print', ...size, fps: 0, dwell: 0, moving: false } satisfies ToLead);
    return new Promise<Blob>((done, failed) => { this.printing = { progress, done, failed }; });
  }

  get stage(): Shape {
    const { width, height } = this.size();
    const phone = matchMedia('(pointer: coarse)').matches;
    const upright = height > width;
    if (!this.gpu && !this.memory) return { ...(upright ? this.fit(720, 900) : this.fit(1280, 720)), fps: 30, dwell: 26 };
    return { ...(upright ? this.fit(1080, 1350) : this.fit(1920, 1080)), fps: phone ? 30 : 60, dwell: 11 };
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
    const wantGpu = this.allowGpu
      && new URLSearchParams(location.search).get('gpu') !== '0'
      && typeof navigator !== 'undefined'
      && 'gpu' in navigator
      && typeof this.canvas.transferControlToOffscreen === 'function';
    let useGpu = false;
    if (wantGpu) {
      try {
        useGpu = Boolean(await navigator.gpu!.requestAdapter());
      } catch {
        useGpu = false;
      }
    }
    if (this.closed) return;
    this.gpuAttempted = useGpu;
    const found = !useGpu && globalThis.crossOriginIsolated === true && typeof SharedArrayBuffer !== 'undefined' ? room() : undefined;
    this.memory = found?.memory;
    this.spare = found?.spare ?? this.spare;
    const shared = !useGpu && this.memory !== undefined;
    const cores = navigator.hardwareConcurrency || 4;
    const phone = matchMedia('(pointer: coarse)').matches;
    const hands = shared ? Math.max(1, Math.min(phone ? 4 : 8, cores - 1)) : 1;
    const safari = navigator.vendor.startsWith('Apple');
    const engine = fetch(shared ? threaded : alone);
    const [module, letters] = await Promise.all([
      safari ? engine.then((r) => r.arrayBuffer()) : WebAssembly.compileStreaming(engine),
      fetch(font).then((r) => r.arrayBuffer()),
    ]);
    if (this.closed) return;
    const opened = new Promise<void>((resolve, reject) => {
      this.lead.onerror = () => reject(new Error('The engine could not start'));
      this.lead.onmessage = ({ data }: MessageEvent<FromLead>) => {
        if (data.kind === 'open') {
          this.gpu = Boolean(data.gpu);
          this.gpuMaxBytes = data.maxBufferBytes ?? 0;
          resolve();
        } else if (data.kind === 'gpu-lost') {
          const { printing } = this;
          this.printing = undefined;
          if (!this.live) reject(new Error(data.why));
          else {
            if (printing) printing.failed(new Error(data.why));
            this.onfallback();
          }
        } else if (data.kind === 'frame') this.show(data);
        else if (data.kind === 'stopped') {
          const { printing } = this;
          this.printing = undefined;
          if (!this.live) reject(new Error(data.why));
          else if (printing) printing.failed(new Error(data.why));
          else this.onstopped();
        }
        else if (data.kind === 'printing') this.printing?.progress(data.part);
        else if (data.kind === 'reached') {
          if (data.take) this.reaching.shift()?.(data.found);
          else this.onover(data.found);
        } else if (data.kind === 'sound') this.onsound(data.key, data.rate, data.wave);
        else if (data.kind === 'struck') this.onstruck(data.struck);
        else if (data.kind === 'danced') {
          this.printing?.done(data.film);
          this.printing = undefined;
        } else if (data.kind === 'failed') {
          this.printing?.failed(new Error(data.why));
          this.printing = undefined;
        } else void this.finish(data);
      };
    });
    if (useGpu) {
      const offscreen = this.canvas.transferControlToOffscreen();
      this.lead.postMessage({ kind: 'open', module, font: letters, hands: 1, canvas: offscreen } satisfies ToLead, [offscreen]);
    } else if (shared) {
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
    this.live = true;
  }

  private show(frame: Extract<FromLead, { kind: 'frame' }>) {
    this.width = frame.w;
    this.height = frame.h;
    if (frame.gpu) {
      requestAnimationFrame(() => {
        if (this.closed) return;
        this.lead.postMessage({ kind: 'ack' } satisfies ToLead);
        this.onstats(frame);
      });
      return;
    }
    requestAnimationFrame(() => {
      if (this.closed) return;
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

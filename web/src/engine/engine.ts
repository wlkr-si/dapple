import { Real, Slot } from './abi';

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
}

export interface Stats { rays: number; spent: number; hands: number; settled: boolean }

export type ToLead =
  | { kind: 'open'; module: WebAssembly.Module; font: ArrayBuffer; memory?: WebAssembly.Memory; control?: SharedArrayBuffer; hands: number }
  | { kind: 'picture'; change: Partial<Picture> }
  | { kind: 'ack' }
  | { kind: 'print'; w: number; h: number };

export type FromLead =
  | { kind: 'open' }
  | { kind: 'printing'; part: number }
  | { kind: 'printed'; w: number; h: number; data: ArrayBuffer }
  | ({ kind: 'frame'; w: number; h: number; at?: number; data?: ArrayBuffer } & Stats);

export class Engine {
  onstats: (stats: Stats) => void = () => {};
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
    this.lead.postMessage({ kind: 'print', w: upright ? Math.round(width * scale) : 3840 * (long / 3840), h: upright ? long : 2160 * (long / 3840) } satisfies ToLead);
    return new Promise<Blob>((done, failed) => { this.printing = { progress, done, failed }; });
  }

  private async finish({ w, h, data }: Extract<FromLead, { kind: 'printed' }>) {
    const sheet = new OffscreenCanvas(w, h);
    sheet.getContext('2d', { alpha: false })!.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
    this.printing?.done(await sheet.convertToBlob({ type: 'image/png' }));
    this.printing = undefined;
  }

  private async open() {
    const shared = globalThis.crossOriginIsolated === true && typeof SharedArrayBuffer !== 'undefined';
    const cores = navigator.hardwareConcurrency || 4;
    const phone = matchMedia('(pointer: coarse)').matches;
    const hands = shared ? Math.max(1, Math.min(phone ? 4 : 8, cores - 1)) : 1;
    const [module, font] = await Promise.all([
      WebAssembly.compileStreaming(fetch(shared ? '/engine/dapple.wasm' : '/engine/dapple-solo.wasm')),
      fetch('/engine/Geist-Bold.ttf').then((r) => r.arrayBuffer()),
    ]);
    if (this.closed) return;
    const opened = new Promise<void>((resolve) => {
      this.lead.onmessage = ({ data }: MessageEvent<FromLead>) => {
        if (data.kind === 'open') resolve();
        else if (data.kind === 'frame') this.show(data);
        else if (data.kind === 'printing') this.printing?.progress(data.part);
        else void this.finish(data);
      };
    });
    if (shared) {
      this.memory = new WebAssembly.Memory({ initial: 256, maximum: 16384, shared: true });
      const control = new SharedArrayBuffer(Slot.Size * 4 + Real.Size * 8);
      for (let hand = 1; hand < hands; hand += 1) {
        const worker = new Worker(new URL('./hand.ts', import.meta.url), { type: 'module' });
        worker.postMessage({ module, memory: this.memory, control, hand });
        this.others.push(worker);
      }
      this.lead.postMessage({ kind: 'open', module, font, memory: this.memory, control, hands } satisfies ToLead);
    } else {
      this.lead.postMessage({ kind: 'open', module, font, hands } satisfies ToLead);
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

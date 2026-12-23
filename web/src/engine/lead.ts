import { Job, PAD, PLATE, Real, STACK, Slot, clock, work, type Exports } from './abi';
import type { FromLead, Picture, ToLead } from './engine';

let e: Exports;
let memory: WebAssembly.Memory;
let slots: Int32Array;
let reals: Float64Array;
let shared = false;
let hands = 1;

let font = 0;
let fontLength = 0;
let plate = 0;
let plateLength = 0;
let relief = 0;
let reliefLength = 0;
let film = 0;
let filmLength = 0;
let filmBytes = 0;
let pixels = [0, 0];
let pixelBytes = 0;
let back = 0;
let text = 0;
const TEXT = 1024;
const BEAM = 2;

let picture: Picture | null = null;
let pending: Partial<Picture> | null = null;
let waiting: (() => void) | null = null;
let running = false;
let shown = 0;
let sent = 0;

let strength = 1;
let weight = 0;
let fading = 0;
let keep = 0.72;
let since = 0;
let spent = 0;
let shots = 0;
let rays = 0;
let sketch = false;
let order: { w: number; h: number } | null = null;
let slow = 6;
let ripeness = 1;

const post = (message: FromLead, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);
const bytes = () => new Uint8Array(memory.buffer);
const need = (size: number, was = 0, wasSize = 0) => {
  if (was) e.blood_free(was, wasSize);
  const at = e.blood_alloc(size, 16) >>> 0;
  if (!at) throw new Error('Out of memory');
  return at;
};

function together(job: number) {
  slots[Slot.Job] = job;
  slots[Slot.Band] = 0;
  slots[Slot.Done] = 0;
  if (hands > 1) {
    Atomics.add(slots, Slot.Phase, 1);
    Atomics.notify(slots, Slot.Phase);
  }
  work(e, slots, reals, 0);
  for (;;) {
    const done = Atomics.load(slots, Slot.Done);
    if (done >= hands - 1) return;
    Atomics.wait(slots, Slot.Done, done, 50);
  }
}

function clear() {
  bytes().fill(0, film, film + filmBytes);
  strength = 1;
  weight = 0;
}

function resize(w: number, h: number) {
  const length = (w + PAD * 2) * (h + PAD * 2) * 4;
  const wanted = length * 4;
  if (wanted !== filmBytes) {
    film = need(wanted, film, filmBytes);
    filmBytes = wanted;
  }
  filmLength = length;
  const size = w * h * 4;
  if (size !== pixelBytes) {
    pixels = pixels.map((at) => need(size, at, pixelBytes));
    pixelBytes = size;
  }
  if (length !== reliefLength) {
    relief = need(length * 4, relief, reliefLength * 4);
    reliefLength = length;
  }
  slots[Slot.Film] = film;
  slots[Slot.FilmLength] = filmLength;
  slots[Slot.Relief] = relief;
  slots[Slot.ReliefLength] = reliefLength;
  slots[Slot.OutLength] = size;
  slots[Slot.Rows] = h;
  clear();
}

function apply(change: Partial<Picture>) {
  const was = picture;
  const now = { ...(picture as Picture), ...change };
  picture = now;
  const sized = !was || was.w !== now.w || was.h !== now.h;
  const reset = sized || was.word !== now.word || was.glass !== now.glass || was.cy !== now.cy || was.wide !== now.wide || was.tall !== now.tall;
  const moved = !was || was.x !== now.x || was.y !== now.y || was.lamp !== now.lamp;
  if (sized) resize(now.w, now.h);
  if (reset) {
    const word = new TextEncoder().encode(now.word).slice(0, TEXT);
    bytes().set(word, text);
    plateLength = e.dapple_set(font, fontLength, text, word.length, now.glass, now.lamp, now.x, now.y, now.w, now.h, 0.5, now.cy, now.wide, now.tall, plate, PLATE, relief, reliefLength);
    slots[Slot.Plate] = plate;
    slots[Slot.PlateLength] = plateLength;
  } else if (moved) {
    e.dapple_aim(plate, plateLength, now.lamp, now.x, now.y, 0.5, now.cy);
  }
  if (reset || moved) {
    fading = 16;
    keep = reset ? 0.5 : 0.74;
    if (was?.lamp !== now.lamp) strength *= 1000;
    ripeness = now.w * now.h * (now.lamp === BEAM ? 0.012 : 0.07);
    since = clock();
    spent = 0;
    shots = 0;
    rays = 0;
  }
  sketch = change.sketch ?? now.sketch;
  slots[Slot.Night] = now.night ? 1 : 0;
}

function expose(budget: number) {
  if (fading > 0) {
    fading -= 1;
    strength /= keep;
    if (strength > 1e15) {
      reals[Real.Rescale] = 1 / strength;
      together(Job.Scale);
      weight /= strength;
      strength = 1;
    }
  }
  reals[Real.Strength] = strength;
  reals[Real.Deadline] = clock() + budget;
  const began = clock();
  together(Job.Trace);
  spent += clock() - began;
  let fired = 0;
  for (let i = 0; i < hands; i += 1) {
    fired += slots[Slot.Shots + i];
    rays += slots[Slot.Rays + i];
  }
  weight += fired * strength;
  shots += fired;
}

const hop = new MessageChannel();
const wake = () => {
  const resolve = waiting;
  waiting = null;
  resolve?.();
};
hop.port1.onmessage = wake;

const breathe = () => new Promise<void>((resolve) => {
  waiting = resolve;
  hop.port2.postMessage(0);
});

async function print({ w, h }: { w: number; h: number }) {
  const p = picture!;
  const saved = slots.slice(Slot.Plate, Slot.Rows + 1);
  const length = (w + PAD * 2) * (h + PAD * 2) * 4;
  const carved = Math.ceil(length * 0.62);
  const size = w * h * 4;
  const sheet = need(length * 4);
  const bevel = need(carved * 4);
  const out = need(size);
  const glass = need(PLATE * 4);
  bytes().fill(0, sheet, sheet + length * 4);
  const word = new TextEncoder().encode(p.word).slice(0, TEXT);
  bytes().set(word, text);
  slots[Slot.Plate] = glass;
  slots[Slot.PlateLength] = e.dapple_set(font, fontLength, text, word.length, p.glass, p.lamp, p.x, p.y, w, h, 0.5, 0.5, 0.74, 0.5, glass, PLATE, bevel, carved);
  slots[Slot.Relief] = bevel;
  slots[Slot.ReliefLength] = carved;
  slots[Slot.Film] = sheet;
  slots[Slot.FilmLength] = length;
  slots[Slot.Out] = out;
  slots[Slot.OutLength] = size;
  slots[Slot.Rows] = h;
  const goal = w * h * (shared ? 0.36 : 0.12);
  let fired = 0;
  reals[Real.Strength] = 1;
  while (fired < goal) {
    reals[Real.Deadline] = clock() + 120;
    together(Job.Trace);
    for (let i = 0; i < hands; i += 1) fired += slots[Slot.Shots + i];
    post({ kind: 'printing', part: Math.min(1, fired / goal) });
    await breathe();
  }
  reals[Real.Weight] = fired;
  reals[Real.Ripe] = 1;
  together(Job.Develop);
  const data = new Uint8Array(memory.buffer).slice(out, out + size).buffer as ArrayBuffer;
  slots.set(saved, Slot.Plate);
  e.blood_free(sheet, length * 4);
  e.blood_free(bevel, carved * 4);
  e.blood_free(out, size);
  e.blood_free(glass, PLATE * 4);
  post({ kind: 'printed', w, h, data }, [data]);
}

async function run() {
  if (running) return;
  running = true;
  while (order || pending || (picture && !finished())) {
    if (order) {
      const now = order;
      order = null;
      await print(now);
      continue;
    }
    if (pending) {
      const change = pending;
      pending = null;
      apply(change);
    }
    expose(sketch || fading > 0 ? Math.min(12, Math.max(4, 14.4 - slow)) : 26);
    back = 1 - back;
    slots[Slot.Out] = pixels[back];
    reals[Real.Weight] = weight;
    reals[Real.Ripe] = Math.min(1, weight / strength / ripeness);
    const began = clock();
    together(Job.Develop);
    slow += (clock() - began - slow) * 0.2;
    const { w, h } = picture!;
    sent += 1;
    const stats = { rays, spent, hands, settled: finished() };
    if (shared) post({ kind: 'frame', at: pixels[back], w, h, ...stats });
    else {
      const copy = memory.buffer.slice(pixels[back], pixels[back] + w * h * 4) as ArrayBuffer;
      post({ kind: 'frame', data: copy, w, h, ...stats }, [copy]);
    }
    do await new Promise<void>((resolve) => { waiting = resolve; if (sent - shown < 2) hop.port2.postMessage(0); });
    while (sent - shown >= 2);
  }
  running = false;
}

function finished() {
  if (!picture || pending || fading > 0) return false;
  if (sketch) return clock() - since > 260;
  return shots > picture.w * picture.h * 1.6 || clock() - since > picture.patience;
}

self.onmessage = async ({ data }: MessageEvent<ToLead>) => {
  if (data.kind === 'open') {
    shared = Boolean(data.memory);
    hands = shared ? data.hands : 1;
    const control = data.control ?? new ArrayBuffer(Slot.Size * 4 + Real.Size * 8);
    slots = new Int32Array(control, 0, Slot.Size);
    reals = new Float64Array(control, Slot.Size * 4);
    const instance = await WebAssembly.instantiate(data.module, data.memory ? { env: { memory: data.memory } } : {});
    e = instance.exports as unknown as Exports;
    e.__wasm_call_ctors?.();
    memory = data.memory ?? e.memory!;
    font = need(data.font.byteLength);
    fontLength = data.font.byteLength;
    bytes().set(new Uint8Array(data.font), font);
    plate = need(PLATE * 4);
    text = need(TEXT);
    slots[Slot.Hands] = hands;
    for (let i = 1; i < hands; i += 1) slots[Slot.Stacks + i] = need(STACK);
    if (shared) {
      Atomics.store(slots, Slot.Ready, 1);
      Atomics.notify(slots, Slot.Ready);
    }
    post({ kind: 'open' });
  } else if (data.kind === 'picture') {
    pending = { ...pending, ...data.change };
    if (picture || (pending.w && pending.word)) void run();
  } else if (data.kind === 'print') {
    order = { w: data.w, h: data.h };
    void run();
  } else {
    shown += 1;
    wake();
  }
};

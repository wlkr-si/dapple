import { AT_EM, Job, PAD, PLATE, Real, STACK, Slot, TICK, clock, work, type Exports } from './abi';
import { RATE, Tape, type Shape } from './tape';
import type { FromLead, Picture, Struck, ToLead } from './engine';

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
let spare = 0;
let hits = 0;
let bell = 0;
let awake = false;
let stepped = 0;
let holding = false;
let pace = 0;
let late = 0;
let lit = { x: 0, y: 0 };
const rung = new Set<string>();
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
const HITS = 64;
const RING = Math.round(RATE * 1.5);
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
let order: (Shape & { moving: boolean }) | null = null;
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

function relight(quick: number) {
  fading = 16;
  keep = quick;
  since = clock();
  spent = 0;
  shots = 0;
  rays = 0;
}

function rouse() {
  if (!awake) stepped = clock();
  awake = true;
}

function ring() {
  const struck: Struck[] = [];
  const p = picture!;
  const list = new Float32Array(memory.buffer, hits, HITS * 4);
  return {
    add(count: number) {
      for (let i = 0; i < count; i += 1) {
        const [first, second, speed, x] = list.slice(i * 4, i * 4 + 4);
        const wall = second === 0;
        for (const note of wall ? [first] : [first, second]) {
          const hard = speed > 3.2;
          const key = `${p.glass}/${note.toFixed(1)}/${wall ? 'wall' : 'glass'}/${hard ? 'hard' : 'soft'}`;
          if (!rung.has(key)) {
            rung.add(key);
            bell ||= need(RING * 4);
            e.dapple_chime(bell, RING, RATE, p.glass, note, hard ? 6 : 2, wall ? 1 : 0);
            const wave = new Float32Array(memory.buffer).slice(bell / 4, bell / 4 + RING);
            post({ kind: 'sound', key, rate: RATE, wave }, [wave.buffer]);
          }
          struck.push({ key, level: Math.min(1.5, (speed / (hard ? 6 : 2)) ** 0.8), x });
        }
      }
      if (struck.length) post({ kind: 'struck', struck });
    },
  };
}

function due() {
  const now = clock();
  const ticks = Math.round(Math.min(48, now - stepped) / TICK);
  if (now - stepped > 48) stepped = now;
  else stepped += ticks * TICK;
  return ticks;
}

function tumble(ticks: number) {
  const told = e.dapple_tumble(plate, plateLength, ticks, hits, HITS * 4);
  if (picture!.sound && told > 1) ring().add(told >> 1);
  awake = (told & 1) === 1;
  pace = new Float32Array(memory.buffer, hits, HITS * 4)[HITS * 4 - 1] / 60;
  return Math.min(0.93, Math.max(0.5, 0.86 - 0.16 * Math.log2(Math.max(0.1, pace))));
}

function expose(budget: number) {
  const p = picture!;
  const ticks = awake ? due() : 0;
  const moved = lit.x !== p.x || lit.y !== p.y;
  if (!ticks && !moved) return shine(budget);
  const swept = Math.hypot((p.x - lit.x) * p.w, (p.y - lit.y) * p.h) / 2;
  const parts = Math.max(1, Math.min(4, Math.max(Math.min(ticks, Math.ceil(pace / 7)), Math.ceil(swept / 9))));
  const from = { ...lit };
  let done = 0;
  for (let i = 1; i <= parts; i += 1) {
    const to = Math.round((ticks * i) / parts);
    let dim = moved ? 0.74 : 0.93;
    if (to > done && awake) dim = Math.min(dim, tumble(to - done));
    done = to;
    lit = { x: from.x + ((p.x - from.x) * i) / parts, y: from.y + ((p.y - from.y) * i) / parts };
    e.dapple_aim(plate, plateLength, p.lamp, lit.x, lit.y, 0.5, p.cy);
    relight(dim ** (1 / parts));
    shine(budget / parts);
  }
  lit = { x: p.x, y: p.y };
  keep **= parts;
}

function apply(change: Partial<Picture>) {
  const was = picture;
  const now = { ...(picture as Picture), ...change };
  picture = now;
  const sized = !was || was.w !== now.w || was.h !== now.h;
  const lifted = Boolean(was?.loose && !now.loose);
  const reset = sized || lifted || was.word !== now.word || was.glass !== now.glass || was.cy !== now.cy || was.wide !== now.wide || was.tall !== now.tall || was.floor !== now.floor;
  const moved = !was || was.x !== now.x || was.y !== now.y || was.lamp !== now.lamp;
  if (sized) resize(now.w, now.h);
  if (reset) {
    const word = new TextEncoder().encode(now.word).slice(0, TEXT);
    bytes().set(word, text);
    const old = plate;
    const oldLength = plateLength;
    const em = was?.loose && !lifted && !sized ? new Float32Array(memory.buffer)[old / 4 + AT_EM] : 0;
    plate = spare;
    spare = old;
    plateLength = e.dapple_set(font, fontLength, text, word.length, now.glass, now.lamp, now.x, now.y, now.w, now.h, 0.5, now.cy, now.wide, now.tall, now.floor, em, plate, PLATE, relief, reliefLength);
    holding = false;
    awake = false;
    if (was && oldLength && (was.loose || (!sized && !now.still && was.word !== now.word))) {
      e.dapple_adopt(plate, plateLength, old, oldLength, 0);
      e.dapple_aim(plate, plateLength, now.lamp, now.x, now.y, 0.5, now.cy);
      rouse();
    }
    slots[Slot.Plate] = plate;
    slots[Slot.PlateLength] = plateLength;
  } else if (was && was.lamp !== now.lamp) {
    e.dapple_aim(plate, plateLength, now.lamp, now.x, now.y, 0.5, now.cy);
  }
  if (reset || was?.lamp !== now.lamp) lit = { x: now.x, y: now.y };
  if ((was?.loose ?? false) !== now.loose) {
    e.dapple_drop(plate, plateLength, now.loose ? 1 : 0);
    if (now.still) {
      for (let i = 0; i < 400 && (e.dapple_tumble(plate, plateLength, 8, hits, HITS * 4) & 1) === 1; i += 1);
      e.dapple_aim(plate, plateLength, now.lamp, now.x, now.y, 0.5, now.cy);
      strength *= 1000;
      relight(0.5);
    } else rouse();
  }
  if (now.loose && was && (was.leanX !== now.leanX || was.leanY !== now.leanY)) {
    e.dapple_lean(plate, plateLength, now.leanX, now.leanY);
    rouse();
  }
  if (reset || moved) {
    relight(reset ? 0.5 : 0.74);
    if (was?.lamp !== now.lamp) strength *= 1000;
    ripeness = now.w * now.h * (now.lamp === BEAM ? 0.012 : 0.07);
  }
  sketch = change.sketch ?? now.sketch;
  slots[Slot.Night] = now.night ? 1 : 0;
}

function shine(budget: number) {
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

async function print(asked: { w: number; h: number }) {
  const p = picture!;
  const w = asked.w;
  const h = p.loose ? Math.round((w * p.h) / p.w) : asked.h;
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
  slots[Slot.PlateLength] = e.dapple_set(font, fontLength, text, word.length, p.glass, p.lamp, p.x, p.y, w, h, 0.5, p.loose ? p.cy : 0.5, p.loose ? p.wide : 0.74, p.loose ? p.tall : 0.5, p.floor, p.loose ? (new Float32Array(memory.buffer)[plate / 4 + AT_EM] * w) / p.w : 0, glass, PLATE, bevel, carved);
  if (p.loose) {
    e.dapple_adopt(glass, slots[Slot.PlateLength], plate, plateLength, 1);
    e.dapple_aim(glass, slots[Slot.PlateLength], p.lamp, p.x, p.y, 0.5, p.cy);
  }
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

async function dance(shape: Shape) {
  const p = picture!;
  const { w, h, fps } = shape;
  const saved = slots.slice(Slot.Plate, Slot.Rows + 1);
  const length = (w + PAD * 2) * (h + PAD * 2) * 4;
  const size = w * h * 4;
  const seconds = e.dapple_cue(0, hits, 4);
  const frames = Math.round(seconds * fps);
  const beats = Math.round(seconds * RATE);
  const taken: [number, number][] = [];
  const take = (bytesNeeded: number) => {
    const at = need(bytesNeeded);
    taken.push([at, bytesNeeded]);
    return at;
  };
  const sheet = take(length * 4);
  const bevel = take(length * 4);
  const out = take(size);
  const glass = take(PLATE * 4);
  const left = take(beats * 4);
  const right = take(beats * 4);
  for (const [at, n] of [[sheet, length * 4], [left, beats * 4], [right, beats * 4]]) bytes().fill(0, at, at + n);
  const word = new TextEncoder().encode(p.word).slice(0, TEXT);
  bytes().set(word, text);
  const upright = h > w;
  const glassLength = e.dapple_set(font, fontLength, text, word.length, p.glass, p.lamp, 0, 0, w, h, 0.5, 0.44, upright ? 0.84 : 0.7, 0.42, 0.93, 0, glass, PLATE, bevel, length);
  Object.assign(slots, { [Slot.Plate]: glass, [Slot.PlateLength]: glassLength, [Slot.Relief]: bevel, [Slot.ReliefLength]: length, [Slot.Film]: sheet, [Slot.FilmLength]: length, [Slot.Out]: out, [Slot.OutLength]: size, [Slot.Rows]: h });
  const signCarved = Math.round(w * 0.3) * Math.round(w * 0.05) * 4;
  const sign = take(PLATE * 4);
  const signBevel = take(signCarved * 4);
  const signText = new TextEncoder().encode('dapple.wlkr.si');
  bytes().set(signText, text);
  const signWide = upright ? 0.24 : 0.105;
  const signLength = e.dapple_set(font, fontLength, text, signText.length, 0, 0, 0, 0, w, h, 0.5, 0.965, signWide, 0.1, 1, 0, sign, PLATE, signBevel, signCarved);
  const tape = new Tape(shape);
  let ink = 1;
  let laid = 0;
  let loose = false;
  const early = 14;
  e.dapple_cue(seconds - (early + 1) / fps, hits, 4);
  const [atX, atY] = new Float32Array(memory.buffer).slice(hits / 4, hits / 4 + 2);
  let at = { x: atX, y: atY };
  try {
    for (let frame = -early; frame < frames; frame += 1) {
      const t = frame / fps;
      e.dapple_cue(frame < 0 ? t + seconds : t, hits, 4);
      const [x, y, drop] = new Float32Array(memory.buffer).slice(hits / 4, hits / 4 + 3);
      if (frame >= 0 && drop === 1 !== loose) {
        loose = drop === 1;
        e.dapple_drop(glass, glassLength, loose ? 1 : 0);
      }
      const parts = 240 / fps;
      for (let part = 0; part < parts; part += 1) {
        const told = e.dapple_tumble(glass, glassLength, 1, hits, HITS * 4) >> 1;
        const struck = new Float32Array(memory.buffer).slice(hits / 4, hits / 4 + told * 4);
        for (let i = 0; i < told; i += 1) e.dapple_mix(left, beats, right, beats, RATE, p.glass, struck[i * 4], struck[i * 4 + 1], struck[i * 4 + 2], struck[i * 4 + 3], t + part / 240);
        const near = (part + 1) / parts;
        const spot = { x: at.x + (x - at.x) * near, y: at.y + (y - at.y) * near };
        e.dapple_aim(glass, glassLength, p.lamp, spot.x, spot.y, 0.5, 0.44);
        ink /= 0.875;
        if (ink > 1e12) {
          reals[Real.Rescale] = 1 / ink;
          together(Job.Scale);
          laid /= ink;
          ink = 1;
        }
        reals[Real.Strength] = ink;
        reals[Real.Deadline] = clock() + shape.dwell;
        together(Job.Trace);
        for (let i = 0; i < hands; i += 1) laid += slots[Slot.Shots + i] * ink;
      }
      at = { x, y };
      if (frame < 0) continue;
      reals[Real.Weight] = laid;
      reals[Real.Ripe] = 0.55;
      together(Job.Develop);
      e.dapple_stamp(sign, signLength, signBevel, signCarved, p.night ? 1 : 0, out, size);
      await tape.add(new Uint8Array(memory.buffer).slice(out, out + size) as Uint8Array<ArrayBuffer>);
      if (frame % 4 === 0) {
        post({ kind: 'printing', part: frame / frames });
        await breathe();
      }
    }
    e.dapple_soften(left, beats);
    e.dapple_soften(right, beats);
    const side = (at: number) => new Float32Array(memory.buffer).slice(at / 4, at / 4 + beats) as Float32Array<ArrayBuffer>;
    const data = await tape.close(e, () => memory.buffer, need, [side(left), side(right)]);
    post({ kind: 'danced', data }, [data]);
  } catch (error) {
    post({ kind: 'failed', why: String(error) });
  } finally {
    slots.set(saved, Slot.Plate);
    for (const [at, n] of taken) e.blood_free(at, n);
    stepped = clock();
  }
}

async function run() {
  if (running) return;
  running = true;
  while (order || pending || (picture && !finished())) {
    if (order) {
      const now = order;
      order = null;
      await (now.moving ? dance(now) : print(now));
      continue;
    }
    if (pending) {
      const change = pending;
      pending = null;
      apply(change);
    }
    const quick = sketch || awake || fading > 0;
    const budget = quick ? Math.min(12, Math.max(3.5, 14.6 - slow - late)) : 26;
    const opened = clock();
    expose(budget);
    if (quick) late += (Math.min(8, Math.max(0, clock() - opened - budget)) - late) * 0.12;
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
  if (!picture || pending || awake || fading > 0) return false;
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
    spare = need(PLATE * 4);
    hits = need(HITS * 16);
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
  } else if (data.kind === 'reach') {
    const p = picture;
    const found = p && plateLength ? e.dapple_pick(plate, plateLength, data.x * p.w, data.y * p.h, data.slack * p.w) : -1;
    if (p && data.take && found >= 0) {
      e.dapple_grab(plate, plateLength, found, data.x * p.w, data.y * p.h);
      holding = true;
      rouse();
      void run();
    }
    post({ kind: 'reached', take: data.take, found: found >= 0 });
  } else if (data.kind === 'drag') {
    if (!holding || !picture) return;
    e.dapple_drag(plate, plateLength, data.x * picture.w, data.y * picture.h);
    rouse();
    void run();
  } else if (data.kind === 'free') {
    if (!holding) return;
    holding = false;
    e.dapple_free(plate, plateLength);
    rouse();
    void run();
  } else if (data.kind === 'print') {
    order = { w: data.w, h: data.h, fps: data.fps, dwell: data.dwell, moving: data.moving };
    void run();
  } else {
    shown += 1;
    wake();
  }
};

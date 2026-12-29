import { AT_CRACK, AT_EM, AT_RELIEF, AT_SHARDS, Job, LEVELS, PAD, PLATE, ROUTE, Real, STACK, Slot, TICK, VIS_BINS, clock, compiled, restoreSerial, sheets, thinSerial, work, type Exports } from './abi';
import { GpuRenderer } from './gpu';
import { RATE, Tape, type Shape } from './tape';
import type { FromLead, Picture, Struck, ToLead } from './engine';

let e: Exports;
let memory: WebAssembly.Memory;
let slots: Int32Array;
let reals: Float64Array;
let shared = false;
let hands = 1;
let gpu: GpuRenderer | null = null;
let usedGpu = false;
let reliefDirty = true;
let gpuFirst = 1;
let gpuShots = 65536;
let gpuJumpDecay = 1;
let gpuSubstepped = false;
let vis = 0;
let visDirty = true;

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
let pinned = false;
let route = 0;
let moment = 0;
let strolled = 0;
let astray = { x: 0, y: 0 };
let poured = 0;
let metered = 0;
let rate = 0;
let looked = 0;
let easing = false;
const rung = new Set<string>();
let relief = 0;
let reliefLength = 0;
let film = 0;
let filmLength = 0;
let filmBytes = 0;
let smooth = 0;
let stack = 0;
let stackBytes = 0;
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
let inked = 0;
let fading = 0;
let keep = 0.72;
let since = 0;
let spent = 0;
let shots = 0;
let rays = 0;
let sketch = false;
let busy = false;
const later: (() => void)[] = [];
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

function develop(filled: number, ink: number, ripe: number) {
  reals[Real.Ink] = ink;
  for (let level = 1; level <= LEVELS; level += 1) {
    if (level >= 4) {
      thinSerial(e, slots, level);
    } else {
      slots[Slot.Level] = level;
      together(Job.Thin);
    }
  }
  for (let level = LEVELS - 1; level >= 0; level -= 1) {
    if (level >= 3) {
      restoreSerial(e, slots, reals, level);
    } else {
      slots[Slot.Level] = level;
      together(Job.Restore);
    }
  }
  reals[Real.Weight] = filled;
  reals[Real.Ripe] = ripe;
  together(Job.Develop);
}

function clear() {
  if (gpu) {
    gpu.clear();
    gpuJumpDecay = 1;
  } else {
    bytes().fill(0, film, film + filmBytes);
    visDirty = true;
  }
  strength = 1;
  weight = 0;
  inked = 0;
}

function resize(w: number, h: number) {
  const length = (w + PAD * 2) * (h + PAD * 2) * 4;
  if (length !== reliefLength) {
    relief = need(length * 4, relief, reliefLength * 4);
    reliefLength = length;
  }
  if (gpu) {
    slots[Slot.Relief] = relief;
    slots[Slot.ReliefLength] = reliefLength;
    slots[Slot.Rows] = h;
    gpu.resize(w, h, false);
    reliefDirty = true;
    clear();
    return;
  }
  const wanted = length * 4;
  if (wanted !== filmBytes) {
    film = need(wanted, film, filmBytes);
    smooth = need(wanted, smooth, filmBytes);
    filmBytes = wanted;
  }
  filmLength = length;
  const size = w * h * 4;
  if (size !== pixelBytes) {
    pixels = pixels.map((at) => need(size, at, pixelBytes));
    pixelBytes = size;
  }
  const { bytes: room } = sheets(w + PAD * 2, h + PAD * 2);
  if (room !== stackBytes) {
    stack = need(room, stack, stackBytes);
    stackBytes = room;
  }
  slots[Slot.Sheets] = stack;
  slots[Slot.Smooth] = smooth;
  slots[Slot.Film] = film;
  slots[Slot.FilmLength] = filmLength;
  slots[Slot.Relief] = relief;
  slots[Slot.ReliefLength] = reliefLength;
  slots[Slot.OutLength] = size;
  slots[Slot.Rows] = h;
  visDirty = true;
  clear();
}

function syncRelief() {
  if (!gpu || !reliefDirty || !plateLength) return;
  const used = Math.min(reliefLength, Math.max(4, Math.ceil(read(plate, AT_RELIEF))));
  gpu.uploadRelief(new Float32Array(memory.buffer, relief, used), used);
  reliefDirty = false;
}

function gpuSubstep(count: number, decay: number) {
  if (!gpu) return;
  syncRelief();
  const d = decay * gpuJumpDecay;
  gpuJumpDecay = 1;
  gpu.substep({ plate: new Float32Array(memory.buffer, plate, plateLength), plateLength, first: gpuFirst, shots: count, decay: d });
  gpuFirst = (gpuFirst + count) >>> 0;
  weight = weight * d + count;
  inked = inked * d * d + count;
  shots += count;
  gpuSubstepped = true;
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

const read = (at: number, slot: number) => new Float32Array(memory.buffer)[at / 4 + slot];

function swap(length: number) {
  if (!length) return false;
  [plate, spare] = [spare, plate];
  plateLength = length;
  slots[Slot.Plate] = plate;
  slots[Slot.PlateLength] = length;
  return true;
}

function part() {
  const broke = read(plate, AT_CRACK) > 0 && swap(e.dapple_shatter(plate, plateLength, relief, reliefLength, spare, PLATE));
  if (broke) {
    reliefDirty = true;
    visDirty = true;
  }
  return broke;
}

function crash(times: number) {
  if (!picture!.sound) return;
  const bits = new Float32Array(memory.buffer, hits, times * 4);
  for (let i = 0; i < times; i += 1) bits.set([900 + i * 130, -1, 7, times > 1 ? (i / (times - 1)) * 1.4 - 0.7 : 0], i * 4);
  ring(times);
}

interface Look { glass: number; tint: number; lamp: number; x: number; y: number; cy: number; wide: number; tall: number; floor: number; em: number }

function spell(words: string) {
  const word = new TextEncoder().encode(words).slice(0, TEXT);
  bytes().set(word, text);
  return word.length;
}

function melt(words: string, w: number, h: number, look: Look, at: number, bevel: number, carved: number) {
  return e.dapple_set(font, fontLength, text, spell(words), look.glass, look.tint, look.lamp, look.x, look.y, w, h, 0.5, look.cy, look.wide, look.tall, look.floor, look.em, at, PLATE, bevel, carved);
}

function plot(p: Picture, w: number, h: number, look: Pick<Look, 'cy' | 'wide' | 'tall' | 'floor'>, at: number) {
  e.dapple_route(font, fontLength, text, spell(p.word), p.lamp, p.motion, w, h, 0.5, look.cy, look.wide, look.tall, look.floor, at, ROUTE);
}

function roam() {
  e.dapple_roam(route, ROUTE, plate, plateLength, moment, hits, 2);
  const [x, y] = new Float32Array(memory.buffer, hits, 2);
  return { x, y };
}

function meter() {
  const now = clock();
  if (now - metered < 900) return;
  rate = (poured / (now - metered)) * 1000;
  metered = now;
  poured = 0;
}

function depart(p: Picture) {
  plot(p, p.w, p.h, p, route);
  moment = e.dapple_join(route, ROUTE, plate, plateLength, p.x, p.y);
  const at = roam();
  astray = { x: p.x - at.x, y: p.y - at.y };
  strolled = clock();
}

function stroll(p: Picture) {
  const now = clock();
  const seconds = Math.min(50, now - strolled) / 1000;
  strolled = now;
  moment += seconds * (p.loose ? 0.55 : 1);
  const left = Math.exp(-4 * seconds);
  astray = { x: astray.x * left, y: astray.y * left };
  const at = roam();
  p.x = at.x + astray.x;
  p.y = at.y + astray.y;
}

function cast(now: Picture, em: number) {
  const pour = (size: number) => {
    pinned = size > 0;
    return swap(melt(now.word, now.w, now.h, { ...now, em: size }, spare, relief, reliefLength));
  };
  const ok = pour(em) || (em > 0 && pour(0));
  if (ok) {
    reliefDirty = true;
    visDirty = true;
  }
  return ok;
}

function ring(count: number) {
  const p = picture!;
  const list = new Float32Array(memory.buffer).slice(hits / 4, hits / 4 + count * 4);
  const struck: Struck[] = [];
  for (let i = 0; i < count; i += 1) {
    const [first, second, speed, x] = list.subarray(i * 4, i * 4 + 4);
    const knock = second < 0 ? 2 : second === 0 ? 1 : 0;
    const hard = speed > 3.2 || knock === 2;
    const usual = hard ? 6 : 2;
    for (const note of knock ? [first] : [first, second]) {
      const key = `${p.glass}/${note.toFixed(1)}/${knock}/${hard ? 'hard' : 'soft'}`;
      if (!rung.has(key)) {
        rung.add(key);
        bell ||= need(RING * 4);
        e.dapple_chime(bell, RING, RATE, p.glass, note, usual, knock);
        const wave = new Float32Array(memory.buffer).slice(bell / 4, bell / 4 + RING);
        post({ kind: 'sound', key, rate: RATE, wave }, [wave.buffer]);
      }
      struck.push({ key, level: Math.min(1.5, (speed / usual) ** 0.8), x });
    }
  }
  post({ kind: 'struck', struck });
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
  visDirty = true;
  if (picture!.sound && told > 1) ring(told >> 1);
  awake = (told & 1) === 1;
  if (part()) awake = true;
  if (!awake && !picture!.loose && read(plate, AT_SHARDS) > 0) {
    cast(picture!, 0);
    return 0.6;
  }
  pace = new Float32Array(memory.buffer, hits, HITS * 4)[HITS * 4 - 1] / 60;
  return Math.min(0.93, Math.max(0.5, 0.86 - 0.16 * Math.log2(Math.max(0.1, pace))));
}

function expose(budget: number) {
  const p = picture!;
  const ticks = awake ? due() : 0;
  const moved = lit.x !== p.x || lit.y !== p.y;
  const now = clock();
  const passed = Math.min(50, now - looked) / 1000;
  looked = now;
  if (!ticks && !moved && !easing) {
    if (gpu) {
      let decay = 1;
      if (fading > 0) {
        fading -= 1;
        decay = keep;
      }
      const count = sketch || fading > 0 || p.motion ? gpuShots : Math.min(524288, Math.max(65536, Math.round(gpuShots * 1.5)));
      gpuSubstep(count, decay);
      return;
    }
    return shine(budget);
  }
  const swept = Math.hypot((p.x - lit.x) * p.w, (p.y - lit.y) * p.h) / 2;
  const maxParts = gpu ? 4 : Math.max(1, Math.min(4, Math.floor(budget / 2.2)));
  const parts = Math.max(1, Math.min(maxParts, Math.max(Math.min(ticks, Math.ceil(pace / 7)), Math.ceil(swept / (gpu ? 4 : 6)))));
  const perPart = gpu ? Math.max(8192, Math.round(gpuShots / parts)) : 0;
  const from = { ...lit };
  let done = 0;
  for (let i = 1; i <= parts; i += 1) {
    const to = Math.round((ticks * i) / parts);
    let dim = moved ? Math.min(0.88, Math.max(0.74, 1 - swept / 24)) : 0.93;
    if (to > done && awake) dim = Math.min(dim, tumble(to - done));
    done = to;
    lit = { x: from.x + ((p.x - from.x) * i) / parts, y: from.y + ((p.y - from.y) * i) / parts };
    look(p, lit.x, lit.y, passed / parts);
    const subKeep = dim ** (1 / parts);
    relight(subKeep);
    if (gpu) {
      fading -= 1;
      gpuSubstep(perPart, subKeep);
    } else {
      shine(budget / parts);
    }
  }
  lit = { x: p.x, y: p.y };
  keep **= parts;
}

function look(p: Picture, x: number, y: number, seconds: number) {
  easing = e.dapple_aim(plate, plateLength, p.lamp, x, y, 0.5, p.cy, seconds) > 0.012;
  visDirty = true;
}

function skip(p: Picture) {
  for (let i = 0; i < 400 && (e.dapple_tumble(plate, plateLength, 8, hits, HITS * 4) & 1) === 1; i += 1);
  visDirty = true;
  look(p, p.x, p.y, 0);
  if (gpu) gpuJumpDecay *= 0.001;
  else strength *= 1000;
  relight(0.5);
}

function smash(at?: { x: number; y: number }) {
  const p = picture;
  if (!p || !plateLength || (p.still && at)) return;
  if (p.still && !p.loose && read(plate, AT_SHARDS) > 0) {
    cast(p, 0);
    if (gpu) gpuJumpDecay *= 0.001;
    else strength *= 1000;
    relight(0.5);
    return;
  }
  if (at) {
    const found = e.dapple_pick(plate, plateLength, at.x * p.w, at.y * p.h, 0);
    if (found < 0) return;
    e.dapple_smash(plate, plateLength, found, at.x * p.w, at.y * p.h);
    if (part()) crash(1);
  } else if (swap(e.dapple_ruin(plate, plateLength, relief, reliefLength, spare, PLATE))) {
    reliefDirty = true;
    visDirty = true;
    crash(5);
  }
  if (!p.still) rouse();
  else if (p.loose) skip(p);
  else {
    if (gpu) gpuJumpDecay *= 0.001;
    else strength *= 1000;
    relight(0.5);
  }
}

function apply(change: Partial<Picture>) {
  const was = picture;
  const now = { ...(picture as Picture), ...change };
  picture = now;
  const sized = !was || was.w !== now.w || was.h !== now.h;
  const lifted = Boolean(was?.loose && !now.loose && pinned);
  const reset = sized || lifted || was.word !== now.word || was.glass !== now.glass || was.tint !== now.tint || was.cy !== now.cy || was.wide !== now.wide || was.tall !== now.tall || was.floor !== now.floor;
  const moved = !was || was.x !== now.x || was.y !== now.y || was.lamp !== now.lamp;
  if (sized) resize(now.w, now.h);
  if (reset) {
    const known = plateLength > 0;
    const em = was?.loose && !lifted && !sized ? read(plate, AT_EM) : 0;
    const poured = cast(now, em);
    holding = false;
    awake = false;
    if (was && known && poured && (was.loose || (!sized && !now.still && was.word !== now.word))) {
      e.dapple_adopt(plate, plateLength, spare, PLATE, 0);
      look(now, now.x, now.y, 0.016);
      rouse();
    }
  } else if (was && was.lamp !== now.lamp) {
    look(now, now.x, now.y, 0);
  }
  if (reset || was?.lamp !== now.lamp) lit = { x: now.x, y: now.y };
  if ((was?.loose ?? false) !== now.loose) {
    e.dapple_drop(plate, plateLength, now.loose ? 1 : 0);
    visDirty = true;
    if (now.still) skip(now);
    else rouse();
  }
  if (now.loose && was && (was.leanX !== now.leanX || was.leanY !== now.leanY)) {
    e.dapple_lean(plate, plateLength, now.leanX, now.leanY);
    visDirty = true;
    rouse();
  }
  if (reset || moved) {
    relight(reset ? 0.5 : 0.74);
    if (was?.lamp !== now.lamp) {
      if (gpu) gpuJumpDecay *= 0.001;
      else strength *= 1000;
    }
    ripeness = now.w * now.h * (now.lamp === BEAM ? 0.012 : 0.07);
    visDirty = true;
  }
  if (now.motion && (reset || was?.motion !== now.motion || was.lamp !== now.lamp)) depart(now);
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
      inked /= strength * strength;
      strength = 1;
    }
  }
  reals[Real.Strength] = strength;
  reals[Real.Deadline] = clock() + budget;
  const began = clock();
  together(Job.Trace);
  let fired = 0;
  for (let i = 0; i < hands; i += 1) {
    fired += slots[Slot.Shots + i];
    rays += slots[Slot.Rays + i];
    poured += slots[Slot.Rays + i];
  }
  if (fired > 0) {
    if (visDirty) {
      together(Job.Visibility);
      visDirty = false;
    }
    reals[Real.DirectWeight] = fired * strength;
    together(Job.Direct);
  }
  spent += clock() - began;
  weight += fired * strength;
  inked += fired * strength * strength;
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

type Take = (size: number) => number;

async function aside(work: (take: Take) => Promise<void>) {
  busy = true;
  const saved = slots.slice(Slot.Plate, Slot.Smooth + 1);
  const taken: [number, number][] = [];
  try {
    await work((size) => {
      const at = need(size);
      taken.push([at, size]);
      return at;
    });
  } catch (error) {
    post({ kind: 'failed', why: String(error) });
  } finally {
    if (!gpu) slots.set(saved, Slot.Plate);
    slots[Slot.Plate] = plate;
    slots[Slot.PlateLength] = plateLength;
    visDirty = true;
    busy = false;
    for (const [at, size] of taken) e.blood_free(at, size);
    stepped = clock();
  }
}

function lay(take: Take, words: string, w: number, h: number, carved: number, look: Look) {
  const at = take(PLATE * 4);
  const bevel = take(carved * 4);
  const length = melt(words, w, h, look, at, bevel, carved);
  if (!length) throw new Error('The glass did not fit');
  return { at, length, bevel, carved };
}

function grown(take: Take, w: number, h: number, p: Picture) {
  const carved = w * h * 4;
  const at = take(PLATE * 4);
  const bevel = take(carved * 4);
  const length = e.dapple_enlarge(plate, plateLength, w, h, bevel, carved, at, PLATE);
  if (!length) throw new Error('The glass did not fit');
  e.dapple_aim(at, length, p.lamp, p.x, p.y, 0.5, p.cy, 0);
  return { at, length, bevel, carved };
}

function mount(take: Take, w: number, h: number, sheet: ReturnType<typeof lay>) {
  const length = (w + PAD * 2) * (h + PAD * 2) * 4;
  const canvas = take(length * 4);
  const out = take(w * h * 4);
  bytes().fill(0, canvas, canvas + length * 4);
  Object.assign(slots, { [Slot.Sheets]: take(sheets(w + PAD * 2, h + PAD * 2).bytes), [Slot.Smooth]: take(length * 4), [Slot.Plate]: sheet.at, [Slot.PlateLength]: sheet.length, [Slot.Relief]: sheet.bevel, [Slot.ReliefLength]: sheet.carved, [Slot.Film]: canvas, [Slot.FilmLength]: length, [Slot.Out]: out, [Slot.OutLength]: w * h * 4, [Slot.Rows]: h });
  return out;
}

const print = (asked: Shape) => aside(async (take) => {
  const p = picture!;
  const useGpu = Boolean(gpu);
  let w = asked.w;
  let h = p.loose ? Math.round((w * p.h) / p.w) : asked.h;
  const pad = PAD * 2;
  if (gpu && (w + pad) * (h + pad) * 16 > gpu.maxBufferBytes) {
    const by = Math.sqrt(gpu.maxBufferBytes / ((w + pad) * (h + pad) * 16));
    w = Math.max(2, Math.floor(((w + pad) * by - pad) / 2) * 2);
    h = Math.max(2, Math.floor(((h + pad) * by - pad) / 2) * 2);
    while ((w + pad) * (h + pad) * 16 > gpu.maxBufferBytes && w > 2 && h > 2) {
      w -= 2;
      h -= 2;
    }
  }
  const glass = p.loose ? grown(take, w, h, p) : lay(take, p.word, w, h, Math.ceil(w * h * 2.5), { ...p, cy: 0.5, wide: 0.74, tall: 0.5, em: 0 });
  if (useGpu) {
    try {
      if (!gpu) return;
      gpu.resize(w, h, true);
      const used = Math.min(glass.carved, Math.max(4, Math.ceil(read(glass.at, AT_RELIEF))));
      gpu.uploadRelief(new Float32Array(memory.buffer, glass.bevel, used), used);
      const goal = Math.round(w * h * 0.45);
      let fired = 0;
      while (fired < goal) {
        if (!gpu) return;
        const batch = Math.min(262144, goal - fired);
        gpu.substep({ plate: new Float32Array(memory.buffer, glass.at, glass.length), plateLength: glass.length, first: (fired + 1) >>> 0, shots: batch, decay: 1 });
        await gpu.flush();
        if (!gpu) return;
        fired += batch;
        post({ kind: 'printing', part: Math.min(1, fired / goal) });
        await breathe();
      }
      if (!gpu) return;
      const data = await gpu.developToBytes({ weight: fired, ink: 1, ripe: 1, night: p.night });
      if (!gpu) return;
      post({ kind: 'printed', w, h, data: data.buffer }, [data.buffer]);
    } finally {
      if (gpu) {
        gpu.resize(p.w, p.h, false);
        reliefDirty = true;
        clear();
        relight(0.5);
      }
    }
    return;
  }
  const out = mount(take, w, h, glass);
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
  if (fired > 0) {
    together(Job.Visibility);
    reals[Real.DirectWeight] = fired;
    together(Job.Direct);
  }
  develop(fired, 1, 1);
  const data = bytes().slice(out, out + w * h * 4).buffer as ArrayBuffer;
  post({ kind: 'printed', w, h, data }, [data]);
});

const cue = (t: number, path: number, glass: { at: number; length: number }) => {
  const seconds = e.dapple_cue(t, path, path ? ROUTE : 0, glass.at, glass.length, hits, 4);
  const [x, y, drop] = new Float32Array(memory.buffer).slice(hits / 4, hits / 4 + 3);
  return { seconds, x, y, drop: drop === 1 };
};

const EARLY = 14;
const MIDDLE = 0.44;

const dance = (shape: Shape) => aside(async (take) => {
  const p = picture!;
  const useGpu = Boolean(gpu);
  const { w, h, fps } = shape;
  const upright = h > w;
  const broken = p.loose && read(plate, AT_SHARDS) > 0;
  const look = { glass: p.glass, tint: p.tint, lamp: p.lamp, x: 0, y: 0, cy: MIDDLE, wide: upright ? 0.84 : 0.7, tall: 0.42, floor: 0.93, em: 0 };
  const glass = lay(take, p.word, w, h, Math.ceil(w * h * (broken ? 4 : 2.5)), look);
  const path = p.motion ? take(ROUTE * 4) : 0;
  if (path) plot(p, w, h, look, path);
  const { seconds } = cue(0, path, glass);
  const frames = Math.round(seconds * fps);
  const beats = Math.round(seconds * RATE);
  const sign = lay(take, 'dapple.wlkr.si', w, h, Math.round(w * w * 0.06), { glass: 0, tint: 0, lamp: 0, x: 0, y: 0, cy: 0.965, wide: upright ? 0.24 : 0.105, tall: 0.1, floor: 1, em: 0 });
  const out = useGpu ? take(w * h * 4) : mount(take, w, h, glass);
  const left = take(beats * 4);
  const right = take(beats * 4);
  for (const side of [left, right]) bytes().fill(0, side, side + beats * 4);
  let other = take(PLATE * 4);
  let exportReliefDirty = true;
  const uploadExportRelief = () => {
    if (!gpu || !exportReliefDirty) return;
    const used = Math.min(glass.carved, Math.max(4, Math.ceil(read(glass.at, AT_RELIEF))));
    gpu.uploadRelief(new Float32Array(memory.buffer, glass.bevel, used), used);
    exportReliefDirty = false;
  };
  const change = (length: number) => {
    if (!length) return;
    [glass.at, other, glass.length] = [other, glass.at, length];
    if (useGpu) {
      exportReliefDirty = true;
    } else {
      slots[Slot.Plate] = glass.at;
      slots[Slot.PlateLength] = length;
    }
  };
  const tape = new Tape(shape);
  let ink = 1;
  let laid = 0;
  let soaked = 0;
  let loose = false;
  let danceFirst = 1;
  for (let t = seconds - 2; t < seconds - EARLY / fps; t += 1 / 60) {
    const early = cue(t, path, glass);
    e.dapple_aim(glass.at, glass.length, p.lamp, early.x, early.y, 0.5, MIDDLE, 1 / 60);
  }
  let at = cue(seconds - (EARLY + 1) / fps, path, glass);
  try {
    if (useGpu) {
      if (!gpu) return;
      if ((w + PAD * 2) * (h + PAD * 2) * 16 > gpu.maxBufferBytes) throw new Error('The clip did not fit in GPU memory');
      gpu.resize(w, h, true);
    }
    for (let frame = -EARLY; frame < frames; frame += 1) {
      if (useGpu && !gpu) return;
      const t = frame / fps;
      const to = cue(frame < 0 ? t + seconds : t, path, glass);
      if (frame >= 0 && to.drop !== loose) {
        loose = to.drop;
        if (loose && broken) {
          change(e.dapple_ruin(glass.at, glass.length, glass.bevel, glass.carved, other, PLATE));
          for (let i = 0; i < 4; i += 1) e.dapple_mix(left, beats, right, beats, RATE, p.glass, 900 + i * 130, -1, 7, i * 0.4 - 0.6, t + i * 0.03);
        }
        e.dapple_drop(glass.at, glass.length, loose ? 1 : 0);
      }
      const parts = 240 / fps;
      for (let part = 0; part < parts; part += 1) {
        const answer = e.dapple_tumble(glass.at, glass.length, 1, hits, HITS * 4);
        const told = answer >> 1;
        const struck = new Float32Array(memory.buffer).slice(hits / 4, hits / 4 + told * 4);
        for (let i = 0; i < told; i += 1) e.dapple_mix(left, beats, right, beats, RATE, p.glass, struck[i * 4], struck[i * 4 + 1], struck[i * 4 + 2], struck[i * 4 + 3], t + part / 240);
        if (!loose && !(answer & 1) && read(glass.at, AT_SHARDS) > 0) {
          change(melt(p.word, w, h, look, other, glass.bevel, glass.carved));
        }
        if (read(glass.at, AT_CRACK) > 0) change(e.dapple_shatter(glass.at, glass.length, glass.bevel, glass.carved, other, PLATE));
        const near = (part + 1) / parts;
        e.dapple_aim(glass.at, glass.length, p.lamp, at.x + (to.x - at.x) * near, at.y + (to.y - at.y) * near, 0.5, MIDDLE, 1 / 240);
        if (useGpu) {
          if (!gpu) return;
          uploadExportRelief();
          const partShots = 32768;
          gpu.substep({ plate: new Float32Array(memory.buffer, glass.at, glass.length), plateLength: glass.length, first: danceFirst, shots: partShots, decay: 0.875 });
          danceFirst = (danceFirst + partShots) >>> 0;
          laid = laid * 0.875 + partShots;
          soaked = soaked * 0.875 * 0.875 + partShots;
        } else {
          ink /= 0.875;
          if (ink > 1e12) {
            reals[Real.Rescale] = 1 / ink;
            together(Job.Scale);
            laid /= ink;
            soaked /= ink * ink;
            ink = 1;
          }
          reals[Real.Strength] = ink;
          reals[Real.Deadline] = clock() + shape.dwell;
          together(Job.Trace);
          let fired = 0;
          for (let i = 0; i < hands; i += 1) fired += slots[Slot.Shots + i];
          if (fired > 0) {
            together(Job.Visibility);
            reals[Real.DirectWeight] = fired * ink;
            together(Job.Direct);
            laid += fired * ink;
            soaked += fired * ink * ink;
          }
        }
      }
      at = to;
      if (frame < 0) {
        if (useGpu) {
          if (!gpu) return;
          await gpu.flush();
          if (!gpu) return;
        }
        continue;
      }
      if (useGpu) {
        if (!gpu) return;
        uploadExportRelief();
        const rgba = await gpu.developToBytes({ weight: laid, ink: soaked / Math.max(1, laid), ripe: 0.55, night: p.night });
        if (!gpu) return;
        bytes().set(rgba, out);
      } else {
        develop(laid, soaked / Math.max(1, laid), 0.55);
      }
      e.dapple_stamp(sign.at, sign.length, sign.bevel, sign.carved, p.night ? 1 : 0, out, w * h * 4);
      await tape.add(bytes().slice(out, out + w * h * 4) as Uint8Array<ArrayBuffer>);
      if (useGpu && !gpu) return;
      if (frame % 4 === 0) {
        post({ kind: 'printing', part: frame / frames });
        await breathe();
        if (useGpu && !gpu) return;
      }
    }
    e.dapple_soften(left, beats);
    e.dapple_soften(right, beats);
    const side = (at: number) => new Float32Array(memory.buffer).slice(at / 4, at / 4 + beats) as Float32Array<ArrayBuffer>;
    post({ kind: 'danced', film: await tape.close(e, () => memory.buffer, take, [side(left), side(right)]) });
  } finally {
    if (gpu) {
      gpu.resize(p.w, p.h, false);
      reliefDirty = true;
      clear();
      relight(0.5);
    }
  }
});

async function run() {
  if (running) return;
  running = true;
  try {
    await turn();
  } catch (error) {
    if (usedGpu) {
      if (gpu) {
        gpu.destroy();
        gpu = null;
        post({ kind: 'gpu-lost', why: String(error) });
      }
      return;
    }
    post({ kind: 'stopped', why: String(error) });
  } finally {
    running = false;
  }
}

async function turn() {
  while (order || pending || (picture && (later.length || !finished()))) {
    if (usedGpu && !gpu) return;
    if (order) {
      const now = order;
      order = null;
      await (now.moving ? dance(now) : print(now));
      continue;
    }
    if (pending) {
      if (pending.w || pending.h) while (shown < sent) await new Promise<void>((resolve) => { waiting = resolve; });
      if (usedGpu && !gpu) return;
      const change = pending;
      pending = null;
      apply(change);
    }
    for (const act of later.splice(0)) act();
    if (picture!.motion) stroll(picture!);
    meter();
    const quick = sketch || awake || fading > 0;
    if (gpu) {
      gpuSubstepped = false;
      expose(0);
      if (!gpu) return;
      if (weight === 0) gpuSubstep(gpuShots, 1);
      else if (!gpuSubstepped) {
        syncRelief();
        gpu.uploadPlate(new Float32Array(memory.buffer, plate, plateLength), plateLength);
      }
      const { rays: batchRays, gpuMs } = await gpu.developToCanvas({
        weight,
        ink: inked / Math.max(1, weight),
        ripe: Math.min(1, weight / ripeness),
        night: picture!.night,
      });
      if (!gpu) return;
      rays += batchRays;
      poured += batchRays;
      spent += gpuMs;
      const target = quick ? 7.5 : 12.0;
      if (gpuMs > 0.15) {
        const ratio = Math.min(1.45, Math.max(0.65, target / gpuMs));
        gpuShots = Math.round(Math.min(524288, Math.max(16384, gpuShots * (0.72 + 0.28 * ratio))));
      }
      const { w, h, motion } = picture!;
      sent += 1;
      const stats = {
        rays,
        spent,
        hands: 1,
        gpu: true,
        settled: finished(),
        broken: picture!.loose ? read(plate, AT_SHARDS) > 0 : undefined,
        roamed: motion ? { ...lit, rate } : undefined,
      };
      post({ kind: 'frame', w, h, ...stats });
      do await new Promise<void>((resolve) => { waiting = resolve; if (sent - shown < 2) hop.port2.postMessage(0); });
      while (sent - shown >= 2);
      continue;
    }
    const budget = quick ? Math.min(12, Math.max(2.5, 14.8 - slow - late)) : 26;
    const opened = clock();
    expose(budget);
    if (quick) late += (Math.min(8, Math.max(0, clock() - opened - budget)) - late) * 0.12;
    back = 1 - back;
    slots[Slot.Out] = pixels[back];
    const began = clock();
    develop(weight, inked / Math.max(1, weight), Math.min(1, weight / strength / ripeness));
    slow += (clock() - began - slow) * 0.2;
    const { w, h, motion } = picture!;
    sent += 1;
    const stats = { rays, spent, hands, settled: finished(), broken: picture!.loose ? read(plate, AT_SHARDS) > 0 : undefined, roamed: motion ? { ...lit, rate } : undefined };
    if (shared) post({ kind: 'frame', at: pixels[back], w, h, ...stats });
    else {
      const copy = memory.buffer.slice(pixels[back], pixels[back] + w * h * 4) as ArrayBuffer;
      post({ kind: 'frame', data: copy, w, h, ...stats }, [copy]);
    }
    do await new Promise<void>((resolve) => { waiting = resolve; if (sent - shown < 2) hop.port2.postMessage(0); });
    while (sent - shown >= 2);
  }
}

function finished() {
  if (!picture || pending || awake || fading > 0 || easing || picture.motion) return false;
  if (sketch) return clock() - since > 260;
  return shots > picture.w * picture.h * 1.6 || clock() - since > picture.patience;
}

async function open(data: Extract<ToLead, { kind: 'open' }>) {
  if (data.canvas) {
    usedGpu = true;
    gpu = await GpuRenderer.create(data.canvas);
    if (!gpu) {
      post({ kind: 'gpu-lost', why: 'WebGPU unavailable' });
      return false;
    }
    void gpu.lost.then((why) => {
      if (!gpu) return;
      gpu = null;
      post({ kind: 'gpu-lost', why });
    });
  }
  shared = !gpu && Boolean(data.memory);
  hands = shared ? data.hands : 1;
  const control = data.control ?? new ArrayBuffer(Slot.Size * 4 + Real.Size * 8);
  slots = new Int32Array(control, 0, Slot.Size);
  reals = new Float64Array(control, Slot.Size * 4);
  const instance = await WebAssembly.instantiate(await compiled(data.module), !gpu && data.memory ? { env: { memory: data.memory } } : {});
  e = instance.exports as unknown as Exports;
  e.__wasm_call_ctors?.();
  memory = !gpu && data.memory ? data.memory : e.memory!;
  font = need(data.font.byteLength);
  fontLength = data.font.byteLength;
  bytes().set(new Uint8Array(data.font), font);
  plate = need(PLATE * 4);
  spare = need(PLATE * 4);
  hits = need(HITS * 16);
  text = need(TEXT);
  route = need(ROUTE * 4);
  if (!gpu) {
    vis = need(VIS_BINS * 4);
    slots[Slot.Vis] = vis;
  }
  slots[Slot.Hands] = hands;
  for (let i = 1; i < hands; i += 1) slots[Slot.Stacks + i] = need(STACK);
  if (shared) {
    Atomics.store(slots, Slot.Ready, 1);
    Atomics.notify(slots, Slot.Ready);
  }
  return true;
}

self.onmessage = async ({ data }: MessageEvent<ToLead>) => {
  if (data.kind === 'open') {
    try {
      const ok = await open(data);
      if (ok) post({ kind: 'open', gpu: Boolean(gpu), maxBufferBytes: gpu?.maxBufferBytes });
    } catch (error) {
      if (gpu) {
        gpu.destroy();
        gpu = null;
      }
      post({ kind: 'stopped', why: String(error) });
    }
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
  } else if (data.kind === 'smash') {
    if (busy || !picture) later.push(() => smash(data.at));
    else smash(data.at);
    if (picture) void run();
  } else if (data.kind === 'drag') {
    if (!holding || !picture) return;
    e.dapple_drag(plate, plateLength, data.x * picture.w, data.y * picture.h);
    visDirty = true;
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

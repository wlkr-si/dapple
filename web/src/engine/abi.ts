export type Slice = [pointer: number, length: number];

export interface Exports {
  memory?: WebAssembly.Memory;
  __stack_pointer?: WebAssembly.Global;
  __wasm_call_ctors?: () => void;
  blood_alloc(bytes: number, align: number): number;
  blood_free(pointer: number, bytes: number): void;
  dapple_set(
    font: number, fontLength: number, text: number, textLength: number,
    glass: number, tint: number, lamp: number, x: number, y: number,
    w: number, h: number, cx: number, cy: number, wide: number, tall: number, floor: number, em: number,
    plate: number, plateLength: number, relief: number, reliefLength: number,
  ): number;
  dapple_adopt(plate: number, plateLength: number, old: number, oldLength: number, snap: number): void;
  dapple_drop(plate: number, plateLength: number, loose: number): void;
  dapple_lean(plate: number, plateLength: number, x: number, y: number): void;
  dapple_pick(plate: number, plateLength: number, x: number, y: number, slack: number): number;
  dapple_grab(plate: number, plateLength: number, piece: number, x: number, y: number): void;
  dapple_drag(plate: number, plateLength: number, x: number, y: number): void;
  dapple_free(plate: number, plateLength: number): void;
  dapple_tumble(plate: number, plateLength: number, ticks: number, hits: number, hitsLength: number): number;
  dapple_smash(plate: number, plateLength: number, piece: number, x: number, y: number): void;
  dapple_shatter(plate: number, plateLength: number, relief: number, reliefLength: number, out: number, outLength: number): number;
  dapple_ruin(plate: number, plateLength: number, relief: number, reliefLength: number, out: number, outLength: number): number;
  dapple_enlarge(plate: number, plateLength: number, w: number, h: number, relief: number, reliefLength: number, out: number, outLength: number): number;
  dapple_chime(out: number, outLength: number, rate: number, glass: number, note: number, speed: number, knock: number): void;
  dapple_mix(left: number, leftLength: number, right: number, rightLength: number, rate: number, glass: number, note: number, other: number, speed: number, x: number, at: number): void;
  dapple_stamp(sign: number, signLength: number, relief: number, reliefLength: number, night: number, out: number, outLength: number): void;
  dapple_soften(side: number, sideLength: number): void;
  dapple_cue(t: number, route: number, routeLength: number, plate: number, plateLength: number, out: number, outLength: number): number;
  dapple_route(
    font: number, fontLength: number, text: number, textLength: number, lamp: number, motion: number,
    w: number, h: number, cx: number, cy: number, wide: number, tall: number, floor: number, out: number, outLength: number,
  ): void;
  dapple_join(route: number, routeLength: number, plate: number, plateLength: number, x: number, y: number): number;
  dapple_roam(route: number, routeLength: number, plate: number, plateLength: number, t: number, out: number, outLength: number): void;
  dapple_opening(
    pictureSizes: number, pictureSizesLength: number, keys: number, keysLength: number, pictureSetup: number, pictureSetupLength: number,
    soundSizes: number, soundSizesLength: number, soundSetup: number, soundSetupLength: number,
    w: number, h: number, fps: number, rate: number, matrix: number, skip: number, out: number, outLength: number,
  ): number;
  dapple_aim(plate: number, plateLength: number, lamp: number, x: number, y: number, cx: number, cy: number, seconds: number): number;
  dapple_trace(plate: number, plateLength: number, film: number, filmLength: number, first: number, count: number, strength: number): number;
  dapple_visibility(plate: number, plateLength: number, out: number, outLength: number, first: number): void;
  dapple_direct(plate: number, plateLength: number, vis: number, visLength: number, weight: number, to: number, toLength: number, first: number): void;
  dapple_scale(film: number, filmLength: number, by: number): void;
  dapple_thin(plate: number, plateLength: number, level: number, from: number, fromLength: number, to: number, toLength: number, first: number): void;
  dapple_restore(
    plate: number, plateLength: number, level: number, ink: number, fine: number, fineLength: number,
    rough: number, roughLength: number, calm: number, calmLength: number, to: number, toLength: number, first: number,
  ): void;
  dapple_develop(
    plate: number, plateLength: number, relief: number, reliefLength: number, film: number, filmLength: number,
    weight: number, ripe: number, night: number, from: number, to: number, out: number, outLength: number,
  ): void;
}

export const PAD = 2;
export const PLATE = 1 << 18;
export const ROUTE = 5 + 720 * 2;
export const AT_EM = 12;
export const AT_RELIEF = 20;
export const AT_SHARDS = 48;
export const AT_CRACK = 49;
export const VIS_BINS = 4096;
export const TICK = 1000 / 240;
export const STACK = 1 << 18;

export const Slot = {
  Ready: 0,
  Phase: 1,
  Job: 2,
  Done: 3,
  Next: 4,
  Band: 5,
  Plate: 6,
  PlateLength: 7,
  Relief: 8,
  ReliefLength: 9,
  Film: 10,
  FilmLength: 11,
  Out: 12,
  OutLength: 13,
  Rows: 14,
  Night: 15,
  Hands: 16,
  Sheets: 17,
  Smooth: 18,
  Level: 19,
  Vis: 20,
  Stacks: 24,
  Shots: 40,
  Rays: 56,
  Size: 80,
} as const;

export const Real = { Deadline: 0, Strength: 1, Weight: 2, Rescale: 3, Ripe: 4, Ink: 5, DirectWeight: 6, Size: 8 } as const;

export const Job = { Trace: 1, Develop: 2, Scale: 3, Thin: 4, Restore: 5, Visibility: 6, Direct: 7 } as const;

export const BAND = 24;
export const LEVELS = 5;

const ROWS = 16;

export const compiled = async (source: WebAssembly.Module | ArrayBuffer) => (source instanceof ArrayBuffer ? WebAssembly.compile(source) : source);

export const clock = () => performance.timeOrigin + performance.now();

function trace(e: Exports, slots: Int32Array, reals: Float64Array, hand: number) {
  const plate = slots[Slot.Plate];
  const plateLength = slots[Slot.PlateLength];
  const length = slots[Slot.FilmLength];
  const film = slots[Slot.Film];
  const deadline = reals[Real.Deadline];
  const strength = reals[Real.Strength];
  let shots = 0;
  let rays = 0;
  let chunk = 48;
  let before = clock();
  do {
    const first = Atomics.add(slots, Slot.Next, chunk);
    rays += e.dapple_trace(plate, plateLength, film, length, first, chunk, strength) >>> 0;
    shots += chunk;
    const now = clock();
    if (now - before < 0.8 && chunk < 2048) chunk *= 2;
    before = now;
  } while (before < deadline);
  slots[Slot.Shots + hand] = shots;
  slots[Slot.Rays + hand] = rays;
}

export function sheets(w: number, h: number) {
  const list = [{ w, h, size: w * h * 4, at: 0, calm: 0 }];
  let bytes = 0;
  for (let level = 1; level <= LEVELS; level += 1) {
    w = (w + 1) >> 1;
    h = (h + 1) >> 1;
    const size = w * h * 4;
    const last = level === LEVELS;
    list.push({ w, h, size, at: bytes, calm: last ? bytes : bytes + size * 4 });
    bytes += size * (last ? 4 : 8);
  }
  return { list, bytes };
}

let laid = { length: 0, rows: 0, list: sheets(1, 1).list };

function layout(slots: Int32Array) {
  const length = slots[Slot.FilmLength];
  const rows = slots[Slot.Rows] + PAD * 2;
  if (laid.length !== length || laid.rows !== rows) laid = { length, rows, list: sheets(length / 4 / rows, rows).list };
  return laid.list;
}

function thin(e: Exports, slots: Int32Array) {
  const level = slots[Slot.Level];
  const { [level - 1]: from, [level]: to } = layout(slots);
  const base = slots[Slot.Sheets];
  for (;;) {
    const first = Atomics.add(slots, Slot.Band, ROWS);
    if (first >= to.h) return;
    e.dapple_thin(
      slots[Slot.Plate], slots[Slot.PlateLength], level, level === 1 ? slots[Slot.Film] : base + from.at, from.size,
      base + to.at + first * to.w * 16, Math.min(ROWS, to.h - first) * to.w * 4, first,
    );
  }
}

function restore(e: Exports, slots: Int32Array, reals: Float64Array) {
  const level = slots[Slot.Level];
  const { [level]: fine, [level + 1]: rough } = layout(slots);
  const base = slots[Slot.Sheets];
  const to = level ? base + fine.calm : slots[Slot.Smooth];
  for (;;) {
    const first = Atomics.add(slots, Slot.Band, ROWS);
    if (first >= fine.h) return;
    e.dapple_restore(
      slots[Slot.Plate], slots[Slot.PlateLength], level, reals[Real.Ink], level ? base + fine.at : slots[Slot.Film], fine.size,
      base + rough.at, rough.size, base + rough.calm, rough.size, to + first * fine.w * 16, Math.min(ROWS, fine.h - first) * fine.w * 4, first,
    );
  }
}

function scale(e: Exports, slots: Int32Array, reals: Float64Array) {
  const length = slots[Slot.FilmLength];
  const part = 1 << 16;
  for (;;) {
    const from = Atomics.add(slots, Slot.Band, part);
    if (from >= length) return;
    e.dapple_scale(slots[Slot.Film] + from * 4, Math.min(part, length - from), reals[Real.Rescale]);
  }
}

function visibility(e: Exports, slots: Int32Array) {
  const plate = slots[Slot.Plate];
  const plateLength = slots[Slot.PlateLength];
  const vis = slots[Slot.Vis];
  for (;;) {
    const first = Atomics.add(slots, Slot.Band, 256);
    if (first >= VIS_BINS) return;
    e.dapple_visibility(plate, plateLength, vis + first * 4, Math.min(256, VIS_BINS - first), first);
  }
}

function direct(e: Exports, slots: Int32Array, reals: Float64Array) {
  const filmHeight = slots[Slot.Rows] + PAD * 2;
  const filmWidth = slots[Slot.FilmLength] / 4 / filmHeight;
  const film = slots[Slot.Film];
  const plate = slots[Slot.Plate];
  const plateLength = slots[Slot.PlateLength];
  const vis = slots[Slot.Vis];
  const weight = reals[Real.DirectWeight];
  for (;;) {
    const first = Atomics.add(slots, Slot.Band, ROWS);
    if (first >= filmHeight) return;
    const count = Math.min(ROWS, filmHeight - first);
    e.dapple_direct(plate, plateLength, vis, VIS_BINS, weight, film + first * filmWidth * 16, count * filmWidth * 4, first);
  }
}

export function thinSerial(e: Exports, slots: Int32Array, level: number) {
  const { [level - 1]: from, [level]: to } = layout(slots);
  const base = slots[Slot.Sheets];
  e.dapple_thin(
    slots[Slot.Plate], slots[Slot.PlateLength], level, level === 1 ? slots[Slot.Film] : base + from.at, from.size,
    base + to.at, to.size, 0,
  );
}

export function restoreSerial(e: Exports, slots: Int32Array, reals: Float64Array, level: number) {
  const { [level]: fine, [level + 1]: rough } = layout(slots);
  const base = slots[Slot.Sheets];
  const to = level ? base + fine.calm : slots[Slot.Smooth];
  e.dapple_restore(
    slots[Slot.Plate], slots[Slot.PlateLength], level, reals[Real.Ink], level ? base + fine.at : slots[Slot.Film], fine.size,
    base + rough.at, rough.size, base + rough.calm, rough.size, to, fine.size, 0,
  );
}

export function work(e: Exports, slots: Int32Array, reals: Float64Array, hand: number) {
  const job = slots[Slot.Job];
  if (job === Job.Trace) trace(e, slots, reals, hand);
  else if (job === Job.Develop) develop(e, slots, reals);
  else if (job === Job.Thin) thin(e, slots);
  else if (job === Job.Restore) restore(e, slots, reals);
  else if (job === Job.Visibility) visibility(e, slots);
  else if (job === Job.Direct) direct(e, slots, reals);
  else scale(e, slots, reals);
}

function develop(e: Exports, slots: Int32Array, reals: Float64Array) {
  const rows = slots[Slot.Rows];
  const length = slots[Slot.FilmLength];
  const stride = slots[Slot.OutLength] / rows;
  for (;;) {
    const from = Atomics.add(slots, Slot.Band, BAND);
    if (from >= rows) return;
    const to = Math.min(rows, from + BAND);
    e.dapple_develop(
      slots[Slot.Plate], slots[Slot.PlateLength], slots[Slot.Relief], slots[Slot.ReliefLength],
      slots[Slot.Smooth], length, reals[Real.Weight], reals[Real.Ripe], slots[Slot.Night],
      from, to, slots[Slot.Out] + from * stride, (to - from) * stride,
    );
  }
}

export const VIS_BINS = 8192;
export const MAX_SEGS = 2_097_152;

const CONSTANTS = `
const HEAD: u32 = 64u;
const BINS: u32 = 96u;
const TINTS: u32 = 6u;
const TABLE: u32 = 984u;
const LOSS: u32 = 448u;
const DYES: u32 = 1024u;
const PACKET: u32 = 24u;
const CLUSTER: u32 = 24u;
const PIECE: u32 = 36u;
const PAD: f32 = 2.0;
const PAD_U: u32 = 2u;

const AT_CLUSTERS: u32 = 0u;
const AT_PACKETS: u32 = 1u;
const AT_WIDTH: u32 = 2u;
const AT_HEIGHT: u32 = 3u;
const AT_LAMP: u32 = 4u;
const AT_X: u32 = 5u;
const AT_Y: u32 = 6u;
const AT_DX: u32 = 7u;
const AT_DY: u32 = 8u;
const AT_REACH: u32 = 9u;
const AT_WIND: u32 = 10u;
const AT_GAIN: u32 = 11u;
const AT_EM: u32 = 12u;
const AT_FROM: u32 = 13u;
const AT_SPAN: u32 = 14u;
const AT_PIECES: u32 = 15u;
const AT_EDGES: u32 = 24u;
const AT_BODY: u32 = 31u;
const AT_DYED: u32 = 53u;
const AT_DIM: u32 = 54u;
const AT_NEAR: u32 = 55u;
const AT_SOFT: u32 = 56u;

const WINDOW: f32 = 0.0;
const BULB: f32 = 1.0;
const BEAM: f32 = 2.0;

const PI: f32 = 3.141592653589793;
const TAU: f32 = 6.283185307179586;
const NEVER: f32 = 1.0e8;
const GRAZE: f32 = 0.004;
const GLOW: f32 = 1.30;
const GLINT: f32 = 1.6;
const VIS_BINS: u32 = ${VIS_BINS}u;
const MAX_SEGS: u32 = ${MAX_SEGS}u;
`;

const NEAREST_FN = `
struct Meet {
  far: f32,
  nx: f32,
  ny: f32,
  turn: i32,
  who: u32,
}

fn load4(at: u32) -> vec4<f32> {
  return vec4<f32>(plate[at], plate[at + 1u], plate[at + 2u], plate[at + 3u]);
}

fn nearest(x: f32, y: f32, dx: f32, dy: f32) -> Meet {
  let ox = vec4<f32>(x);
  let oy = vec4<f32>(y);
  let ux = vec4<f32>(dx);
  let uy = vec4<f32>(dy);
  let ix = vec4<f32>(1.0 / select(dx, 1.0e-7, abs(dx) < 1.0e-7));
  let iy = vec4<f32>(1.0 / select(dy, 1.0e-7, abs(dy) < 1.0e-7));
  let zero = vec4<f32>(0.0);
  let never = vec4<f32>(NEVER);
  let low_v = vec4<f32>(-0.00002);
  let high_v = vec4<f32>(1.00002);
  let graze = vec4<f32>(GRAZE);
  let eps = vec4<f32>(1.0e-18);
  let neg_one = vec4<f32>(-1.0);
  var best: f32 = NEVER;
  var best_at: u32 = 0u;
  var best_lane: u32 = 0u;
  var best_t: f32 = 0.0;
  var who: u32 = 0u;
  let clusters = u32(plate[AT_CLUSTERS]);
  let base = HEAD + TABLE;
  let packets = base + clusters * CLUSTER;
  for (var c: u32 = 0u; c < clusters; c += 1u) {
    let at = base + c * CLUSTER;
    let ax = (load4(at) - ox) * ix;
    let bx = (load4(at + 8u) - ox) * ix;
    let ay = (load4(at + 4u) - oy) * iy;
    let by = (load4(at + 12u) - oy) * iy;
    let near_v = max(min(ax, bx), min(ay, by));
    let far_v = min(max(ax, bx), max(ay, by));
    let open = (near_v <= far_v) & (far_v > zero) & (near_v < vec4<f32>(best));
    if (!any(open)) {
      continue;
    }
    for (var lane: u32 = 0u; lane < 4u; lane += 1u) {
      if (!open[lane]) {
        continue;
      }
      let first = u32(plate[at + 16u + lane]);
      let count = u32(plate[at + 20u + lane]);
      let end_i = first + count;
      for (var i: u32 = first; i < end_i; i += 1u) {
        let p = packets + i * PACKET;
        let qx = load4(p);
        let qy = load4(p + 4u);
        let lx = load4(p + 8u);
        let ly = load4(p + 12u);
        let kx = load4(p + 16u) - ox;
        let ky = load4(p + 20u) - oy;
        let a = ux * qy - uy * qx;
        let b = ux * ly - uy * lx;
        let k = ux * ky - uy * kx;
        let disc = b * b - 4.0 * a * k;
        let real = disc >= zero;
        if (!any(real)) {
          continue;
        }
        let root = sqrt(max(disc, zero));
        let signed_root = select(root, -root, b < zero);
        let q = -0.5 * (b + signed_root);
        let t1 = select(neg_one, q / a, abs(a) > eps);
        let t2 = select(neg_one, k / q, abs(q) > eps);
        let s1 = ux * ((qx * t1 + lx) * t1 + kx) + uy * ((qy * t1 + ly) * t1 + ky);
        let s2 = ux * ((qx * t2 + lx) * t2 + kx) + uy * ((qy * t2 + ly) * t2 + ky);
        let ok1 = real & (t1 >= low_v) & (t1 <= high_v) & (s1 > graze);
        let ok2 = real & (t2 >= low_v) & (t2 <= high_v) & (s2 > graze);
        let r1 = select(never, s1, ok1);
        let r2 = select(never, s2, ok2);
        let r = min(r1, r2);
        if (!any(r < vec4<f32>(best))) {
          continue;
        }
        for (var j: u32 = 0u; j < 4u; j += 1u) {
          let d = r[j];
          if (d < best) {
            best = d;
            best_at = p;
            best_lane = j;
            who = c * 4u + lane;
            best_t = select(t2[j], t1[j], r1[j] <= r2[j]);
          }
        }
      }
    }
  }
  if (best >= NEVER) {
    return Meet(NEVER, 0.0, 0.0, 0i, 0u);
  }
  let tx = 2.0 * plate[best_at + best_lane] * best_t + plate[best_at + 8u + best_lane];
  let ty = 2.0 * plate[best_at + 4u + best_lane] * best_t + plate[best_at + 12u + best_lane];
  let tlen = max(length(vec2<f32>(tx, ty)), 1.0e-7);
  let side = dx * ty - dy * tx;
  let s = select(-1.0, 1.0, side > 0.0);
  return Meet(best, -s * ty / tlen, s * tx / tlen, select(-1i, 1i, side > 0.0), who);
}
`;

export const VIS_SHADER = `
${CONSTANTS}

@group(0) @binding(0) var<storage, read> plate: array<f32>;
@group(0) @binding(1) var<storage, read_write> vis_buf: array<vec2<f32>>;

${NEAREST_FN}

@compute @workgroup_size(64, 1, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let k = gid.x;
  if (k >= VIS_BINS) {
    return;
  }
  let u = (f32(k) + 0.5) / f32(VIS_BINS);
  let t = plate[AT_FROM] + u * plate[AT_SPAN];
  let kind = plate[AT_LAMP];
  let dx = plate[AT_DX];
  let dy = plate[AT_DY];
  var rx: f32;
  var ry: f32;
  var rdx: f32;
  var rdy: f32;
  if (kind == BULB) {
    let ang = t * PI;
    let s = sin(ang);
    let c = cos(ang);
    rx = plate[AT_X];
    ry = plate[AT_Y];
    rdx = dx * c - dy * s;
    rdy = dy * c + dx * s;
  } else {
    let shift = t * plate[AT_REACH];
    rx = plate[AT_X] - dy * shift;
    ry = plate[AT_Y] + dx * shift;
    rdx = dx;
    rdy = dy;
  }
  let m = nearest(rx, ry, rdx, rdy);
  let housed = plate[AT_WIND] != 0.0;
  if (housed) {
    if (m.turn == 0i) {
      vis_buf[k] = vec2<f32>(0.0, 0.0);
    } else {
      let bodies = u32(plate[AT_BODY]) + PIECE - 1u;
      vis_buf[k] = vec2<f32>(m.far, plate[bodies + m.who * PIECE]);
    }
  } else {
    vis_buf[k] = vec2<f32>(select(m.far, NEVER, m.turn == 0i), 0.0);
  }
}
`;

export const TRACE_SHADER = `
${CONSTANTS}

const PENDING: u32 = 24u;
const SPLIT: u32 = 3u;
const WEAK: f32 = 0.15;
const MOST_HOPS: u32 = 14u;

struct TraceParams {
  first: u32,
  count: u32,
  pad0: u32,
  pad1: u32,
}

struct Ray {
  x: f32,
  y: f32,
  dx: f32,
  dy: f32,
  power: f32,
  flags: u32,
}

struct Seg {
  p0: vec2<f32>,
  p1: vec2<f32>,
  col: vec4<f32>,
}

@group(0) @binding(0) var<uniform> params: TraceParams;
@group(0) @binding(1) var<storage, read> plate: array<f32>;
@group(0) @binding(2) var<storage, read_write> segs: array<Seg>;
@group(0) @binding(3) var<storage, read_write> indirect: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> ray_count: array<atomic<u32>>;

var<workgroup> wg_rays: atomic<u32>;

${NEAREST_FN}

fn pack_meta(bin: i32, wind: i32, hops: u32, tint: u32, first_seg: u32) -> u32 {
  return (u32(bin + 1i) & 255u)
    | ((u32(wind + 128i) & 255u) << 8u)
    | ((hops & 31u) << 16u)
    | ((tint & 15u) << 21u)
    | ((first_seg & 1u) << 25u);
}

fn ray_bin(m: u32) -> i32 {
  return i32(m & 255u) - 1i;
}

fn ray_wind(m: u32) -> i32 {
  return i32((m >> 8u) & 255u) - 128i;
}

fn ray_hops(m: u32) -> u32 {
  return (m >> 16u) & 31u;
}

fn ray_tint(m: u32) -> u32 {
  return (m >> 21u) & 15u;
}

fn ray_first(m: u32) -> u32 {
  return (m >> 25u) & 1u;
}

fn unit(i: u32, step: u32) -> f32 {
  return f32(i * step) / 4294967296.0;
}

fn dome(u: f32) -> f32 {
  return 2.0 * (0.5 - sin(asin(clamp(1.0 - 2.0 * u, -1.0, 1.0)) / 3.0)) - 1.0;
}

fn stir(state: u32) -> u32 {
  let a = state * 747796405u + 2891336453u;
  let b = (a ^ (a >> 15u)) * 2246822519u;
  return b ^ (b >> 13u);
}

fn chance(state: u32) -> f32 {
  return f32(state >> 8u) / 16777216.0;
}

fn survive(power: f32, dice: u32) -> f32 {
  if (power >= WEAK) {
    return power;
  }
  return select(0.0, WEAK, chance(dice) * WEAK < power);
}

fn mirror(cos_i: f32, from_n: f32, to_n: f32) -> vec2<f32> {
  let eta = from_n / to_n;
  let sin2 = eta * eta * max(1.0 - cos_i * cos_i, 0.0);
  if (sin2 >= 1.0) {
    return vec2<f32>(1.0, 0.0);
  }
  let cos_t = sqrt(max(1.0 - sin2, 0.0));
  let s = (from_n * cos_i - to_n * cos_t) / (from_n * cos_i + to_n * cos_t);
  let p = (from_n * cos_t - to_n * cos_i) / (from_n * cos_t + to_n * cos_i);
  return vec2<f32>((s * s + p * p) * 0.5, cos_t);
}

fn emit_ray(id: u32, local_idx: u32, count: u32) -> Ray {
  let u = fract((f32(local_idx) + unit(id, 2654435769u)) / f32(count));
  let dx = plate[AT_DX];
  let dy = plate[AT_DY];
  let kind = plate[AT_LAMP];
  let wind = i32(plate[AT_WIND]);
  let t = select(plate[AT_FROM] + u * plate[AT_SPAN], dome(u), kind == BEAM);
  let flags = pack_meta(-1i, wind, 0u, 0u, 1u);
  if (kind == BULB) {
    let ang = t * PI;
    let s = sin(ang);
    let c = cos(ang);
    return Ray(plate[AT_X], plate[AT_Y], dx * c - dy * s, dy * c + dx * s, 1.0, flags);
  }
  let shift = t * plate[AT_REACH];
  return Ray(plate[AT_X] - dy * shift, plate[AT_Y] + dx * shift, dx, dy, 1.0, flags);
}

fn push_seg(p0: vec2<f32>, p1: vec2<f32>, col: vec4<f32>) {
  if (atomicLoad(&indirect[1]) >= MAX_SEGS) {
    return;
  }
  let idx = atomicAdd(&indirect[1], 1u);
  if (idx < MAX_SEGS) {
    segs[idx] = Seg(p0, p1, col);
  }
}

fn stroke(w: u32, h: u32, x0: f32, y0: f32, x1: f32, y1: f32, ink: vec4<f32>) {
  if (all(ink == vec4<f32>(0.0))) {
    return;
  }
  let vx = x1 - x0;
  let vy = y1 - y0;
  let fw = f32(w);
  let fh = f32(h);
  var t0: f32 = 0.0;
  var t1: f32 = 1.0;

  if (abs(vx) < 1.0e-9) {
    if (x0 < 0.0 || x0 > fw) {
      return;
    }
  } else {
    let inv_x = 1.0 / vx;
    let tx0 = (0.0 - x0) * inv_x;
    let tx1 = (fw - x0) * inv_x;
    t0 = max(t0, min(tx0, tx1));
    t1 = min(t1, max(tx0, tx1));
  }

  if (abs(vy) < 1.0e-9) {
    if (y0 < 0.0 || y0 > fh) {
      return;
    }
  } else {
    let inv_y = 1.0 / vy;
    let ty0 = (0.0 - y0) * inv_y;
    let ty1 = (fh - y0) * inv_y;
    t0 = max(t0, min(ty0, ty1));
    t1 = min(t1, max(ty0, ty1));
  }

  if (t1 <= t0) {
    return;
  }

  let cx0 = x0 + vx * t0;
  let cy0 = y0 + vy * t0;
  let cx1 = x0 + vx * t1;
  let cy1 = y0 + vy * t1;
  let dx = abs(cx1 - cx0);
  let dy = abs(cy1 - cy0);
  let major = max(dx, dy);
  let seg_len = length(vec2<f32>(dx, dy));
  if (seg_len < 1.0e-5) {
    return;
  }
  if (major < 1.0) {
    let mx = (cx0 + cx1) * 0.5;
    let my = (cy0 + cy1) * 0.5;
    push_seg(vec2<f32>(mx - 0.5, my), vec2<f32>(mx + 0.5, my), ink * seg_len);
  } else {
    push_seg(vec2<f32>(cx0, cy0), vec2<f32>(cx1, cy1), ink * (seg_len / major));
  }
}

fn dot_splat(w: u32, h: u32, x: f32, y: f32, ink: vec4<f32>) {
  if (all(ink == vec4<f32>(0.0))) {
    return;
  }
  if (x >= 0.0 && y >= 0.0 && x < f32(w) && y < f32(h)) {
    push_seg(vec2<f32>(x - 0.5, y), vec2<f32>(x + 0.5, y), ink);
  }
}

@compute @workgroup_size(64, 1, 1)
fn main(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
) {
  var local_rays: u32 = 0u;
  if (gid.x < params.count) {
    let strength = plate[AT_SPAN] * 0.5;
    let w = u32(plate[AT_WIDTH]);
    let h = u32(plate[AT_HEIGHT]);
    let edge = (plate[AT_WIDTH] + plate[AT_HEIGHT]) * 3.0;
    let middle = plate[HEAD + (BINS / 2u) * 4u + 3u];
    let dyed = plate[AT_DYED] > 0.0;
    let bodies = u32(plate[AT_BODY]) + PIECE - 1u;
    let dim = plate[AT_DIM];
    let housed = plate[AT_WIND] != 0.0;
    let direct = vec4<f32>(0.0, 0.0, 0.0, 1.0);
    let colour = vec4<f32>(dim, dim, dim, 0.0);

    let id = params.first + gid.x;
    var dice = stir(id);
    var pile: array<Ray, 24>;
    pile[0] = emit_ray(id, gid.x, params.count);
    var depth: u32 = 1u;

    while (depth > 0u) {
      depth -= 1u;
      var r = pile[depth];
      let rbin = ray_bin(r.flags);
      let rwind = ray_wind(r.flags);
      let rhops = ray_hops(r.flags);
      let rtint = ray_tint(r.flags);
      let rfirst = ray_first(r.flags);
      let m = nearest(r.x, r.y, r.dx, r.dy);
      local_rays += 1u;
      let lost = m.turn == 0i;
      if (lost && rwind != 0i) {
        continue;
      }
      let far = select(m.far, edge, lost);
      let hx = r.x + r.dx * far;
      let hy = r.y + r.dy * far;
      let inside = rwind != 0i;
      var tint_col: vec4<f32>;
      if (rbin >= 0i) {
        let hue = load4(HEAD + u32(rbin) * 4u) * colour;
        tint_col = select(hue, hue + direct, housed && rhops == 1u && !inside);
      } else if (rhops == 0u && !inside) {
        tint_col = direct;
      } else if (dyed && inside && !lost) {
        let dt = u32(plate[bodies + m.who * PIECE]);
        tint_col = load4(DYES + dt * 4u) * colour;
      } else {
        tint_col = colour;
      }
      var power = select(r.power * strength, r.power * GLOW * strength, inside);
      if (dyed && inside && rbin >= 0i) {
        let depth_in = min(plate[LOSS + rtint * BINS + u32(rbin)] * far, 24.0);
        let left = exp(-depth_in);
        if (depth_in > 0.001) {
          power *= (1.0 - left) / depth_in;
        }
        r.power *= left;
      }
      if (rfirst == 0u) {
        stroke(w, h, r.x, r.y, hx, hy, tint_col * power);
      }
      if (lost || depth + SPLIT + 1u >= PENDING) {
        continue;
      }
      let nwind = rwind + m.turn;
      if (inside == (nwind != 0i)) {
        pile[depth] = Ray(hx, hy, r.dx, r.dy, r.power, pack_meta(rbin, nwind, rhops, rtint, 0u));
        depth += 1u;
        continue;
      }
      let mark = select(colour, tint_col, rbin >= 0i);
      dot_splat(w, h, hx, hy, mark * (r.power * GLINT * strength));
      if (rhops >= MOST_HOPS) {
        continue;
      }
      let ntint = select(rtint, u32(plate[bodies + m.who * PIECE]), dyed && (!inside || rbin < 0i));
      let cos_i = -(r.dx * m.nx + r.dy * m.ny);
      let bdx = r.dx + 2.0 * cos_i * m.nx;
      let bdy = r.dy + 2.0 * cos_i * m.ny;
      if (rbin < 0i) {
        let from_n = select(1.0, middle, inside);
        let to_n = select(middle, 1.0, inside);
        let mir = mirror(cos_i, from_n, to_n);
        dice = stir(dice);
        let kept = survive(r.power * mir.x, dice);
        if (kept > 0.0) {
          pile[depth] = Ray(hx, hy, bdx, bdy, kept, pack_meta(rbin, rwind, rhops + 1u, rtint, 0u));
          depth += 1u;
        }
        if (mir.x >= 1.0) {
          continue;
        }
        let jitter = unit(id, 3242174889u);
        let share = r.power / f32(SPLIT);
        for (var k: u32 = 0u; k < SPLIT; k += 1u) {
          let sbin = min(u32(((f32(k) + jitter) / f32(SPLIT)) * f32(BINS)), BINS - 1u);
          let idx_n = plate[HEAD + sbin * 4u + 3u];
          let a_n = select(1.0, idx_n, inside);
          let b_n = select(idx_n, 1.0, inside);
          let smir = mirror(cos_i, a_n, b_n);
          if (smir.x >= 1.0) {
            continue;
          }
          let left = select(1.0, exp(-min(plate[LOSS + ntint * BINS + sbin] * far, 24.0)), dyed && inside);
          let eta = a_n / b_n;
          let bend = eta * cos_i - smir.y;
          pile[depth] = Ray(
            hx,
            hy,
            eta * r.dx + bend * m.nx,
            eta * r.dy + bend * m.ny,
            share * (1.0 - smir.x) * left,
            pack_meta(i32(sbin), nwind, rhops + 1u, ntint, 0u),
          );
          depth += 1u;
        }
        continue;
      }
      let idx_n = plate[HEAD + u32(rbin) * 4u + 3u];
      let a_n = select(1.0, idx_n, inside);
      let b_n = select(idx_n, 1.0, inside);
      let smir = mirror(cos_i, a_n, b_n);
      dice = stir(dice);
      let kept = survive(r.power * smir.x, dice);
      if (kept > 0.0) {
        pile[depth] = Ray(hx, hy, bdx, bdy, kept, pack_meta(rbin, rwind, rhops + 1u, rtint, 0u));
        depth += 1u;
      }
      if (smir.x >= 1.0) {
        continue;
      }
      dice = stir(dice);
      let through = survive(r.power * (1.0 - smir.x), dice);
      if (through > 0.0) {
        let eta = a_n / b_n;
        let bend = eta * cos_i - smir.y;
        pile[depth] = Ray(
          hx,
          hy,
          eta * r.dx + bend * m.nx,
          eta * r.dy + bend * m.ny,
          through,
          pack_meta(rbin, nwind, rhops + 1u, ntint, 0u),
        );
        depth += 1u;
      }
    }
  }
  if (lid.x == 0u) {
    atomicStore(&wg_rays, 0u);
  }
  workgroupBarrier();
  if (local_rays > 0u) {
    atomicAdd(&wg_rays, local_rays);
  }
  workgroupBarrier();
  if (lid.x == 0u) {
    let total = atomicLoad(&wg_rays);
    if (total > 0u) {
      atomicAdd(&ray_count[0], total);
    }
  }
}
`;

export const RASTER_SHADER = `
const MAX_SEGS: u32 = ${MAX_SEGS}u;

struct RasterParams {
  w: f32,
  h: f32,
  scale: f32,
  pad: f32,
}

struct Seg {
  p0: vec2<f32>,
  p1: vec2<f32>,
  col: vec4<f32>,
}

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) @interpolate(flat) col: vec4<f32>,
}

@group(0) @binding(0) var<uniform> u: RasterParams;
@group(0) @binding(1) var<storage, read> segs: array<Seg>;

@vertex
fn vs_main(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> VsOut {
  if (iid >= MAX_SEGS) {
    return VsOut(vec4<f32>(2.0, 2.0, 0.0, 1.0), vec4<f32>(0.0));
  }
  let s = segs[iid];
  let p = select(s.p0, s.p1, vid == 1u);
  let ndc = vec2<f32>(
    (p.x + 0.5) / u.w * 2.0 - 1.0,
    1.0 - (p.y + 0.5) / u.h * 2.0,
  );
  return VsOut(vec4<f32>(ndc, 0.0, 1.0), s.col * u.scale);
}

@fragment
fn fs_main(@location(0) @interpolate(flat) col: vec4<f32>) -> @location(0) vec4<f32> {
  return col;
}
`;

export const MERGE_SHADER = `
${CONSTANTS}

struct MergeParams {
  decay: f32,
  direct_shots: f32,
  inv_scale: f32,
  pad0: u32,
}

@group(0) @binding(0) var<uniform> params: MergeParams;
@group(0) @binding(1) var<storage, read> plate: array<f32>;
@group(0) @binding(2) var<storage, read> vis_buf: array<vec2<f32>>;
@group(0) @binding(3) var raster_tex: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> film: array<vec4<f32>>;

@compute @workgroup_size(16, 16, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let w = u32(plate[AT_WIDTH]);
  let h = u32(plate[AT_HEIGHT]);
  let fx = gid.x;
  let fy = gid.y;
  if (fx >= w || fy >= h) {
    return;
  }
  let idx = fy * w + fx;
  var splat = vec4<f32>(0.0);
  if (params.inv_scale > 0.0) {
    splat = textureLoad(raster_tex, vec2<i32>(i32(fx), i32(fy)), 0) * params.inv_scale;
  }

  var direct_light = vec4<f32>(0.0);
  if (params.direct_shots > 0.0) {
    let kind = plate[AT_LAMP];
    let dx = plate[AT_DX];
    let dy = plate[AT_DY];
    let vx = f32(fx) - plate[AT_X];
    let vy = f32(fy) - plate[AT_Y];
    let along = vx * dx + vy * dy;
    let aside = vy * dx - vx * dy;
    let from_v = plate[AT_FROM];
    let span = plate[AT_SPAN];
    let reach = plate[AT_REACH];
    let housed = plate[AT_WIND] != 0.0;
    let dyed = plate[AT_DYED] > 0.0;
    let dim = plate[AT_DIM];

    if (kind == BULB) {
      if (span > 1.0e-7) {
        let r = length(vec2<f32>(vx, vy));
        let denom = max(r, 1.0);
        let base_t = atan2(aside, along) / PI;
        let dt_scale = 1.0 / (denom * PI);
        let full_circle = span >= 1.999;
        var acc = vec4<f32>(0.0);
        for (var si: u32 = 0u; si < 4u; si += 1u) {
          let s = (f32(si) - 1.5) * 0.25;
          let ts = base_t + s * dt_scale;
          let delta = ts - from_v;
          let wrapped = delta - 2.0 * floor(delta * 0.5);
          let u_s = wrapped / span;
          if (full_circle || (u_s >= 0.0 && u_s < 1.0)) {
            let bin = min(u32(floor(clamp(u_s, 0.0, 0.999999) * f32(VIS_BINS))), VIS_BINS - 1u);
            let v = vis_buf[bin];
            if (!housed) {
              if (r <= v.x) {
                acc.w += 0.25;
              }
            } else if (v.x > 0.0 && r <= v.x) {
              if (dyed) {
                let db = DYES + u32(v.y) * 4u;
                acc.x += 0.25 * plate[db] * dim;
                acc.y += 0.25 * plate[db + 1u] * dim;
                acc.z += 0.25 * plate[db + 2u] * dim;
              } else {
                acc.x += 0.25 * dim;
                acc.y += 0.25 * dim;
                acc.z += 0.25 * dim;
              }
            }
          }
        }
        if (!housed) {
          direct_light.w = acc.w * params.direct_shots / (TAU * denom);
        } else {
          direct_light = vec4<f32>(acc.xyz * (GLOW * params.direct_shots / (TAU * denom)), 0.0);
        }
      }
    } else if (kind == WINDOW) {
      if (along >= 0.0 && span > 1.0e-7 && reach > 1.0e-7) {
        var lit: f32 = 0.0;
        for (var si: u32 = 0u; si < 4u; si += 1u) {
          let s = (f32(si) - 1.5) * 0.25;
          let t_s = (aside + s) / reach;
          let u_s = (t_s - from_v) / span;
          if (u_s >= 0.0 && u_s < 1.0) {
            let bin = min(u32(floor(u_s * f32(VIS_BINS))), VIS_BINS - 1u);
            if (along <= vis_buf[bin].x) {
              lit += 0.25;
            }
          }
        }
        direct_light.w = lit * params.direct_shots / (reach * 2.0);
      }
    } else {
      if (along >= 0.0 && reach > 1.0e-7) {
        var lit: f32 = 0.0;
        for (var si: u32 = 0u; si < 4u; si += 1u) {
          let s = (f32(si) - 1.5) * 0.25;
          let t_s = (aside + s) / reach;
          if (abs(t_s) < 1.0) {
            let u_s = (t_s + 1.0) * 0.5;
            let bin = min(u32(floor(u_s * f32(VIS_BINS))), VIS_BINS - 1u);
            if (along <= vis_buf[bin].x) {
              lit += 0.25 * 0.75 * (1.0 - t_s * t_s);
            }
          }
        }
        direct_light.w = lit * params.direct_shots / reach;
      }
    }
  }

  film[idx] = film[idx] * params.decay + splat + direct_light;
}
`;

export const THIN_SHADER = `
struct ThinParams {
  src_w: u32,
  src_h: u32,
  dst_w: u32,
  dst_h: u32,
}

@group(0) @binding(0) var<uniform> params: ThinParams;
@group(0) @binding(1) var<storage, read> src: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> dst: array<vec4<f32>>;

fn col_tap(r0: u32, r1: u32, r2: u32, r3: u32, cx: u32) -> vec4<f32> {
  let near_v = src[r1 + cx] + src[r2 + cx];
  let far_v = src[r0 + cx] + src[r3 + cx];
  return near_v * 0.375 + far_v * 0.125;
}

@compute @workgroup_size(16, 16, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let x = gid.x;
  let y = gid.y;
  if (x >= params.dst_w || y >= params.dst_h) {
    return;
  }
  let sw = params.src_w;
  let sh = params.src_h;
  let by = min(y * 2u, sh - 1u);
  let r0 = select(0u, by - 1u, by > 0u) * sw;
  let r1 = by * sw;
  let r2 = min(by + 1u, sh - 1u) * sw;
  let r3 = min(by + 2u, sh - 1u) * sw;

  let bx = min(x * 2u, sw - 1u);
  let x0 = select(0u, bx - 1u, bx > 0u);
  let x1 = bx;
  let x2 = min(bx + 1u, sw - 1u);
  let x3 = min(bx + 2u, sw - 1u);

  let c0 = col_tap(r0, r1, r2, r3, x0);
  let c1 = col_tap(r0, r1, r2, r3, x1);
  let c2 = col_tap(r0, r1, r2, r3, x2);
  let c3 = col_tap(r0, r1, r2, r3, x3);

  dst[y * params.dst_w + x] = (c1 + c2) * 0.375 + (c0 + c3) * 0.125;
}
`;

export const RESTORE_SHADER = `
${CONSTANTS}

const SPECK: f32 = 1.0e-9;

struct RestoreParams {
  fine_w: u32,
  fine_h: u32,
  coarse_w: u32,
  coarse_h: u32,
  level: u32,
  ink: f32,
  pad0: u32,
  pad1: u32,
}

@group(0) @binding(0) var<uniform> params: RestoreParams;
@group(0) @binding(1) var<storage, read> plate: array<f32>;
@group(0) @binding(2) var<storage, read> fine_in: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> rough_in: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> calm_in: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read_write> dst: array<vec4<f32>>;

fn calm_of(level: u32) -> f32 {
  switch (level) {
    case 0u: { return 4.0; }
    case 1u: { return 2.5; }
    case 2u: { return 1.8; }
    case 3u: { return 1.4; }
    default: { return 1.0; }
  }
}

fn neighbour(v: u32, lim: u32) -> u32 {
  if ((v & 1u) == 1u) {
    return min((v >> 1u) + 1u, lim - 1u);
  }
  if (v > 0u) {
    return (v >> 1u) - 1u;
  }
  return 0u;
}

fn together(c: vec4<f32>) -> vec4<f32> {
  let s = c.x + c.y + c.z;
  return vec4<f32>(s, s, s, c.w);
}

@compute @workgroup_size(16, 16, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let x = gid.x;
  let y = gid.y;
  if (x >= params.fine_w || y >= params.fine_h) {
    return;
  }
  let cw = params.coarse_w;
  let ch = params.coarse_h;
  let xn = x >> 1u;
  let xf = neighbour(x, cw);
  let yn = y >> 1u;
  let yf = neighbour(y, ch);

  let rn = yn * cw;
  let rf = yf * cw;
  let rough_here = rough_in[rn + xn] * 0.75 + rough_in[rf + xn] * 0.25;
  let rough_side = rough_in[rn + xf] * 0.75 + rough_in[rf + xf] * 0.25;
  let flat = rough_here * 0.75 + rough_side * 0.25;

  let calm_here = calm_in[rn + xn] * 0.75 + calm_in[rf + xn] * 0.25;
  let calm_side = calm_in[rn + xf] * 0.75 + calm_in[rf + xf] * 0.25;
  let calm_v = calm_here * 0.75 + calm_side * 0.25;

  let idx = y * params.fine_w + x;
  let seen = fine_in[idx];
  let unit = vec4<f32>(1.0 / max(params.ink, 1.0e-12));
  let ray = calm_of(params.level) * plate[AT_SPAN] * 0.5 / f32(1u << params.level);
  let dim = plate[AT_DIM];
  let doubt = vec4<f32>(ray * dim, ray * dim, ray * dim, ray);

  let detail = seen - flat;
  let step_v = detail * unit;
  let real = together(step_v * step_v);
  let keep = max(real - together(flat * unit) * doubt, vec4<f32>(0.0)) / (real + vec4<f32>(SPECK));
  dst[idx] = max(calm_v + detail * keep, vec4<f32>(0.0));
}
`;

const DEVELOP_COMMON = `
${CONSTANTS}

struct DevelopParams {
  weight: f32,
  ripe: f32,
  night: u32,
  pad0: u32,
}

struct Seen {
  sum: vec3<f32>,
  straight: f32,
  open: f32,
}

@group(0) @binding(0) var<uniform> params: DevelopParams;
@group(0) @binding(1) var<storage, read> plate: array<f32>;
@group(0) @binding(2) var<storage, read> relief: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> smooth_in: array<vec4<f32>>;

fn gamma_v(x: vec3<f32>) -> vec3<f32> {
  let cx = max(x, vec3<f32>(0.0));
  let s1 = sqrt(cx);
  let s2 = sqrt(s1);
  let s3 = sqrt(s2);
  return s1 * 0.662002687 + s2 * 0.684122060 - s3 * 0.323583601 - cx * 0.0225411470;
}

fn settle(x: vec3<f32>) -> vec3<f32> {
  let a = vec3<f32>(1.0) + x * 0.125;
  let b = a * a;
  let c = b * b;
  return vec3<f32>(1.0) - vec3<f32>(1.0) / (c * c);
}

fn grain_v(x: u32, y: u32) -> f32 {
  return fract(52.9829189 * fract(0.06711056 * f32(x) + 0.00583715 * f32(y))) - 0.5;
}

fn vivid(c: vec4<f32>, amount: f32) -> vec4<f32> {
  let g = c.x * 0.30 + c.y * 0.55 + c.z * 0.15;
  let rgb = max(vec3<f32>(g) + (c.xyz - vec3<f32>(g)) * amount, vec3<f32>(0.0));
  return vec4<f32>(rgb, c.w);
}

fn toe(x: vec3<f32>, depth: f32) -> vec3<f32> {
  return (x * x) / (x + vec3<f32>(depth));
}

fn dark(sum: vec3<f32>, straight: f32) -> vec3<f32> {
  return settle(toe(sum * 1.25 + vec3<f32>(straight), 2.0));
}

fn whitest(lit: vec3<f32>) -> vec3<f32> {
  return lit / max(max(lit.x, lit.y), max(lit.z, 1.0));
}

fn light_col(sum: vec3<f32>, straight: f32, open: f32) -> vec3<f32> {
  return whitest((vec3<f32>(0.42 + straight) + sum) / (0.42 + open));
}

fn pale(sum: vec3<f32>, straight: f32) -> vec3<f32> {
  let power = sum.x + sum.y + sum.z + straight * 3.0;
  return whitest(vec3<f32>(1.0) + sum * 3.2) * (1.0 - 0.13 * power / (power + 1.2));
}

fn body_dark(sum: vec3<f32>, seen: vec3<f32>, facing: f32, tilt: f32) -> vec3<f32> {
  let base = settle(toe(sum * 0.34 + seen * 0.60, 2.4));
  let glare = max(facing, 0.0);
  let shine = glare * glare * glare * glare;
  let rim = tilt * tilt * tilt;
  return base + (shine * 0.42 + rim * 0.022 + 0.003) * (vec3<f32>(1.0) - base);
}

fn body_light(base: vec3<f32>, facing: f32, tilt: f32) -> vec3<f32> {
  let glare = max(facing, 0.0);
  let shade = max(-facing, 0.0);
  return base * (0.90 - tilt * 0.16 - shade * shade * 0.34) + vec3<f32>(glare * glare * glare * 0.30);
}

fn peek_smooth(w: u32, h: u32, x: f32, y: f32) -> vec4<f32> {
  let cx = clamp(x, 0.0, max(f32(w) - 2.0, 0.0));
  let cy = clamp(y, 0.0, max(f32(h) - 2.0, 0.0));
  let fx = floor(cx);
  let fy = floor(cy);
  let ix = u32(fx);
  let iy = u32(fy);
  let ix1 = min(ix + 1u, w - 1u);
  let iy1 = min(iy + 1u, h - 1u);
  let u = cx - fx;
  let v = cy - fy;
  let a = smooth_in[iy * w + ix];
  let b = smooth_in[iy * w + ix1];
  let c = smooth_in[iy1 * w + ix];
  let d = smooth_in[iy1 * w + ix1];
  let top = a + (b - a) * u;
  let bot = c + (d - c) * u;
  return top + (bot - top) * v;
}

fn peek_relief(tile: u32, w: u32, h: u32, x: f32, y: f32) -> vec4<f32> {
  let cx = clamp(x, 0.0, max(f32(w) - 2.0, 0.0));
  let cy = clamp(y, 0.0, max(f32(h) - 2.0, 0.0));
  let fx = floor(cx);
  let fy = floor(cy);
  let ix = u32(fx);
  let iy = u32(fy);
  let ix1 = min(ix + 1u, w - 1u);
  let iy1 = min(iy + 1u, h - 1u);
  let u = cx - fx;
  let v = cy - fy;
  let a = relief[tile + iy * w + ix];
  let b = relief[tile + iy * w + ix1];
  let c = relief[tile + iy1 * w + ix];
  let d = relief[tile + iy1 * w + ix1];
  let top = a + (b - a) * u;
  let bot = c + (d - c) * u;
  return top + (bot - top) * v;
}

fn develop_pixel(x: u32, y: u32, w: u32, h: u32) -> vec3<u32> {
  let night = params.night != 0u;
  let dyed = plate[AT_DYED] > 0.0;
  let kind = plate[AT_LAMP];
  let bulb = kind == BULB;
  let beam = kind == BEAM;
  let whole = plate[AT_GAIN];
  let gain = whole / max(params.weight, 1.0e-6);
  let lift = select(1.0, 1.9, dyed && night);
  let ripe = params.ripe;
  let depth = select(select(0.8 + 0.65 * ripe, 1.75 + 0.95 * ripe, night), 1.0 + 0.25 * ripe, dyed);
  let shown = select(select(0.8, 0.085, bulb), 0.0, kind == WINDOW);
  let round_v = whole / TAU;
  let soft = plate[AT_SOFT];
  let near_r = plate[AT_NEAR];
  let near_sq = near_r * near_r;
  let close = 1.15 / max(near_sq, 1.0);
  let flat_v = select(0.0, whole / (plate[AT_REACH] * 2.0), kind == WINDOW);
  let vx = plate[AT_X];
  let vy = plate[AT_Y];
  let vdx = plate[AT_DX];
  let vdy = plate[AT_DY];
  let e0 = plate[AT_EDGES];
  let e1 = plate[AT_EDGES + 1u];
  let e2 = plate[AT_EDGES + 2u] - 1.5;
  let e3 = plate[AT_EDGES + 3u];
  let e4 = plate[AT_EDGES + 4u];
  let e5 = plate[AT_EDGES + 5u] - 1.5;

  let px = f32(x) + PAD;
  let py = f32(y) + PAD;
  let at = (y + PAD_U) * w + (x + PAD_U);
  let raw_here = vivid(smooth_in[at] * gain, depth);
  let lx = vx - px;
  let ly = vy - py;
  let dist2 = lx * lx + ly * ly;
  let clear_v = select(flat_v, round_v / max(sqrt(dist2), 1.0), bulb);
  let aimed = beam || (e0 * px + e1 * py + e2 > 0.0 && e3 * px + e4 * py + e5 > 0.0);
  let near_mix = clamp((near_sq - dist2) * close, 0.0, 1.0);
  let here = Seen(
    raw_here.xyz,
    select(clear_v, raw_here.w + (clear_v - raw_here.w) * near_mix, aimed),
    clear_v * soft,
  );

  var wall_shade: vec3<f32>;
  if (night) {
    wall_shade = dark(here.sum * lift, here.straight * shown);
  } else if (beam) {
    wall_shade = pale(here.sum, here.straight);
  } else {
    wall_shade = light_col(here.sum, here.straight, here.open);
  }

  var shade = wall_shade;
  let throw_d = plate[AT_EM] * 0.13;
  let count = u32(plate[AT_PIECES]);
  let body_base = u32(plate[AT_BODY]);

  for (var i: u32 = 0u; i < count; i += 1u) {
    let p = body_base + i * PIECE;
    let x0 = plate[p + 24u];
    let y0 = plate[p + 25u];
    let x1 = plate[p + 26u];
    let y1 = plate[p + 27u];
    if (px < x0 - 1.0 || px >= x1 + 3.0 || py < y0 - 1.0 || py >= y1 + 3.0) {
      continue;
    }
    let kx = plate[p];
    let ky = plate[p + 1u];
    let kcos = plate[p + 22u];
    let ksin = plate[p + 23u];
    let tw = plate[p + 16u];
    let th = plate[p + 17u];
    let tx = plate[p + 18u];
    let ty = plate[p + 19u];
    let u = (px - kx) * kcos + (py - ky) * ksin - tx;
    let t = (py - ky) * kcos - (px - kx) * ksin - ty;
    if (u < 0.0 || t < 0.0 || u > tw - 1.0 || t > th - 1.0) {
      continue;
    }
    let tile = u32(plate[p + 15u]) >> 2u;
    let r = peek_relief(tile, u32(tw), u32(th), u, t);
    let cover = min(0.5 - r.x, 1.0);
    if (cover <= 0.0) {
      continue;
    }
    let nx = r.y * kcos - r.z * ksin;
    let ny = r.y * ksin + r.z * kcos;
    let tilt = r.w;
    let seen = vivid(peek_smooth(w, h, px - nx * throw_d * tilt, py - ny * throw_d * tilt) * gain, depth).xyz;
    let facing = select(-(nx * vdx + ny * vdy), (nx * lx + ny * ly) / max(sqrt(dist2), 1.0), bulb);
    let dye_base = DYES + u32(plate[p + 35u]) * 4u;
    let dye = vec3<f32>(plate[dye_base], plate[dye_base + 1u], plate[dye_base + 2u]);
    var glass: vec3<f32>;
    if (night) {
      glass = body_dark(here.sum * lift, seen * dye * lift, facing, tilt);
    } else {
      let bg = select(
        light_col(here.sum * 0.35 + seen * 0.65, here.straight, here.open),
        pale(here.sum * 0.35 + seen * 0.9, 0.0),
        beam,
      );
      glass = body_light(bg * dye, facing, tilt);
    }
    shade = select(wall_shade + (glass - wall_shade) * cover, glass, cover >= 1.0);
  }

  let g = grain_v(x, y);
  let v = clamp(gamma_v(shade) * 255.0 + vec3<f32>(0.5 + g), vec3<f32>(0.0), vec3<f32>(255.0));
  return vec3<u32>(v);
}
`;

export const DEVELOP_TEX_SHADER = `
${DEVELOP_COMMON}

@group(0) @binding(4) var out_tex: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(16, 16, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let w = u32(plate[AT_WIDTH]);
  let h = u32(plate[AT_HEIGHT]);
  if (w <= PAD_U * 2u || h <= PAD_U * 2u) {
    return;
  }
  let wide = w - PAD_U * 2u;
  let tall = h - PAD_U * 2u;
  let x = gid.x;
  let y = gid.y;
  if (x >= wide || y >= tall) {
    return;
  }
  let c = develop_pixel(x, y, w, h);
  textureStore(out_tex, vec2<u32>(x, y), vec4<f32>(f32(c.x) / 255.0, f32(c.y) / 255.0, f32(c.z) / 255.0, 1.0));
}
`;

export const DEVELOP_BUF_SHADER = `
${DEVELOP_COMMON}

@group(0) @binding(4) var<storage, read_write> out_buf: array<u32>;

@compute @workgroup_size(16, 16, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let w = u32(plate[AT_WIDTH]);
  let h = u32(plate[AT_HEIGHT]);
  if (w <= PAD_U * 2u || h <= PAD_U * 2u) {
    return;
  }
  let wide = w - PAD_U * 2u;
  let tall = h - PAD_U * 2u;
  let x = gid.x;
  let y = gid.y;
  if (x >= wide || y >= tall) {
    return;
  }
  let c = develop_pixel(x, y, w, h);
  out_buf[y * wide + x] = c.x | (c.y << 8u) | (c.z << 16u) | 0xff000000u;
}
`;

export const BLIT_SHADER = `
@group(0) @binding(0) var src_tex: texture_2d<f32>;

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4<f32> {
  let x = f32((vi & 1u) << 2u) - 1.0;
  let y = f32((vi & 2u) << 1u) - 1.0;
  return vec4<f32>(x, y, 0.0, 1.0);
}

@fragment
fn fs_main(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
  return textureLoad(src_tex, vec2<i32>(i32(pos.x), i32(pos.y)), 0);
}
`;

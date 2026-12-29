import {
  BLIT_SHADER,
  DEVELOP_BUF_SHADER,
  DEVELOP_TEX_SHADER,
  MAX_SEGS,
  MERGE_SHADER,
  RASTER_SHADER,
  RESTORE_SHADER,
  THIN_SHADER,
  TRACE_SHADER,
  VIS_BINS,
  VIS_SHADER,
} from './shaders';

export interface SubstepParams {
  plate: Float32Array;
  plateLength: number;
  first: number;
  shots: number;
  decay: number;
}

export interface DevelopParams {
  weight: number;
  ink: number;
  ripe: number;
  night: boolean;
}

const PAD = 2;
const LEVELS = 5;
const PLATE_SLOTS = 4;
const MAX_CHUNK = 32768;
const MAX_CHUNKS = 64;
const INITIAL_PLATE_BYTES = 1 << 20;
const MAX_LIMIT_BYTES = 512 * 1024 * 1024;

interface SheetLevel {
  w: number;
  h: number;
  rough: GPUBuffer;
  calm: GPUBuffer;
}

interface Pipelines {
  vis: GPUComputePipeline;
  trace: GPUComputePipeline;
  raster: GPURenderPipeline;
  merge: GPUComputePipeline;
  thin: GPUComputePipeline;
  restore: GPUComputePipeline;
  developTex: GPUComputePipeline;
  developBuf: GPUComputePipeline;
  blit: GPURenderPipeline;
  traceLayout: GPUBindGroupLayout;
  mergeLayout: GPUBindGroupLayout;
}

function alignUp(value: number, align: number): number {
  return Math.ceil(value / align) * align;
}

function buildPipelines(device: GPUDevice, format: GPUTextureFormat, rasterFormat: GPUTextureFormat): Pipelines {
  const traceLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform', hasDynamicOffset: true } },
      { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
    ],
  });
  const mergeLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform', hasDynamicOffset: true } },
      { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'unfilterable-float', viewDimension: '2d' } },
      { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
    ],
  });

  const vis = device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code: VIS_SHADER }), entryPoint: 'main' },
  });
  const trace = device.createComputePipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [traceLayout] }),
    compute: { module: device.createShaderModule({ code: TRACE_SHADER }), entryPoint: 'main' },
  });
  const rasterMod = device.createShaderModule({ code: RASTER_SHADER });
  const raster = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: rasterMod, entryPoint: 'vs_main' },
    fragment: {
      module: rasterMod,
      entryPoint: 'fs_main',
      targets: [
        {
          format: rasterFormat,
          blend: {
            color: { operation: 'add', srcFactor: 'one', dstFactor: 'one' },
            alpha: { operation: 'add', srcFactor: 'one', dstFactor: 'one' },
          },
        },
      ],
    },
    primitive: { topology: 'line-list' },
  });
  const merge = device.createComputePipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [mergeLayout] }),
    compute: { module: device.createShaderModule({ code: MERGE_SHADER }), entryPoint: 'main' },
  });
  const thin = device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code: THIN_SHADER }), entryPoint: 'main' },
  });
  const restore = device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code: RESTORE_SHADER }), entryPoint: 'main' },
  });
  const developTex = device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code: DEVELOP_TEX_SHADER }), entryPoint: 'main' },
  });
  const developBuf = device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code: DEVELOP_BUF_SHADER }), entryPoint: 'main' },
  });
  const blitMod = device.createShaderModule({ code: BLIT_SHADER });
  const blit = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: blitMod, entryPoint: 'vs_main' },
    fragment: { module: blitMod, entryPoint: 'fs_main', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });

  return { vis, trace, raster, merge, thin, restore, developTex, developBuf, blit, traceLayout, mergeLayout };
}

export class GpuRenderer {
  readonly lost: Promise<string>;
  readonly maxBufferBytes: number;

  private readonly device: GPUDevice;
  private readonly canvas: OffscreenCanvas;
  private readonly ctx: GPUCanvasContext;
  private readonly format: GPUTextureFormat;
  private readonly rasterFormat: GPUTextureFormat;
  private readonly rasterScale: number;
  private readonly invRasterScale: number;
  private readonly pipes: Pipelines;
  private readonly uniformStride: number;

  private readonly visBuf: GPUBuffer;
  private readonly segBuf: GPUBuffer;
  private readonly drawBuf: GPUBuffer;
  private readonly initDrawBuf: GPUBuffer;
  private readonly rasterParamsBuf: GPUBuffer;
  private readonly rasterBG: GPUBindGroup;
  private readonly rayCountBuf: GPUBuffer;
  private readonly rayReadBuf: GPUBuffer;
  private readonly traceParamsBuf: GPUBuffer;
  private readonly mergeParamsBuf: GPUBuffer;
  private readonly developParamsBuf: GPUBuffer;
  private readonly thinParamsBufs: GPUBuffer[] = [];
  private readonly restoreParamsBufs: GPUBuffer[] = [];

  private readonly plateBufs: GPUBuffer[] = [];
  private readonly plateCaps: number[] = [];
  private reliefBuf: GPUBuffer;
  private reliefCap = 16;

  private w = 0;
  private h = 0;
  private W = 0;
  private H = 0;
  private forExport = false;
  private configured = false;

  private filmBuf: GPUBuffer | null = null;
  private smoothBuf: GPUBuffer | null = null;
  private rasterTex: GPUTexture | null = null;
  private rasterTexView: GPUTextureView | null = null;
  private sheets: SheetLevel[] = [];
  private outTex: GPUTexture | null = null;
  private outTexView: GPUTextureView | null = null;
  private outBuf: GPUBuffer | null = null;
  private outReadBuf: GPUBuffer | null = null;

  private visBGs: (GPUBindGroup | null)[] = new Array(PLATE_SLOTS).fill(null);
  private traceBGs: (GPUBindGroup | null)[] = new Array(PLATE_SLOTS).fill(null);
  private mergeBGs: (GPUBindGroup | null)[] = new Array(PLATE_SLOTS).fill(null);
  private thinBGs: GPUBindGroup[] = [];
  private restoreBGs: (GPUBindGroup | null)[][] = Array.from({ length: PLATE_SLOTS }, () => new Array(LEVELS).fill(null));
  private devTexBGs: (GPUBindGroup | null)[] = new Array(PLATE_SLOTS).fill(null);
  private devBufBGs: (GPUBindGroup | null)[] = new Array(PLATE_SLOTS).fill(null);
  private blitBG: GPUBindGroup | null = null;

  private encoder: GPUCommandEncoder | null = null;
  private usedSlots = 0;
  private usedChunks = 0;
  private lastPlateSlot = 0;
  private pendingClear = false;
  private destroyed = false;

  private stage = new Float32Array(0);
  private readonly traceScratch = new Uint32Array(4);
  private readonly mergeScratch = new ArrayBuffer(16);
  private readonly mergeF32 = new Float32Array(this.mergeScratch);
  private readonly restoreScratch = new ArrayBuffer(32);
  private readonly restoreU32 = new Uint32Array(this.restoreScratch);
  private readonly restoreF32 = new Float32Array(this.restoreScratch);
  private readonly developScratch = new ArrayBuffer(16);
  private readonly developF32 = new Float32Array(this.developScratch);
  private readonly developU32 = new Uint32Array(this.developScratch);

  private constructor(
    device: GPUDevice,
    canvas: OffscreenCanvas,
    ctx: GPUCanvasContext,
    format: GPUTextureFormat,
    rasterFormat: GPUTextureFormat,
    rasterScale: number,
    invRasterScale: number,
    pipes: Pipelines,
  ) {
    this.device = device;
    this.canvas = canvas;
    this.ctx = ctx;
    this.format = format;
    this.rasterFormat = rasterFormat;
    this.rasterScale = rasterScale;
    this.invRasterScale = invRasterScale;
    this.pipes = pipes;
    this.uniformStride = Math.max(256, device.limits.minUniformBufferOffsetAlignment);
    this.maxBufferBytes = Math.min(device.limits.maxStorageBufferBindingSize, device.limits.maxBufferSize);
    this.lost = device.lost.then((info) => info.message || info.reason || 'GPU device lost');

    this.visBuf = device.createBuffer({ size: VIS_BINS * 8, usage: GPUBufferUsage.STORAGE });
    this.segBuf = device.createBuffer({ size: MAX_SEGS * 32, usage: GPUBufferUsage.STORAGE });
    this.drawBuf = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST,
    });
    this.initDrawBuf = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(this.initDrawBuf, 0, new Uint32Array([2, 0, 0, 0]));
    this.rasterParamsBuf = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.rasterBG = device.createBindGroup({
      layout: pipes.raster.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.rasterParamsBuf } },
        { binding: 1, resource: { buffer: this.segBuf } },
      ],
    });
    this.rayCountBuf = device.createBuffer({
      size: 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    });
    this.rayReadBuf = device.createBuffer({
      size: 4,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    this.traceParamsBuf = device.createBuffer({
      size: MAX_CHUNKS * this.uniformStride,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.mergeParamsBuf = device.createBuffer({
      size: MAX_CHUNKS * this.uniformStride,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.developParamsBuf = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    for (let i = 0; i < LEVELS; i += 1) {
      this.thinParamsBufs.push(device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
      this.restoreParamsBufs.push(device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    }
    for (let s = 0; s < PLATE_SLOTS; s += 1) {
      this.plateBufs.push(
        device.createBuffer({
          size: INITIAL_PLATE_BYTES,
          usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        }),
      );
      this.plateCaps.push(INITIAL_PLATE_BYTES);
    }
    this.reliefBuf = device.createBuffer({
      size: this.reliefCap,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
  }

  static async create(canvas: OffscreenCanvas): Promise<GpuRenderer | null> {
    if (typeof navigator === 'undefined' || !navigator.gpu) return null;
    try {
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) return null;
      const hasF32Blend = adapter.features.has('float32-blendable');
      const rasterFormat: GPUTextureFormat = hasF32Blend ? 'rgba32float' : 'rgba16float';
      const rasterScale = hasF32Blend ? 1.0 : 1.0 / 64.0;
      const invRasterScale = hasF32Blend ? 1.0 : 64.0;
      const wantStorage = Math.min(adapter.limits.maxStorageBufferBindingSize, MAX_LIMIT_BYTES);
      const wantBuffer = Math.min(adapter.limits.maxBufferSize, MAX_LIMIT_BYTES);
      const device = await adapter.requestDevice({
        requiredFeatures: hasF32Blend ? ['float32-blendable'] : [],
        requiredLimits: {
          maxStorageBufferBindingSize: wantStorage,
          maxBufferSize: wantBuffer,
        },
      });
      const ctx = canvas.getContext('webgpu');
      if (!ctx) {
        device.destroy();
        return null;
      }
      const format = navigator.gpu.getPreferredCanvasFormat();
      device.pushErrorScope('validation');
      const pipes = buildPipelines(device, format, rasterFormat);
      const err = await device.popErrorScope();
      if (err) {
        device.destroy();
        return null;
      }
      return new GpuRenderer(device, canvas, ctx, format, rasterFormat, rasterScale, invRasterScale, pipes);
    } catch {
      return null;
    }
  }

  private writeFloats(buf: GPUBuffer, data: Float32Array, length: number) {
    if (length <= 0) return;
    if (data.buffer instanceof ArrayBuffer) {
      this.device.queue.writeBuffer(buf, 0, data.buffer, data.byteOffset, length * 4);
      return;
    }
    if (this.stage.length < length) {
      this.stage = new Float32Array(alignUp(length, 1024));
    }
    this.stage.set(data.subarray(0, length));
    this.device.queue.writeBuffer(buf, 0, this.stage.buffer, 0, length * 4);
  }

  private ensurePlateCapacity(slot: number, length: number) {
    const needed = Math.max(16, alignUp(length * 4, 16));
    if (needed <= this.plateCaps[slot]) return;
    this.plateBufs[slot].destroy();
    const nextCap = alignUp(needed, 65536);
    this.plateBufs[slot] = this.device.createBuffer({
      size: nextCap,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.plateCaps[slot] = nextCap;
    this.visBGs[slot] = null;
    this.traceBGs[slot] = null;
    this.mergeBGs[slot] = null;
    this.devTexBGs[slot] = null;
    this.devBufBGs[slot] = null;
    this.restoreBGs[slot].fill(null);
  }

  private invalidateResizeBindGroups() {
    this.traceBGs.fill(null);
    this.mergeBGs.fill(null);
    this.devTexBGs.fill(null);
    this.devBufBGs.fill(null);
    for (let s = 0; s < PLATE_SLOTS; s += 1) this.restoreBGs[s].fill(null);
    this.thinBGs = [];
    this.blitBG = null;
  }

  private destroySizedResources() {
    this.filmBuf?.destroy();
    this.smoothBuf?.destroy();
    this.rasterTex?.destroy();
    this.outTex?.destroy();
    this.outBuf?.destroy();
    this.outReadBuf?.destroy();
    for (const s of this.sheets) {
      s.rough.destroy();
      if (s.calm !== s.rough) s.calm.destroy();
    }
    this.filmBuf = null;
    this.smoothBuf = null;
    this.rasterTex = null;
    this.rasterTexView = null;
    this.outTex = null;
    this.outTexView = null;
    this.outBuf = null;
    this.outReadBuf = null;
    this.sheets = [];
    this.invalidateResizeBindGroups();
  }

  private ensureOutTex() {
    if (this.outTex && this.outTex.width === this.w && this.outTex.height === this.h) return;
    this.outTex?.destroy();
    this.outTex = this.device.createTexture({
      size: { width: this.w, height: this.h },
      format: 'rgba8unorm',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.outTexView = this.outTex.createView();
    this.devTexBGs.fill(null);
    this.blitBG = this.device.createBindGroup({
      layout: this.pipes.blit.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: this.outTexView }],
    });
  }

  private ensureOutBuf() {
    const bytes = this.w * this.h * 4;
    if (this.outBuf && this.outBuf.size === bytes) return;
    this.outBuf?.destroy();
    this.outReadBuf?.destroy();
    this.outBuf = this.device.createBuffer({
      size: bytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    this.outReadBuf = this.device.createBuffer({
      size: bytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    this.devBufBGs.fill(null);
  }

  private ensureCanvasConfigured() {
    if (!this.configured || this.canvas.width !== this.w || this.canvas.height !== this.h) {
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.ctx.configure({ device: this.device, format: this.format, alphaMode: 'opaque' });
      this.configured = true;
    }
  }

  resize(w: number, h: number, forExport = false): void {
    const nextExport = Boolean(forExport);
    if (!nextExport && (!this.configured || this.canvas.width !== w || this.canvas.height !== h || this.forExport)) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.ctx.configure({ device: this.device, format: this.format, alphaMode: 'opaque' });
      this.configured = true;
    }
    if (this.w === w && this.h === h && this.filmBuf) {
      this.forExport = nextExport;
      if (nextExport) this.ensureOutBuf();
      else this.ensureOutTex();
      this.clear();
      return;
    }

    this.encoder = null;
    this.usedSlots = 0;
    this.usedChunks = 0;
    this.destroySizedResources();

    this.w = w;
    this.h = h;
    this.W = w + PAD * 2;
    this.H = h + PAD * 2;
    this.forExport = nextExport;

    const filmBytes = this.W * this.H * 16;
    this.filmBuf = this.device.createBuffer({
      size: filmBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.smoothBuf = this.device.createBuffer({
      size: filmBytes,
      usage: GPUBufferUsage.STORAGE,
    });
    this.rasterTex = this.device.createTexture({
      size: { width: this.W, height: this.H },
      format: this.rasterFormat,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.rasterTexView = this.rasterTex.createView();
    this.device.queue.writeBuffer(
      this.rasterParamsBuf,
      0,
      new Float32Array([this.W, this.H, this.rasterScale, 0]),
    );

    let pw = this.W;
    let ph = this.H;
    const thinU32 = new Uint32Array(4);
    for (let level = 1; level <= LEVELS; level += 1) {
      const nw = (pw + 1) >> 1;
      const nh = (ph + 1) >> 1;
      const bytes = nw * nh * 16;
      const rough = this.device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE });
      const calm = level === LEVELS ? rough : this.device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE });
      this.sheets.push({ w: nw, h: nh, rough, calm });
      thinU32[0] = pw;
      thinU32[1] = ph;
      thinU32[2] = nw;
      thinU32[3] = nh;
      this.device.queue.writeBuffer(this.thinParamsBufs[level - 1], 0, thinU32);
      const srcBuf = level === 1 ? this.filmBuf : this.sheets[level - 2].rough;
      this.thinBGs.push(
        this.device.createBindGroup({
          layout: this.pipes.thin.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: this.thinParamsBufs[level - 1] } },
            { binding: 1, resource: { buffer: srcBuf } },
            { binding: 2, resource: { buffer: rough } },
          ],
        }),
      );
      pw = nw;
      ph = nh;
    }

    if (nextExport) this.ensureOutBuf();
    else this.ensureOutTex();
    this.pendingClear = true;
  }

  clear(): void {
    this.encoder = null;
    this.usedSlots = 0;
    this.usedChunks = 0;
    this.pendingClear = true;
  }

  uploadRelief(data: Float32Array, length: number): void {
    const needed = Math.max(16, alignUp(length * 4, 16));
    if (needed > this.reliefCap) {
      this.reliefBuf.destroy();
      const nextCap = alignUp(needed, 65536);
      this.reliefBuf = this.device.createBuffer({
        size: nextCap,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      this.reliefCap = nextCap;
      this.devTexBGs.fill(null);
      this.devBufBGs.fill(null);
    }
    this.writeFloats(this.reliefBuf, data, length);
  }

  uploadPlate(data: Float32Array, length: number): void {
    if (this.encoder && this.usedSlots >= PLATE_SLOTS) {
      this.submitPending();
    }
    const slot = this.encoder ? this.usedSlots : 0;
    this.ensurePlateCapacity(slot, length);
    this.writeFloats(this.plateBufs[slot], data, length);
    this.lastPlateSlot = slot;
    if (this.encoder) this.usedSlots = slot + 1;
  }

  private beginEncoder(): GPUCommandEncoder {
    if (!this.encoder) {
      this.encoder = this.device.createCommandEncoder();
      this.usedSlots = 0;
      this.usedChunks = 0;
      if (this.pendingClear && this.filmBuf) {
        this.encoder.clearBuffer(this.filmBuf);
        this.encoder.clearBuffer(this.rayCountBuf);
        this.pendingClear = false;
      }
    }
    return this.encoder;
  }

  private submitPending() {
    if (!this.encoder) return;
    this.device.queue.submit([this.encoder.finish()]);
    this.encoder = null;
    this.usedSlots = 0;
    this.usedChunks = 0;
  }

  private visBindGroup(slot: number): GPUBindGroup {
    let bg = this.visBGs[slot];
    if (!bg) {
      bg = this.device.createBindGroup({
        layout: this.pipes.vis.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.plateBufs[slot] } },
          { binding: 1, resource: { buffer: this.visBuf } },
        ],
      });
      this.visBGs[slot] = bg;
    }
    return bg;
  }

  private traceBindGroup(slot: number): GPUBindGroup {
    let bg = this.traceBGs[slot];
    if (!bg) {
      bg = this.device.createBindGroup({
        layout: this.pipes.traceLayout,
        entries: [
          { binding: 0, resource: { buffer: this.traceParamsBuf, offset: 0, size: 16 } },
          { binding: 1, resource: { buffer: this.plateBufs[slot] } },
          { binding: 2, resource: { buffer: this.segBuf } },
          { binding: 3, resource: { buffer: this.drawBuf } },
          { binding: 4, resource: { buffer: this.rayCountBuf } },
        ],
      });
      this.traceBGs[slot] = bg;
    }
    return bg;
  }

  private mergeBindGroup(slot: number): GPUBindGroup {
    let bg = this.mergeBGs[slot];
    if (!bg) {
      bg = this.device.createBindGroup({
        layout: this.pipes.mergeLayout,
        entries: [
          { binding: 0, resource: { buffer: this.mergeParamsBuf, offset: 0, size: 16 } },
          { binding: 1, resource: { buffer: this.plateBufs[slot] } },
          { binding: 2, resource: { buffer: this.visBuf } },
          { binding: 3, resource: this.rasterTexView! },
          { binding: 4, resource: { buffer: this.filmBuf! } },
        ],
      });
      this.mergeBGs[slot] = bg;
    }
    return bg;
  }

  private restoreBindGroup(slot: number, level: number): GPUBindGroup {
    let bg = this.restoreBGs[slot][level];
    if (!bg) {
      const fineBuf = level === 0 ? this.filmBuf! : this.sheets[level - 1].rough;
      const coarse = this.sheets[level];
      const dstBuf = level === 0 ? this.smoothBuf! : this.sheets[level - 1].calm;
      bg = this.device.createBindGroup({
        layout: this.pipes.restore.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.restoreParamsBufs[level] } },
          { binding: 1, resource: { buffer: this.plateBufs[slot] } },
          { binding: 2, resource: { buffer: fineBuf } },
          { binding: 3, resource: { buffer: coarse.rough } },
          { binding: 4, resource: { buffer: coarse.calm } },
          { binding: 5, resource: { buffer: dstBuf } },
        ],
      });
      this.restoreBGs[slot][level] = bg;
    }
    return bg;
  }

  private developTexBindGroup(slot: number): GPUBindGroup {
    let bg = this.devTexBGs[slot];
    if (!bg) {
      bg = this.device.createBindGroup({
        layout: this.pipes.developTex.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.developParamsBuf } },
          { binding: 1, resource: { buffer: this.plateBufs[slot] } },
          { binding: 2, resource: { buffer: this.reliefBuf } },
          { binding: 3, resource: { buffer: this.smoothBuf! } },
          { binding: 4, resource: this.outTexView! },
        ],
      });
      this.devTexBGs[slot] = bg;
    }
    return bg;
  }

  private developBufBindGroup(slot: number): GPUBindGroup {
    let bg = this.devBufBGs[slot];
    if (!bg) {
      bg = this.device.createBindGroup({
        layout: this.pipes.developBuf.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.developParamsBuf } },
          { binding: 1, resource: { buffer: this.plateBufs[slot] } },
          { binding: 2, resource: { buffer: this.reliefBuf } },
          { binding: 3, resource: { buffer: this.smoothBuf! } },
          { binding: 4, resource: { buffer: this.outBuf! } },
        ],
      });
      this.devBufBGs[slot] = bg;
    }
    return bg;
  }

  substep(params: SubstepParams): void {
    if (!this.filmBuf || !this.rasterTexView) return;
    const totalShots = Math.max(0, Math.floor(params.shots));
    if (totalShots === 0 && params.decay === 1) return;

    const neededChunks = Math.max(1, Math.ceil(totalShots / MAX_CHUNK));
    if (this.encoder && (this.usedSlots >= PLATE_SLOTS || this.usedChunks + neededChunks > MAX_CHUNKS)) {
      this.submitPending();
    }

    let slot = this.usedSlots;
    this.ensurePlateCapacity(slot, params.plateLength);
    this.writeFloats(this.plateBufs[slot], params.plate, params.plateLength);
    this.lastPlateSlot = slot;

    let enc = this.beginEncoder();
    this.usedSlots = slot + 1;

    if (totalShots > 0) {
      const visPass = enc.beginComputePass();
      visPass.setPipeline(this.pipes.vis);
      visPass.setBindGroup(0, this.visBindGroup(slot));
      visPass.dispatchWorkgroups(Math.ceil(VIS_BINS / 64));
      visPass.end();
    }

    const mgx = Math.ceil(this.W / 16);
    const mgy = Math.ceil(this.H / 16);

    if (totalShots === 0) {
      const chunkIdx = this.usedChunks;
      this.usedChunks += 1;
      const offset = chunkIdx * this.uniformStride;
      this.mergeF32[0] = params.decay;
      this.mergeF32[1] = 0;
      this.mergeF32[2] = 0;
      this.mergeF32[3] = 0;
      this.device.queue.writeBuffer(this.mergeParamsBuf, offset, this.mergeScratch);
      const mergePass = enc.beginComputePass();
      mergePass.setPipeline(this.pipes.merge);
      mergePass.setBindGroup(0, this.mergeBindGroup(slot), [offset]);
      mergePass.dispatchWorkgroups(mgx, mgy);
      mergePass.end();
      return;
    }

    let remaining = totalShots;
    let curFirst = params.first >>> 0;
    let chunkNum = 0;
    while (remaining > 0) {
      if (this.usedChunks >= MAX_CHUNKS) {
        this.submitPending();
        slot = 0;
        this.ensurePlateCapacity(slot, params.plateLength);
        this.writeFloats(this.plateBufs[slot], params.plate, params.plateLength);
        this.lastPlateSlot = slot;
        enc = this.beginEncoder();
        this.usedSlots = 1;
      }
      const count = Math.min(remaining, MAX_CHUNK);
      const chunkIdx = this.usedChunks;
      this.usedChunks += 1;
      const offset = chunkIdx * this.uniformStride;

      this.traceScratch[0] = curFirst;
      this.traceScratch[1] = count;
      this.traceScratch[2] = 0;
      this.traceScratch[3] = 0;
      this.device.queue.writeBuffer(this.traceParamsBuf, offset, this.traceScratch);

      enc.copyBufferToBuffer(this.initDrawBuf, 0, this.drawBuf, 0, 16);

      const tracePass = enc.beginComputePass();
      tracePass.setPipeline(this.pipes.trace);
      tracePass.setBindGroup(0, this.traceBindGroup(slot), [offset]);
      tracePass.dispatchWorkgroups(Math.ceil(count / 64));
      tracePass.end();

      const rasterPass = enc.beginRenderPass({
        colorAttachments: [
          {
            view: this.rasterTexView,
            clearValue: { r: 0, g: 0, b: 0, a: 0 },
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      });
      rasterPass.setPipeline(this.pipes.raster);
      rasterPass.setBindGroup(0, this.rasterBG);
      rasterPass.drawIndirect(this.drawBuf, 0);
      rasterPass.end();

      this.mergeF32[0] = chunkNum === 0 ? params.decay : 1;
      this.mergeF32[1] = chunkNum === 0 ? totalShots : 0;
      this.mergeF32[2] = this.invRasterScale;
      this.mergeF32[3] = 0;
      this.device.queue.writeBuffer(this.mergeParamsBuf, offset, this.mergeScratch);

      const mergePass = enc.beginComputePass();
      mergePass.setPipeline(this.pipes.merge);
      mergePass.setBindGroup(0, this.mergeBindGroup(slot), [offset]);
      mergePass.dispatchWorkgroups(mgx, mgy);
      mergePass.end();

      curFirst = (curFirst + count) >>> 0;
      remaining -= count;
      chunkNum += 1;
    }
  }

  private encodeSmooth(enc: GPUCommandEncoder, slot: number, ink: number) {
    for (let level = 1; level <= LEVELS; level += 1) {
      const sheet = this.sheets[level - 1];
      const pass = enc.beginComputePass();
      pass.setPipeline(this.pipes.thin);
      pass.setBindGroup(0, this.thinBGs[level - 1]);
      pass.dispatchWorkgroups(Math.ceil(sheet.w / 16), Math.ceil(sheet.h / 16));
      pass.end();
    }
    for (let level = LEVELS - 1; level >= 0; level -= 1) {
      const fw = level === 0 ? this.W : this.sheets[level - 1].w;
      const fh = level === 0 ? this.H : this.sheets[level - 1].h;
      const coarse = this.sheets[level];
      this.restoreU32[0] = fw;
      this.restoreU32[1] = fh;
      this.restoreU32[2] = coarse.w;
      this.restoreU32[3] = coarse.h;
      this.restoreU32[4] = level;
      this.restoreF32[5] = ink;
      this.restoreU32[6] = 0;
      this.restoreU32[7] = 0;
      this.device.queue.writeBuffer(this.restoreParamsBufs[level], 0, this.restoreScratch);
      const pass = enc.beginComputePass();
      pass.setPipeline(this.pipes.restore);
      pass.setBindGroup(0, this.restoreBindGroup(slot, level));
      pass.dispatchWorkgroups(Math.ceil(fw / 16), Math.ceil(fh / 16));
      pass.end();
    }
  }

  async flush(): Promise<{ rays: number; gpuMs: number }> {
    const enc = this.beginEncoder();
    enc.copyBufferToBuffer(this.rayCountBuf, 0, this.rayReadBuf, 0, 4);
    enc.clearBuffer(this.rayCountBuf, 0, 4);
    const t0 = performance.now();
    this.submitPending();
    await this.rayReadBuf.mapAsync(GPUMapMode.READ);
    const gpuMs = performance.now() - t0;
    let rays = 0;
    try {
      rays = new Uint32Array(this.rayReadBuf.getMappedRange())[0];
    } finally {
      this.rayReadBuf.unmap();
    }
    return { rays, gpuMs };
  }

  async developToCanvas(params: DevelopParams): Promise<{ rays: number; gpuMs: number }> {
    this.ensureCanvasConfigured();
    this.ensureOutTex();
    const slot = this.lastPlateSlot;
    const enc = this.beginEncoder();
    this.encodeSmooth(enc, slot, params.ink);

    this.developF32[0] = params.weight;
    this.developF32[1] = params.ripe;
    this.developU32[2] = params.night ? 1 : 0;
    this.developU32[3] = 0;
    this.device.queue.writeBuffer(this.developParamsBuf, 0, this.developScratch);

    const devPass = enc.beginComputePass();
    devPass.setPipeline(this.pipes.developTex);
    devPass.setBindGroup(0, this.developTexBindGroup(slot));
    devPass.dispatchWorkgroups(Math.ceil(this.w / 16), Math.ceil(this.h / 16));
    devPass.end();

    const view = this.ctx.getCurrentTexture().createView();
    const blitPass = enc.beginRenderPass({
      colorAttachments: [
        {
          view,
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    blitPass.setPipeline(this.pipes.blit);
    blitPass.setBindGroup(0, this.blitBG!);
    blitPass.draw(3);
    blitPass.end();

    enc.copyBufferToBuffer(this.rayCountBuf, 0, this.rayReadBuf, 0, 4);
    enc.clearBuffer(this.rayCountBuf, 0, 4);

    const t0 = performance.now();
    this.submitPending();
    await this.rayReadBuf.mapAsync(GPUMapMode.READ);
    const gpuMs = performance.now() - t0;
    let rays = 0;
    try {
      rays = new Uint32Array(this.rayReadBuf.getMappedRange())[0];
    } finally {
      this.rayReadBuf.unmap();
    }
    return { rays, gpuMs };
  }

  async developToBytes(params: DevelopParams): Promise<Uint8Array<ArrayBuffer>> {
    this.ensureOutBuf();
    const slot = this.lastPlateSlot;
    const enc = this.beginEncoder();
    this.encodeSmooth(enc, slot, params.ink);

    this.developF32[0] = params.weight;
    this.developF32[1] = params.ripe;
    this.developU32[2] = params.night ? 1 : 0;
    this.developU32[3] = 0;
    this.device.queue.writeBuffer(this.developParamsBuf, 0, this.developScratch);

    const devPass = enc.beginComputePass();
    devPass.setPipeline(this.pipes.developBuf);
    devPass.setBindGroup(0, this.developBufBindGroup(slot));
    devPass.dispatchWorkgroups(Math.ceil(this.w / 16), Math.ceil(this.h / 16));
    devPass.end();

    const bytes = this.w * this.h * 4;
    enc.copyBufferToBuffer(this.outBuf!, 0, this.outReadBuf!, 0, bytes);
    this.submitPending();

    await this.outReadBuf!.mapAsync(GPUMapMode.READ);
    const copy = new Uint8Array(new ArrayBuffer(bytes));
    try {
      copy.set(new Uint8Array(this.outReadBuf!.getMappedRange()));
    } finally {
      this.outReadBuf!.unmap();
    }
    return copy;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.encoder = null;
    this.destroySizedResources();
    this.visBuf.destroy();
    this.segBuf.destroy();
    this.drawBuf.destroy();
    this.initDrawBuf.destroy();
    this.rasterParamsBuf.destroy();
    this.rayCountBuf.destroy();
    this.rayReadBuf.destroy();
    this.traceParamsBuf.destroy();
    this.mergeParamsBuf.destroy();
    this.developParamsBuf.destroy();
    for (const b of this.thinParamsBufs) b.destroy();
    for (const b of this.restoreParamsBufs) b.destroy();
    for (const b of this.plateBufs) b.destroy();
    this.reliefBuf.destroy();
    this.device.destroy();
  }
}

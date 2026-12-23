import type { Exports } from './abi';

export interface Shape { w: number; h: number; fps: number; dwell: number }

export const RATE = 48000;

export const pictured = ({ w, h, fps }: Shape): VideoEncoderConfig => ({
  codec: 'avc1.64002a', width: w, height: h, framerate: fps, bitrate: fps > 30 ? 18e6 : 12e6, latencyMode: 'quality', avc: { format: 'avc' },
});

const heard: AudioEncoderConfig = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 160_000 };

export async function films(shape: Shape) {
  try {
    return typeof VideoEncoder !== 'undefined' && Boolean((await VideoEncoder.isConfigSupported(pictured(shape))).supported);
  } catch {
    return false;
  }
}

interface Reel { parts: Uint8Array<ArrayBuffer>[]; keys: number[]; setup: Uint8Array }

const bytesOf = (source: AllowSharedBufferSource) => (source instanceof ArrayBuffer ? new Uint8Array(source) : new Uint8Array((source as ArrayBufferView).buffer, (source as ArrayBufferView).byteOffset, source.byteLength));

const keep = (reel: Reel) => (chunk: EncodedVideoChunk | EncodedAudioChunk, about?: { decoderConfig?: { description?: AllowSharedBufferSource } }) => {
  const part = new Uint8Array(chunk.byteLength);
  chunk.copyTo(part);
  reel.parts.push(part);
  if (chunk.type === 'key') reel.keys.push(reel.parts.length);
  const setup = about?.decoderConfig?.description;
  if (setup) reel.setup = new Uint8Array(bytesOf(setup));
};

export class Tape {
  private film: Reel = { parts: [], keys: [], setup: new Uint8Array() };
  private encoder: VideoEncoder;
  private matrix = 1;
  private broken?: Error;
  private count = 0;

  constructor(private shape: Shape) {
    const store = keep(this.film);
    this.encoder = new VideoEncoder({
      output: (chunk, about) => {
        if (about?.decoderConfig?.colorSpace?.matrix === 'smpte170m') this.matrix = 6;
        store(chunk, about);
      },
      error: (error) => { this.broken = error; },
    });
    this.encoder.configure(pictured(shape));
  }

  async add(pixels: Uint8Array<ArrayBuffer>) {
    const { w, h, fps } = this.shape;
    const frame = new VideoFrame(pixels, { format: 'RGBX', codedWidth: w, codedHeight: h, timestamp: Math.round((this.count * 1e6) / fps), duration: Math.round(1e6 / fps) });
    this.encoder.encode(frame, { keyFrame: this.count % fps === 0 });
    frame.close();
    this.count += 1;
    while (this.encoder.encodeQueueSize > 3 && !this.broken) await new Promise((r) => setTimeout(r, 2));
    if (this.broken) throw this.broken;
  }

  async close(e: Exports, memory: () => ArrayBufferLike, take: (size: number) => number, sides: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]) {
    await this.encoder.flush();
    this.encoder.close();
    if (this.broken) throw this.broken;
    const sound = await listen(sides);
    const numbers = (list: number[]) => {
      const at = take(Math.max(16, list.length * 4));
      new Uint32Array(memory()).set(list, at / 4);
      return [at, list.length] as const;
    };
    const setup = (reel: Reel) => {
      const at = take(Math.max(16, reel.setup.length));
      new Uint8Array(memory()).set(reel.setup, at);
      return [at, reel.setup.length] as const;
    };
    const sizes = (reel: Reel) => numbers(reel.parts.map((part) => part.length));
    const room = 65536;
    const out = take(room);
    const { w, h, fps } = this.shape;
    const length = e.dapple_opening(
      ...sizes(this.film), ...numbers(this.film.keys), ...setup(this.film), ...sizes(sound), ...setup(sound),
      w, h, fps, RATE, this.matrix, 1024, out, room,
    );
    if (!length) throw new Error('The clip could not be assembled');
    return new Blob([new Uint8Array(memory()).slice(out, out + length) as Uint8Array<ArrayBuffer>, ...this.film.parts, ...sound.parts], { type: 'video/mp4' });
  }
}

async function listen([left, right]: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]) {
  const reel: Reel = { parts: [], keys: [], setup: new Uint8Array() };
  try {
    if (typeof AudioEncoder === 'undefined' || !(await AudioEncoder.isConfigSupported(heard)).supported) return reel;
    let broken = false;
    const encoder = new AudioEncoder({ output: keep(reel), error: () => { broken = true; } });
    encoder.configure(heard);
    for (let at = 0; at < left.length; at += RATE) {
      const end = Math.min(left.length, at + RATE);
      const data = new Float32Array((end - at) * 2);
      data.set(left.subarray(at, end));
      data.set(right.subarray(at, end), end - at);
      const part = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: end - at, numberOfChannels: 2, timestamp: Math.round((at * 1e6) / RATE), data });
      encoder.encode(part);
      part.close();
    }
    await encoder.flush();
    encoder.close();
    return broken || !reel.setup.length ? { parts: [], keys: [], setup: new Uint8Array() } : reel;
  } catch {
    return { parts: [], keys: [], setup: new Uint8Array() };
  }
}

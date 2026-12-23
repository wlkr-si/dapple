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

interface Reel { parts: Uint8Array[]; keys: number[]; setup: Uint8Array }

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

  async close(e: Exports, memory: () => ArrayBufferLike, need: (size: number) => number, sides: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]) {
    await this.encoder.flush();
    this.encoder.close();
    if (this.broken) throw this.broken;
    const sound = await listen(sides);
    const taken: [number, number][] = [];
    const lay = (parts: ArrayLike<number>[], width: 1 | 4) => {
      const count = parts.reduce((n, p) => n + p.length, 0);
      const at = need(Math.max(16, count * width));
      taken.push([at, Math.max(16, count * width)]);
      let to = at;
      for (const p of parts) {
        if (width === 1) new Uint8Array(memory()).set(p, to);
        else new Uint32Array(memory()).set(p, to / 4);
        to += p.length * width;
      }
      return [at, count] as const;
    };
    const sizes = (reel: Reel) => [reel.parts.map((p) => p.length)];
    const pictures = lay(this.film.parts, 1);
    const sounds = lay(sound.parts, 1);
    const room = pictures[1] + sounds[1] + 65536;
    const out = need(room);
    taken.push([out, room]);
    const { w, h, fps } = this.shape;
    const length = e.dapple_wrap(
      ...pictures, ...lay(sizes(this.film), 4), ...lay([this.film.keys], 4), ...lay([this.film.setup], 1),
      ...sounds, ...lay(sizes(sound), 4), ...lay([sound.setup], 1),
      w, h, fps, RATE, this.matrix, 1024, out, room,
    );
    const file = new Uint8Array(memory()).slice(out, out + length).buffer as ArrayBuffer;
    for (const [at, size] of taken) e.blood_free(at, size);
    if (!length) throw new Error('The clip could not be assembled');
    return file;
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

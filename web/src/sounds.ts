import type { Struck } from './engine/engine';

export class Sounds {
  private context?: AudioContext;
  private out?: AudioNode;
  private waves = new Map<string, { rate: number; wave: Float32Array<ArrayBuffer> }>();
  private buffers = new Map<string, AudioBuffer>();

  wake() {
    if (!this.context) {
      this.context = new AudioContext({ latencyHint: 'interactive' });
      const limit = this.context.createDynamicsCompressor();
      limit.threshold.value = -9;
      limit.ratio.value = 12;
      limit.attack.value = 0.002;
      limit.release.value = 0.12;
      const level = this.context.createGain();
      level.gain.value = 0.8;
      level.connect(limit).connect(this.context.destination);
      this.out = level;
    }
    if (this.context.state !== 'running') void this.context.resume();
  }

  learn(key: string, rate: number, wave: Float32Array<ArrayBuffer>) {
    this.waves.set(key, { rate, wave });
  }

  play(struck: Struck[]) {
    const { context, out } = this;
    if (!context || !out || context.state !== 'running') return;
    for (const { key, level, x } of struck) {
      let buffer = this.buffers.get(key);
      if (!buffer) {
        const known = this.waves.get(key);
        if (!known) continue;
        buffer = context.createBuffer(1, known.wave.length, known.rate);
        buffer.copyToChannel(known.wave, 0);
        this.buffers.set(key, buffer);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = level;
      const pan = context.createStereoPanner();
      pan.pan.value = Math.max(-0.8, Math.min(0.8, x * 0.8));
      source.connect(gain).connect(pan).connect(out);
      source.start();
    }
  }

  close() {
    void this.context?.close();
  }
}

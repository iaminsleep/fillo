import { SPEECH_SAMPLE_RATE } from "../config";

export class Resampler {
  private readonly ratio: number;
  private readonly passthrough: boolean;

  private phase = 0;

  private tail = 0;
  private primed = false;

  constructor(inputSampleRate: number, outputSampleRate: number = SPEECH_SAMPLE_RATE) {
    this.ratio = inputSampleRate / outputSampleRate;
    this.passthrough = inputSampleRate === outputSampleRate;
  }

  reset() {
    this.phase = 0;
    this.tail = 0;
    this.primed = false;
  }

  process(input: Float32Array): Float32Array {
    if (input.length === 0) return new Float32Array(0);
    if (this.passthrough) {
      this.tail = input[input.length - 1];
      this.primed = true;
      return new Float32Array(input);
    }

    const sampleAt = (idx: number): number => {
      if (idx < 0) return this.primed ? this.tail : input[0];
      if (idx >= input.length) return input[input.length - 1];
      return input[idx];
    };

    const out: number[] = [];
    let pos = this.phase;
    while (pos < input.length) {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = sampleAt(idx);
      const s1 = sampleAt(idx + 1);
      out.push(s0 + (s1 - s0) * frac);
      pos += this.ratio;
    }

    this.phase = pos - input.length;
    this.tail = input[input.length - 1];
    this.primed = true;

    return Float32Array.from(out);
  }
}

import { describe, expect, it } from "vitest";
import { SPEECH_SAMPLE_RATE } from "../config";
import { Resampler } from "./resample";

describe("Resampler", () => {
  it("Preserves the sample rate across blocks", () => {
    const r = new Resampler(48000, 16000);
    let total = 0;

    for (let i = 0; i < 375; i += 1) {
      total += r.process(new Float32Array(128).fill(0.1)).length;
    }
    expect(total).toBeGreaterThan(SPEECH_SAMPLE_RATE - 10);
    expect(total).toBeLessThan(SPEECH_SAMPLE_RATE + 10);
  });

  it("stays continuous across block boundaries", () => {

    const r = new Resampler(48000, 16000);
    const out: number[] = [];
    let v = 0;
    for (let b = 0; b < 20; b += 1) {
      const block = new Float32Array(128);
      for (let i = 0; i < 128; i += 1) {
        block[i] = v;
        v += 1;
      }
      out.push(...Array.from(r.process(block)));
    }
    for (let i = 1; i < out.length; i += 1) {
      expect(out[i]).toBeGreaterThan(out[i - 1]);
    }
  });

  it("passes through when rates match", () => {
    const r = new Resampler(16000, 16000);
    const out = r.process(Float32Array.from([1, 2, 3]));
    expect(Array.from(out)).toEqual([1, 2, 3]);
  });

  it("Restarts resampling after reset", () => {
    const resampler = new Resampler(48_000, 16_000);
    const input = Float32Array.from({ length: 128 }, (_, index) => index);
    resampler.process(input);
    resampler.reset();

    const fresh = new Resampler(48_000, 16_000);
    expect(resampler.process(input)).toEqual(fresh.process(input));
  });
});

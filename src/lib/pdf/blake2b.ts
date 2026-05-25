

const IV = new Uint32Array([
  0xf3bcc908, 0x6a09e667, 0x84caa73b, 0xbb67ae85, 0xfe94f82b, 0x3c6ef372, 0x5f1d36f1, 0xa54ff53a,
  0xade682d1, 0x510e527f, 0x2b3e6c1f, 0x9b05688c, 0xfb41bd6b, 0x1f83d9ab, 0x137e2179, 0x5be0cd19,
]);

const SIGMA = new Uint8Array(
  [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2,
    11, 7, 5, 3, 11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4, 7, 9, 3, 1, 13, 12, 11, 14,
    2, 6, 5, 10, 4, 0, 15, 8, 9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13, 2, 12, 6, 10, 0,
    11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9, 12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11, 13,
    11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10, 6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4,
    10, 5, 10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    11, 12, 13, 14, 15, 14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3,
  ].map((x) => x * 2),
);

const v = new Uint32Array(32);
const m = new Uint32Array(32);

function addAA(a: number, b: number): void {
  const lo = v[a] + v[b];
  let hi = v[a + 1] + v[b + 1];
  if (lo >= 0x100000000) hi += 1;
  v[a] = lo;
  v[a + 1] = hi;
}

function addAC(a: number, lo2: number, hi2: number): void {
  const lo = v[a] + (lo2 >>> 0);
  let hi = v[a + 1] + hi2;
  if (lo >= 0x100000000) hi += 1;
  v[a] = lo;
  v[a + 1] = hi;
}

function xorRotr(a: number, b: number, bits: number): void {
  const xl = v[a] ^ v[b];
  const xh = v[a + 1] ^ v[b + 1];
  if (bits === 32) {
    v[a] = xh;
    v[a + 1] = xl;
  } else if (bits < 32) {
    v[a] = (xl >>> bits) ^ (xh << (32 - bits));
    v[a + 1] = (xh >>> bits) ^ (xl << (32 - bits));
  } else {

    const n = bits - 32;
    v[a] = (xh >>> n) ^ (xl << (32 - n));
    v[a + 1] = (xl >>> n) ^ (xh << (32 - n));
  }
}

function g(a: number, b: number, c: number, d: number, ix: number, iy: number): void {
  addAA(a, b);
  addAC(a, m[ix], m[ix + 1]);
  xorRotr(d, a, 32);
  addAA(c, d);
  xorRotr(b, c, 24);
  addAA(a, b);
  addAC(a, m[iy], m[iy + 1]);
  xorRotr(d, a, 16);
  addAA(c, d);
  xorRotr(b, c, 63);
}

export function blake2b(input: Uint8Array, bytes: number): Uint8Array {
  if (input.length > 128) throw new Error("blake2b: one block only");

  const h = new Uint32Array(IV);
  h[0] ^= 0x01010000 ^ bytes;

  const block = new Uint8Array(128);
  block.set(input);
  for (let i = 0; i < 32; i += 1) {
    const at = i * 4;
    m[i] =
      block[at] | (block[at + 1] << 8) | (block[at + 2] << 16) | (block[at + 3] << 24);
  }

  v.set(h, 0);
  v.set(IV, 16);

  v[24] ^= input.length;

  v[28] = ~v[28];
  v[29] = ~v[29];

  for (let round = 0; round < 12; round += 1) {
    const s = round * 16;
    g(0, 8, 16, 24, SIGMA[s], SIGMA[s + 1]);
    g(2, 10, 18, 26, SIGMA[s + 2], SIGMA[s + 3]);
    g(4, 12, 20, 28, SIGMA[s + 4], SIGMA[s + 5]);
    g(6, 14, 22, 30, SIGMA[s + 6], SIGMA[s + 7]);
    g(0, 10, 20, 30, SIGMA[s + 8], SIGMA[s + 9]);
    g(2, 12, 22, 24, SIGMA[s + 10], SIGMA[s + 11]);
    g(4, 14, 16, 26, SIGMA[s + 12], SIGMA[s + 13]);
    g(6, 8, 18, 28, SIGMA[s + 14], SIGMA[s + 15]);
  }

  for (let i = 0; i < 16; i += 1) h[i] ^= v[i] ^ v[i + 16];

  const out = new Uint8Array(bytes);
  for (let i = 0; i < bytes; i += 1) out[i] = (h[i >> 2] >> (8 * (i & 3))) & 0xff;
  return out;
}

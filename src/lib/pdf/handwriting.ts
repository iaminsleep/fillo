import { blake2b } from "@/lib/pdf/blake2b";
import type { Hand } from "@/types";

interface Amounts {

  dy: number;

  dx: number;

  shear: number;

  shearVary: number;
}

const LEVELS: Record<string, Amounts> = {
  slanted: { dy: 0.06, dx: 0.03, shear: 0.03, shearVary: 0.14 },
};

export interface Jitter {

  dx: number;
  dy: number;
  shear: number;
}

const NONE: Jitter = { dx: 0, dy: 0, shear: 0 };

export function handEnabled(level: Hand | null | undefined): boolean {
  return Boolean(level) && level !== "off" && level! in LEVELS;
}

const UTF8 = new TextEncoder();

function unit(...parts: (string | number)[]): number {
  const material = UTF8.encode(parts.join("\x1f"));
  const digest = blake2b(material, 8);
  let value = 0n;

  for (const byte of digest) value = (value << 8n) | BigInt(byte);
  return Number(value) / 2 ** 63 - 1;
}

export function glyphJitter(
  fieldId: string,
  line: number,
  index: number,
  level: Hand | null | undefined,
  pitch: number,
  size: number,
): Jitter {
  const amounts = LEVELS[level ?? "off"];
  if (!amounts) return NONE;
  return {
    dx: unit(fieldId, line, index, "x") * amounts.dx * size,
    dy: unit(fieldId, line, index, "y") * amounts.dy * pitch,
    shear: amounts.shear + unit(fieldId, line, index, "s") * amounts.shearVary,
  };
}

import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

export function eagerChunks(dir: string, entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const name = queue.pop()!;
    if (seen.has(name)) continue;
    seen.add(name);
    const source = readFileSync(join(dir, name), "utf8");
    for (const match of source.matchAll(/(?:^|[\s;}])(?:import|export)[^;]*?from\s*"\.\/([^"]+)"/g)) {
      queue.push(match[1]);
    }
  }
  return [...seen];
}

export function gzipKb(dir: string, names: string[]): number {
  const total = names.reduce(
    (sum, name) => sum + gzipSync(readFileSync(join(dir, name))).length,
    0,
  );
  return Math.round(total / 1024);
}

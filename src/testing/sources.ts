import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const SRC = join(process.cwd(), "src") + "/";

export function sourceFiles(dir = SRC, includeTests = false): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path, includeTests);
    if (!/\.tsx?$/.test(entry) || (!includeTests && /\.test\.tsx?$/.test(entry))) return [];
    return [path];
  });
}

export function relative(path: string): string {
  return path.slice(SRC.length);
}

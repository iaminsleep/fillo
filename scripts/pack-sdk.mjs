

import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gitState, stampedVersion } from "./version.mjs";

const root = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const dist = join(root, "dist-sdk");
const types = join(dist, "types");

execFileSync("npx", ["tsc", "-p", "tsconfig.sdk.json"], { cwd: root, stdio: "inherit" });

function declarations(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return declarations(path);
    return name.endsWith(".d.ts") ? [path] : [];
  });
}

for (const file of declarations(types)) {
  const source = readFileSync(file, "utf8");
  const out = source.replace(/(["'])@\/([^"']+)\1/g, (_match, quote, target) => {
    const to = relative(dirname(file), join(types, target)).split("\\").join("/");
    return `${quote}${to.startsWith(".") ? to : `./${to}`}${quote}`;
  });
  if (out !== source) {
    writeFileSync(file, out);
  }
}

const base = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
const version = stampedVersion(
  base,
  gitState((cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8" })),
);

const manifest = {
  name: "@fillo/editor",
  version,
  description: "A document editor for React applications.",
  license: "MIT",
  type: "module",
  main: "./fillo.js",
  module: "./fillo.js",
  types: "./types/sdk/index.d.ts",
  exports: {

    ".": { types: "./types/sdk/index.d.ts", import: "./fillo.js", default: "./fillo.js" },
    "./fonts.css": "./fonts.css",
    "./pdf.worker.min.js": "./pdf.worker.min.js",
    "./package.json": "./package.json",
  },

  bin: { "fillo-assets": "./bin/fillo-assets.mjs" },
  files: ["*.js", "types", "fonts", "fonts.css", "speech", "bin", "speech-model.json", "LICENSE", "THIRD_PARTY_NOTICES.md", "licenses"],
  sideEffects: ["*.css"],
  peerDependencies: { react: ">=18", "react-dom": ">=18" },
};

mkdirSync(join(dist, "bin"), { recursive: true });
for (const name of ["fillo-assets.mjs"]) {
  copyFileSync(join(root, "scripts", name), join(dist, "bin", name));
  chmodSync(join(dist, "bin", name), 0o755);
}

copyFileSync(join(root, "speech-model.json"), join(dist, "speech-model.json"));
copyFileSync(join(root, "LICENSE"), join(dist, "LICENSE"));
cpSync(join(root, "public", "licenses"), join(dist, "licenses"), { recursive: true });
const notices = readFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
writeFileSync(join(dist, "THIRD_PARTY_NOTICES.md"), notices.replaceAll("public/licenses/", "licenses/"));

writeFileSync(join(dist, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`SDK ready in dist-sdk/ (${manifest.name}@${version}).`);

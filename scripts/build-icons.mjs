#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const output = new URL("../public/", import.meta.url);
const mark = (await readFile(new URL("favicon.svg", output), "utf8")).trim();
const artwork = mark.replace(/^<svg\b[^>]*>/, "").replace(/<\/svg>$/, "");

function plated(scale) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 640 640">
    <defs>
      <linearGradient id="background" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#171a21"/>
        <stop offset="100%" stop-color="#0f1115"/>
      </linearGradient>
    </defs>
    <rect x="20" y="20" width="640" height="640" fill="url(#background)"/>
    <g transform="translate(340 340) scale(${scale}) translate(-377 -352)">${artwork}</g>
  </svg>`;
}

function ico(images) {
  const directory = Buffer.alloc(6 + 16 * images.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  for (const [index, { size, bytes }] of images.entries()) {
    const entry = 6 + index * 16;
    directory[entry] = directory[entry + 1] = size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(bytes.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += bytes.length;
  }
  return Buffer.concat([directory, ...images.map(({ bytes }) => bytes)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  await page.route("**/*", (route) => route.abort());

  async function render(svg, size, name) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<!doctype html><style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
    const bytes = await page.screenshot({ omitBackground: true });
    await writeFile(new URL(name, output), bytes);
    return { size, bytes };
  }

  const favicons = [];
  for (const size of [16, 32, 48]) favicons.push(await render(mark, size, `favicon-${size}.png`));
  await writeFile(new URL("favicon.ico", output), ico(favicons));
  for (const size of [120, 152, 167, 180]) {
    await render(plated(1.35), size, size === 180 ? "apple-touch-icon.png" : `apple-touch-icon-${size}.png`);
  }
  for (const size of [192, 512]) {
    await render(plated(1.35), size, `icon-${size}.png`);
    await render(plated(0.85), size, `icon-maskable-${size}.png`);
  }
} finally {
  await browser.close();
}
console.log("Icons saved to public/.");



import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, relative, sourceFiles } from "@/testing/sources";
import { hardcodedJsx } from "@/testing/jsxText";

import { ru } from "./dictionary/ru";
import { isPlural } from "./plural";

const CYRILLIC = /\p{Script=Cyrillic}/u;

it("keeps Cyrillic text within the localization sources", () => {
  const e2e = join(process.cwd(), "e2e") + "/";
  const files = [...sourceFiles(SRC, true), ...sourceFiles(e2e, true)];
  const outsideI18n = files.filter((file) => !file.startsWith(join(SRC, "i18n") + "/"));
  const offences = outsideI18n.filter((file) => CYRILLIC.test(readFileSync(file, "utf8")));
  expect(offences).toEqual([]);
});

function dictionaryKeys(node: unknown, prefix = ""): string[] {
  if (typeof node !== "object" || node === null) return [];
  if (isPlural(node)) return [prefix];
  return Object.entries(node).flatMap(([name, value]) => {
    const path = prefix ? `${prefix}.${name}` : name;
    return typeof value === "string" ? [path] : dictionaryKeys(value, path);
  });
}

describe("Translation coverage", () => {
  it("Detects unused translation keys", () => {

    const used = [...sourceFiles(), ...sourceFiles(join(process.cwd(), "e2e") + "/")]
      .map((path) => readFileSync(path, "utf8"))
      .join("\n");
    const unused = dictionaryKeys(ru).filter(
      (key) => !used.includes(`"${key}"`) && !used.includes(`.${key}`),
    );
    expect(unused).toEqual([]);
  });
});

const BRAND = "Fillo";

describe("text written into a component", () => {
  it("Resolves keys in both locales", () => {

    const offences: string[] = [];
    for (const path of sourceFiles()) {
      const file = relative(path);
      if (file === "features/speech/components/SpeechDebugPanel.tsx") continue;
      for (const found of hardcodedJsx(file, readFileSync(path, "utf8"))) {
        if (found.text === BRAND) continue;
        offences.push(`${found.file}:${found.line}  ${found.text}`);
      }
    }
    expect(offences).toEqual([]);
  });

});

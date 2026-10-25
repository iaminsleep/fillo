import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { relative, sourceFiles } from "@/testing/sources";

it("does not use browser speech recognition", () => {
  const speechRecognition = /\b(?:webkit)?SpeechRecognition\b/;
  const offenders = sourceFiles()
    .filter((path) => speechRecognition.test(readFileSync(path, "utf8")))
    .map(relative);
  expect(offenders).toEqual([]);
});

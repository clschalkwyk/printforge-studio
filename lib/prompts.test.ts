import assert from "node:assert/strict";
import test from "node:test";
import { buildBaseModelReferencePrompt } from "./prompts";

test("base model reference prompt keeps the shirt blank", () => {
  const prompt = buildBaseModelReferencePrompt("Portrait of Raven");

  assert.match(prompt, /Portrait of Raven/);
  assert.match(prompt, /Full-body neutral studio reference image/);
  assert.match(prompt, /plain black fitted t-shirt with no graphic print/);
});

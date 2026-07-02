import assert from "node:assert/strict";
import test from "node:test";
import { visualAnchorFromAlpha } from "./visual-anchor";

test("returns the visible alpha center instead of the canvas center", () => {
  const data = new Uint8Array(40 * 20 * 4);

  for (let y = 0; y < 20; y++) {
    for (let x = 30; x < 40; x++) {
      data[(y * 40 + x) * 4 + 3] = 255;
    }
  }

  assert.deepEqual(
    visualAnchorFromAlpha({ data, width: 40, height: 20, channels: 4 }),
    { x: 0.875, y: 0.5 }
  );
});

test("falls back to canvas center for fully transparent artwork", () => {
  assert.deepEqual(
    visualAnchorFromAlpha({
      data: new Uint8Array(10 * 10 * 4),
      width: 10,
      height: 10,
      channels: 4,
    }),
    { x: 0.5, y: 0.5 }
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import { canvasPointFromClient, clampBrushSize } from "./mask-editor";

test("maps browser pointer coordinates to canvas pixels", () => {
  const rect = { left: 10, top: 20, width: 200, height: 100 };

  assert.deepEqual(canvasPointFromClient(rect, 1000, 500, 110, 70), {
    x: 500,
    y: 250,
  });
  assert.deepEqual(canvasPointFromClient(rect, 1000, 500, -20, 200), {
    x: 0,
    y: 500,
  });
});

test("clamps brush size to a usable canvas range", () => {
  assert.equal(clampBrushSize(-10), 1);
  assert.equal(clampBrushSize(32), 32);
  assert.equal(clampBrushSize(500), 256);
});

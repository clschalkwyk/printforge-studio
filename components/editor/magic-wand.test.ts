import assert from "node:assert/strict";
import test from "node:test";

class TestImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;

  constructor(data: Uint8ClampedArray, width: number, height: number) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
}

Object.defineProperty(globalThis, "ImageData", {
  value: TestImageData,
  configurable: true,
});

test("adjustBrightnessContrast changes RGB, clamps values, and preserves alpha", async () => {
  const { adjustBrightnessContrast } = await import("./magic-wand");
  const input = new ImageData(
    new Uint8ClampedArray([100, 150, 200, 123, 250, 10, 0, 255]),
    2,
    1
  );

  const output = adjustBrightnessContrast(input, 20, 50);

  assert.deepEqual(Array.from(output.data), [106, 181, 255, 123, 255, 0, 0, 255]);
  assert.deepEqual(Array.from(input.data), [100, 150, 200, 123, 250, 10, 0, 255]);
});

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { detectDarkGarmentPrintArea } from "./print-area-detection";

test("detects a printable box inside a dark shirt body", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "print-area-test-"));
  try {
    const image = path.join(dir, "shirt.png");
    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#e6ebe5"/>
        <path d="M25 38 L75 38 L86 92 L14 92 Z" fill="#111"/>
      </svg>
    `))
      .png()
      .toFile(image);

    assert.deepEqual(await detectDarkGarmentPrintArea(image), {
      printAreaX: 0.282,
      printAreaY: 0.449,
      printAreaWidth: 0.426,
      printAreaHeight: 0.29,
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("returns null when no dark garment region is found", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "print-area-test-"));
  try {
    const image = path.join(dir, "empty.png");
    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: "#eeeeee",
      },
    })
      .png()
      .toFile(image);

    assert.equal(await detectDarkGarmentPrintArea(image), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("detects a printable box on a light garment in a darker scene", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "print-area-test-"));
  try {
    const image = path.join(dir, "light-shirt.png");
    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="260">
        <rect width="200" height="260" fill="#333"/>
        <path d="M55 80 L145 80 L170 250 L30 250 Z" fill="#f6f4ef"/>
      </svg>
    `))
      .png()
      .toFile(image);

    const result = await detectDarkGarmentPrintArea(image);
    assert.notEqual(result, null);
    assert.ok(result.printAreaWidth > 0);
    assert.ok(result.printAreaHeight > 0);
    assert.ok(result.printAreaX >= 0 && result.printAreaX <= 1);
    assert.ok(result.printAreaY >= 0 && result.printAreaY <= 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

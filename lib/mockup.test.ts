import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { overlayArtworkOnModelPhoto } from "./mockup";
import {
  PRINT_AREA_EDGE_CLEARANCE_INCHES,
  PRINT_AREA_HEIGHT_INCHES,
  PRINT_AREA_WIDTH_INCHES,
} from "./composition-settings";

test("overlays artwork on the model photo chest area", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const output = path.join(dir, "output.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 400,
        height: 600,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output);

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const centerIndex = (52 * info.width + 50) * info.channels;
    const collarIndex = (35 * info.width + 50) * info.channels;

    assert.equal(data[centerIndex] > 200, true);
    assert.equal(data[centerIndex + 1] < 50, true);
    assert.equal(data[centerIndex + 2] < 50, true);
    assert.equal(data[collarIndex], 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("uses base shirt luminance when compositing artwork across folds", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "folded-base.png");
    const artwork = path.join(dir, "solid-artwork.png");
    const output = path.join(dir, "fold-aware-output.png");

    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="52" fill="#303030"/>
        <rect y="52" width="100" height="48" fill="#d0d0d0"/>
      </svg>
    `))
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 40,
        height: 20,
        channels: 4,
        background: { r: 220, g: 40, b: 40, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output);

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return data[offset] + data[offset + 1] + data[offset + 2];
    };

    const darkFoldPixel = pixel(50, 48);
    const lightFoldPixel = pixel(50, 56);

    assert.ok(
      darkFoldPixel < lightFoldPixel,
      `expected darker base fold to darken artwork (${darkFoldPixel} < ${lightFoldPixel})`
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("uses explicit composition placement and fold intensity", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const output = path.join(dir, "output.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 10,
        height: 10,
        channels: 4,
        background: { r: 180, g: 20, b: 20, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.3,
      centerY: 0.4,
      scale: 0.2,
      rotation: 0,
      foldIntensity: 0,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]];
    };

    const printableAreaLeft = 0.31;
    const printableAreaTop = 0.41;
    const printableAreaWidth = 0.38;
    const printableAreaHeight = 0.42;
    const marginX =
      (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_WIDTH_INCHES) *
      printableAreaWidth;
    const marginY =
      (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_HEIGHT_INCHES) *
      printableAreaHeight;
    const safeLeft = Math.round(info.width * (printableAreaLeft + marginX));
    const safeTop = Math.round(info.height * (printableAreaTop + marginY));
    const artworkHalf = Math.round(Math.min(info.width, info.height) * 0.2 / 2);
    const expectedLeft = safeLeft + artworkHalf;
    const expectedTop = safeTop + artworkHalf;
    const sampleX = Math.max(0, Math.min(info.width - 1, expectedLeft));
    const sampleY = Math.max(0, Math.min(info.height - 1, expectedTop));

    assert.deepEqual(pixel(sampleX, sampleY), [180, 20, 20]);
    assert.deepEqual(pixel(10, 10), [0, 0, 0]);
    const hasArtwork = (() => {
      for (let y = safeTop; y < safeTop + 30 && y < info.height; y++) {
        for (let x = safeLeft; x < safeLeft + 30 && x < info.width; x++) {
          const sample = pixel(x, y);
          if (sample[0] > 120 && sample[1] < 60 && sample[2] < 60) {
            return true;
          }
        }
      }
      return false;
    })();
    assert.equal(hasArtwork, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("applies brightness and contrast to composited artwork", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const defaultOut = path.join(dir, "default.png");
    const brightOut = path.join(dir, "bright.png");
    const contrastOut = path.join(dir, "contrast.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 190, g: 20, b: 20, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, defaultOut, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.2,
      rotation: 0,
      foldIntensity: 0,
      brightness: 1,
      contrast: 1,
    });

    await overlayArtworkOnModelPhoto(base, artwork, brightOut, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.2,
      rotation: 0,
      foldIntensity: 0,
      brightness: 1.6,
      contrast: 1,
    });

    await overlayArtworkOnModelPhoto(base, artwork, contrastOut, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.2,
      rotation: 0,
      foldIntensity: 0,
      brightness: 1,
      contrast: 1.4,
    });

    const readRed = async (target: string) => {
      const { data, info } = await sharp(target)
        .raw()
        .toBuffer({ resolveWithObject: true });
      const offset = (50 * info.width + 50) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]] as const;
    };

    const defaultPixel = await readRed(defaultOut);
    const brightPixel = await readRed(brightOut);
    const contrastPixel = await readRed(contrastOut);

    assert.ok(brightPixel[0] > defaultPixel[0]);
    assert.ok(contrastPixel[0] >= defaultPixel[0]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("increases fold shaping as foldIntensity rises", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "fold-base.png");
    const artwork = path.join(dir, "artwork.png");
    const low = path.join(dir, "low-fold.png");
    const high = path.join(dir, "high-fold.png");

    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#303030"/>
        <rect y="50" width="100" height="50" fill="#dddddd"/>
      </svg>
    `))
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 10,
        height: 20,
        channels: 4,
        background: { r: 220, g: 30, b: 30, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, low, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.4,
      foldIntensity: 0,
    });
    await overlayArtworkOnModelPhoto(base, artwork, high, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.4,
      foldIntensity: 1.2,
    });

    const lowResult = await sharp(low).raw().toBuffer({ resolveWithObject: true });
    const highResult = await sharp(high).raw().toBuffer({ resolveWithObject: true });
    const pixel = (payload: Buffer, x: number, y: number) => {
      const offset = (y * 100 + x) * 4;
      return payload[offset];
    };

    const lowDarkFold = pixel(lowResult.data, 50, 45);
    const lowLightFold = pixel(lowResult.data, 50, 55);
    const highDarkFold = pixel(highResult.data, 50, 45);
    const highLightFold = pixel(highResult.data, 50, 55);
    const lowContrast = lowLightFold - lowDarkFold;
    const highContrast = highLightFold - highDarkFold;

    assert.ok(highContrast > lowContrast, "expected fold contrast to increase");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("automatically clips design to dark garment area when no mask is provided", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "split-base.png");
    const artwork = path.join(dir, "artwork.png");
    const output = path.join(dir, "auto-mask-output.png");

    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#ffffff"/>
        <rect x="60" y="0" width="40" height="100" fill="#101010"/>
      </svg>
    `))
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 220, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.65,
      centerY: 0.5,
      scale: 0.3,
      foldIntensity: 0.8,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const whiteSidePixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]];
    };
    const onShirtPixel = whiteSidePixel(68, 50);
    const onShirtFallbackPixel = whiteSidePixel(62, 50);
    const offShirtPixel = whiteSidePixel(20, 50);
    const offShirtFallbackPixel = whiteSidePixel(25, 50);
    assert.equal(
      onShirtPixel[0] < 120 && onShirtFallbackPixel[0] < 120,
      true
    );
    assert.equal(offShirtPixel.every((channel) => channel > 240), true);
    assert.equal(offShirtFallbackPixel.every((channel) => channel > 240), true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("anchors asymmetrical artwork by visual center instead of canvas center", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "padded-artwork.png");
    const output = path.join(dir, "visual-center-output.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="40" height="20">
        <rect width="40" height="20" fill="transparent"/>
        <rect x="30" y="0" width="10" height="20" fill="rgb(255,0,0)"/>
      </svg>
    `))
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.4,
      foldIntensity: 0,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]];
    };

    assert.deepEqual(pixel(50, 50), [255, 0, 0]);
    assert.deepEqual(pixel(65, 50), [0, 0, 0]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("uses a full-size mask image to occlude artwork", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const mask = path.join(dir, "mask.png");
    const output = path.join(dir, "output.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await sharp(Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="white"/>
        <rect x="45" y="45" width="10" height="10" fill="black"/>
      </svg>
    `))
      .png()
      .toFile(mask);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.2,
      foldIntensity: 0,
      maskPath: mask,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]];
    };

    assert.deepEqual(pixel(50, 50), [0, 0, 0]);
    assert.deepEqual(pixel(42, 50), [255, 0, 0]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("falls back to full placement when no dark garment region is detected", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "light-base.png");
    const artwork = path.join(dir, "bright-artwork.png");
    const output = path.join(dir, "bright-output.png");

    await sharp({
      create: {
        width: 80,
        height: 80,
        channels: 4,
        background: { r: 240, g: 240, b: 240, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 30,
        height: 30,
        channels: 4,
        background: { r: 240, g: 80, b: 80, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.4,
      foldIntensity: 0.6,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    let foundArtwork = false;
    for (let y = 32; y < 48; y++) {
      for (let x = 32; x < 48; x++) {
        const offset = (y * info.width + x) * info.channels;
        const red = data[offset];
        const green = data[offset + 1];
        const blue = data[offset + 2];
        if (red > 200 && green < 140 && blue < 140) {
          foundArtwork = true;
          break;
        }
      }
      if (foundArtwork) break;
    }

    assert.equal(foundArtwork, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("renders deterministically for identical source inputs", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const first = path.join(dir, "output-1.png");
    const second = path.join(dir, "output-2.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 200, g: 10, b: 90, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, first, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.3,
      foldIntensity: 0.7,
    });
    await overlayArtworkOnModelPhoto(base, artwork, second, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.3,
      foldIntensity: 0.7,
    });

    assert.equal(
      (await readFile(first)).compare(await readFile(second)),
      0
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("keeps rotated artwork within source bounds without clipping", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const output = path.join(dir, "rotated-bounds-output.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.8,
      rotation: 45,
      foldIntensity: 0,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    let redPixels = 0;
    for (let i = 0; i < data.length; i += info.channels) {
      if (data[i] > 200 && data[i + 1] < 40 && data[i + 2] < 40) {
        redPixels += 1;
      }
    }

    assert.ok(redPixels > 100, "expected rotated artwork to remain visible");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("keeps artwork placement inside the printable box when constrained", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const output = path.join(dir, "print-area-constrained-output.png");

    await sharp({
      create: {
        width: 120,
        height: 120,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 220, g: 20, b: 20, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.1,
      centerY: 0.1,
      scale: 0.2,
      foldIntensity: 0,
      printAreaX: 0.5,
      printAreaY: 0.5,
      printAreaWidth: 0.25,
      printAreaHeight: 0.25,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]];
    };

    const clearanceX =
      (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_WIDTH_INCHES) * 0.25;
    const clearanceY =
      (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_HEIGHT_INCHES) * 0.25;
    const safeLeft = Math.round(
      info.width * (0.5 + clearanceX)
    );
    const safeTop = Math.round(
      info.height * (0.5 + clearanceY)
    );
    const safeRight = Math.round(
      info.width * (0.75 - clearanceX)
    );
    const safeBottom = Math.round(
      info.height * (0.75 - clearanceY)
    );
    const hasArtwork = (() => {
      for (let y = safeTop; y <= safeBottom; y++) {
        for (let x = safeLeft; x <= safeRight; x++) {
          const sample = pixel(x, y);
          if (sample[0] > 150 && sample[1] < 80 && sample[2] < 80) {
            return true;
          }
        }
      }
      return false;
    })();

    assert.equal(hasArtwork, true);
    assert.deepEqual(pixel(10, 10), [0, 0, 0]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("keeps generated output at least 0.5 in inside the printable boundary", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mockup-test-"));
  try {
    const base = path.join(dir, "base.png");
    const artwork = path.join(dir, "artwork.png");
    const output = path.join(dir, "clearance-output.png");

    await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toFile(base);

    await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 220, g: 20, b: 20, alpha: 1 },
      },
    })
      .png()
      .toFile(artwork);

    await overlayArtworkOnModelPhoto(base, artwork, output, {
      centerX: 0.01,
      centerY: 0.01,
      scale: 0.8,
      foldIntensity: 0,
      printAreaX: 0,
      printAreaY: 0,
      printAreaWidth: 1,
      printAreaHeight: 1,
    });

    const { data, info } = await sharp(output)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const offset = (y * info.width + x) * info.channels;
      return [data[offset], data[offset + 1], data[offset + 2]];
    };

    assert.deepEqual(pixel(0, 0), [0, 0, 0]);
    assert.deepEqual(pixel(6, 6), [220, 20, 20]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

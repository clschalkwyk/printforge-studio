export type Point = { x: number; y: number };
export type Rgba = [number, number, number, number];

export type WandMode = "connected" | "global";

export function colorDistance(a: Rgba, b: Rgba) {
  return Math.sqrt(
    (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  );
}

/**
 * Selection strength for a pixel at `dist` from the seed color.
 *
 * - Fully selected (255) inside the feather-free core (dist <= tolerance - feather).
 * - Ramps linearly down to 0 across the feather band, so anti-aliased edge pixels
 *   get *partial* selection → partial deletion → no hard halo.
 * - 0 beyond the tolerance.
 *
 * `feather` is in color-distance units (same scale as tolerance, 0–441 for RGB).
 */
function selectionStrength(dist: number, tolerance: number, feather: number): number {
  if (dist > tolerance) return 0;
  if (feather <= 0 || dist <= tolerance - feather) return 255;
  return Math.round((255 * (tolerance - dist)) / feather);
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export interface WandOptions {
  mode?: WandMode;
  /** Soft-edge width in color-distance units (0 = hard edge). */
  feather?: number;
  /** When true, fully-transparent pixels are never selected. */
  ignoreTransparent?: boolean;
}

/**
 * Build a selection mask of `seed`-colored pixels.
 *
 * - `mode: "connected"` (default) — flood-fill from the seed, selecting the
 *   contiguous region whose color is within `tolerance` of the seed. Classic
 *   magic-wand behaviour.
 * - `mode: "global"` — select *every* pixel in the image within `tolerance` of
 *   the seed color, regardless of position. This is "select by color": one click
 *   on black selects all black everywhere (backgrounds, shadows, line art).
 *
 * The returned ImageData is a pink overlay whose alpha channel carries the
 * selection strength (0–255); it doubles as the preview and the deletion mask.
 */
export function magicWandSelect(
  imageData: ImageData,
  seed: Point,
  tolerance: number,
  options: WandOptions = {}
): ImageData {
  const { width, height, data } = imageData;
  const mode = options.mode ?? "connected";
  const feather = Math.max(0, options.feather ?? 0);
  const ignoreTransparent = options.ignoreTransparent ?? true;

  // One RGBA pixel (4 bytes) per cell — required so the result can be wrapped
  // in an ImageData and so the per-channel writes below stay in bounds.
  const mask = new Uint8ClampedArray(width * height * 4);
  const seedOffset = (seed.y * width + seed.x) * 4;
  const seedColor: Rgba = [
    data[seedOffset],
    data[seedOffset + 1],
    data[seedOffset + 2],
    data[seedOffset + 3],
  ];

  // Clicking empty space (fully transparent) selects nothing useful.
  if (ignoreTransparent && seedColor[3] === 0) {
    return new ImageData(mask, width, height);
  }

  function paint(idx: number, strength: number) {
    if (strength <= 0) return;
    mask[idx * 4 + 0] = 255; // R
    mask[idx * 4 + 1] = 0; // G
    mask[idx * 4 + 2] = 128; // B
    mask[idx * 4 + 3] = strength; // A = selection strength
  }

  if (mode === "global") {
    for (let i = 0; i < width * height; i++) {
      const o = i * 4;
      if (ignoreTransparent && data[o + 3] === 0) continue;
      const pixel: Rgba = [data[o], data[o + 1], data[o + 2], data[o + 3]];
      paint(i, selectionStrength(colorDistance(seedColor, pixel), tolerance, feather));
    }
    return new ImageData(mask, width, height);
  }

  // Connected flood fill, 4-neighbour, gated by color distance to the seed.
  const stack: Point[] = [seed];
  const visited = new Uint8Array(width * height);
  const startIndex = seed.y * width + seed.x;
  visited[startIndex] = 1;
  paint(startIndex, selectionStrength(0, tolerance, feather));

  while (stack.length > 0) {
    const { x, y } = stack.pop()!;
    const neighbors = [
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 },
    ];

    for (const n of neighbors) {
      if (n.x < 0 || n.x >= width || n.y < 0 || n.y >= height) continue;
      const idx = n.y * width + n.x;
      if (visited[idx]) continue;

      const offset = idx * 4;
      if (ignoreTransparent && data[offset + 3] === 0) continue;

      const pixel: Rgba = [
        data[offset],
        data[offset + 1],
        data[offset + 2],
        data[offset + 3],
      ];
      const dist = colorDistance(seedColor, pixel);

      if (dist <= tolerance) {
        visited[idx] = 1;
        paint(idx, selectionStrength(dist, tolerance, feather));
        stack.push(n);
      }
    }
  }

  return new ImageData(mask, width, height);
}

/**
 * Apply a (possibly soft) selection mask to `imageData`, deleting selected
 * pixels. Fully-selected pixels become transparent; partially-selected edge
 * pixels have their alpha scaled down proportionally, producing a feathered
 * edge instead of a hard halo.
 */
export function deleteSelected(imageData: ImageData, mask: ImageData): ImageData {
  const { width, height } = imageData;
  const out = new ImageData(new Uint8ClampedArray(imageData.data), width, height);

  for (let i = 0; i < width * height; i++) {
    const strength = mask.data[i * 4 + 3];
    if (strength <= 0) continue;
    if (strength >= 255) {
      out.data[i * 4 + 3] = 0;
    } else {
      const origAlpha = out.data[i * 4 + 3];
      out.data[i * 4 + 3] = Math.round((origAlpha * (255 - strength)) / 255);
    }
  }

  return out;
}

/**
 * One-step color deletion: select pixels matching `seed` and make them transparent.
 * Equivalent to `deleteSelected(imageData, magicWandSelect(...))`.
 */
export function deleteByColor(
  imageData: ImageData,
  seed: Point,
  tolerance: number,
  options: WandOptions = {}
): ImageData {
  const mask = magicWandSelect(imageData, seed, tolerance, options);
  return deleteSelected(imageData, mask);
}

export function adjustBrightnessContrast(
  imageData: ImageData,
  brightness: number,
  contrast: number
): ImageData {
  const out = new ImageData(
    new Uint8ClampedArray(imageData.data),
    imageData.width,
    imageData.height
  );
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));

  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = clampByte(factor * (out.data[i] - 128) + 128 + brightness);
    out.data[i + 1] = clampByte(factor * (out.data[i + 1] - 128) + 128 + brightness);
    out.data[i + 2] = clampByte(factor * (out.data[i + 2] - 128) + 128 + brightness);
  }

  return out;
}

export function imageDataToPngBlob(imageData: ImageData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(imageData, 0, 0);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), "image/png");
  });
}

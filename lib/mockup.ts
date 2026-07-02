import sharp from "sharp";
import fs from "fs/promises";
import path from "path";
import {
  type CompositionSettings,
  sanitizeCompositionSettings,
  PRINT_AREA_EDGE_CLEARANCE_INCHES,
  PRINT_AREA_HEIGHT_INCHES,
  PRINT_AREA_WIDTH_INCHES,
} from "./composition-settings";
import { MOCKUP_DIR, ensureUploadDirs, toAbsPath } from "./storage";
import { visualAnchorFromAlpha } from "./visual-anchor";

const TEMPLATE_WIDTH = 1024;
const TEMPLATE_HEIGHT = 1024;

function tShirtSvg(color: "white" | "black") {
  const fill = color === "white" ? "#f5f5f5" : "#1a1a1a";
  const stroke = color === "white" ? "#e5e5e5" : "#333333";
  const shadow = color === "white" ? "#e0e0e0" : "#0f0f0f";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TEMPLATE_WIDTH}" height="${TEMPLATE_HEIGHT}" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#808080"/>
    <!-- Neck label area -->
    <path d="M 380 160 Q 512 260 644 160 L 644 220 Q 512 310 380 220 Z" fill="#666666"/>
    <!-- Main shirt shape -->
    <path d="M 380 220
             L 260 280
             L 220 380
             L 300 420
             L 360 360
             L 360 900
             Q 512 930 664 900
             L 664 360
             L 724 420
             L 804 380
             L 764 280
             L 644 220
             Q 512 310 380 220 Z"
          fill="${fill}" stroke="${stroke}" stroke-width="4"/>
    <!-- Simple fabric shading -->
    <path d="M 360 360 Q 430 500 360 720" fill="none" stroke="${shadow}" stroke-width="20" opacity="0.15" stroke-linecap="round"/>
    <path d="M 664 360 Q 594 500 664 720" fill="none" stroke="${shadow}" stroke-width="20" opacity="0.15" stroke-linecap="round"/>
    <path d="M 380 220 Q 512 310 644 220" fill="none" stroke="${stroke}" stroke-width="6"/>
  </svg>`;
}

async function ensureTemplate(color: "white" | "black") {
  const templatePath = path.join(MOCKUP_DIR, `template-${color}.png`);
  try {
    await fs.access(templatePath);
  } catch {
    await sharp(Buffer.from(tShirtSvg(color)))
      .png()
      .toFile(templatePath);
  }
  return templatePath;
}

type ShirtTemplate = {
  id: string;
  color: string;
  imagePath: string | null;
};

function clampChannel(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function clamp01(value: number) {
  return clamp(value, 0, 1);
}

function clampToBounds(value: number, min: number, max: number) {
  return clamp(value, min, Math.max(min, max));
}

function clampToPlacementBox(params: {
  value: number;
  boxStart: number;
  boxEnd: number;
  extent: number;
  fallbackMin: number;
  fallbackMax: number;
}) {
  const { value, boxStart, boxEnd, extent, fallbackMin, fallbackMax } = params;
  if (extent <= 0) {
    return clamp(value, fallbackMin, fallbackMax);
  }

  if (extent > boxEnd - boxStart) {
    return clampToBounds(value, fallbackMin, fallbackMax);
  }

  return clampToBounds(value, boxStart, boxEnd - extent);
}

function buildShirtCoverageMask(luminance: Float32Array, width: number, height: number) {
  const size = luminance.length;
  const histogram = new Uint32Array(256);
  const mask = new Float32Array(size);
  let total = 0;
  let darkPixelCount = 0;
  let minValue = 255;
  let maxValue = 0;

  for (let i = 0; i < size; i++) {
    const value = luminance[i];
    const bucket = clamp(Math.round(value), 0, 255);
    histogram[bucket]++;
    total += value;
    minValue = Math.min(minValue, bucket);
    maxValue = Math.max(maxValue, bucket);
    if (value < 120) darkPixelCount++;
  }

  const average = total / size;
  const darkRatio = darkPixelCount / size;
  const hasDarkRegion = darkRatio > 0.03 || average < 120;
  const narrowRange = maxValue - minValue < 12;
  if (!hasDarkRegion || narrowRange) {
    mask.fill(1);
    return mask;
  }

  const threshold = clamp(computeOtsuThreshold(histogram, size), 12, 243);
  const feather = 18;
  const centerRegionRadius = Math.max(6, Math.floor(Math.min(width, height) * 0.16));
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  let centerLower = 0;
  let centerUpper = 0;

  for (let y = Math.max(0, centerY - centerRegionRadius);
    y < Math.min(height, centerY + centerRegionRadius);
    y++) {
    const rowOffset = y * width;
    for (let x = Math.max(0, centerX - centerRegionRadius);
      x < Math.min(width, centerX + centerRegionRadius);
      x++) {
      if (luminance[rowOffset + x] <= threshold) {
        centerLower++;
      } else {
        centerUpper++;
      }
    }
  }

  const chooseLower = centerLower >= centerUpper;

  for (let i = 0; i < size; i++) {
    const value = luminance[i];
    if ((chooseLower && value <= threshold - feather) || (!chooseLower && value >= threshold + feather)) {
      mask[i] = 1;
      continue;
    }

    if ((chooseLower && value >= threshold + feather) || (!chooseLower && value <= threshold - feather)) {
      mask[i] = 0;
      continue;
    }

    const ramp = 1 - clamp01((value - (threshold - feather)) / (feather * 2));
    mask[i] = chooseLower ? ramp : 1 - ramp;
  }

  const region = buildSeededGarmentRegionMask(mask, width, height, centerX, centerY);
  for (let i = 0; i < size; i++) {
    if (!region[i]) {
      mask[i] *= 0.25;
    }
  }

  return mask;
}

function computeOtsuThreshold(histogram: Uint32Array, sampleCount: number) {
  let sum = 0;
  let sumB = 0;
  let wB = 0;
  let wF = 0;
  let maxBetweenVar = -1;
  let threshold = 128;

  for (let i = 0; i < histogram.length; i++) {
    sum += i * histogram[i];
  }

  for (let i = 0; i < histogram.length; i++) {
    wB += histogram[i];
    if (wB === 0) continue;
    wF = sampleCount - wB;
    if (wF === 0) break;

    sumB += i * histogram[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxBetweenVar) {
      maxBetweenVar = betweenVar;
      threshold = i;
    }
  }

  return threshold;
}

function buildSeededGarmentRegionMask(
  softness: Float32Array,
  width: number,
  height: number,
  centerX: number,
  centerY: number
) {
  const size = softness.length;
  const region = new Uint8Array(size);
  const queueX: number[] = [];
  const queueY: number[] = [];
  const visited = new Uint8Array(size);
  let seedX = centerX;
  let seedY = centerY;
  let seedValue = softness[centerY * width + centerX];

  if (seedValue < 0.5) {
    const radius = Math.max(4, Math.floor(Math.min(width, height) * 0.14));
    let bestValue = seedValue;
    for (let y = Math.max(0, centerY - radius); y < Math.min(height, centerY + radius); y++) {
      const rowOffset = y * width;
      for (let x = Math.max(0, centerX - radius); x < Math.min(width, centerX + radius); x++) {
        const value = softness[rowOffset + x];
        if (value > bestValue) {
          bestValue = value;
          seedX = x;
          seedY = y;
        }
      }
    }
    seedValue = softness[seedY * width + seedX];
  }

  if (seedValue < 0.45) return region;

  queueX.push(seedX);
  queueY.push(seedY);
  visited[seedY * width + seedX] = 1;

  while (queueX.length > 0) {
    const x = queueX.pop()!;
    const y = queueY.pop()!;
    const index = y * width + x;
    region[index] = 1;

    const left = x - 1;
    if (left >= 0) {
      const leftIndex = index - 1;
      if (!visited[leftIndex] && softness[leftIndex] > 0.5) {
        visited[leftIndex] = 1;
        queueX.push(left);
        queueY.push(y);
      }
    }

    const right = x + 1;
    if (right < width) {
      const rightIndex = index + 1;
      if (!visited[rightIndex] && softness[rightIndex] > 0.5) {
        visited[rightIndex] = 1;
        queueX.push(right);
        queueY.push(y);
      }
    }

    const up = y - 1;
    if (up >= 0) {
      const upIndex = index - width;
      if (!visited[upIndex] && softness[upIndex] > 0.5) {
        visited[upIndex] = 1;
        queueX.push(x);
        queueY.push(up);
      }
    }

    const down = y + 1;
    if (down < height) {
      const downIndex = index + width;
      if (!visited[downIndex] && softness[downIndex] > 0.5) {
        visited[downIndex] = 1;
        queueX.push(x);
        queueY.push(down);
      }
    }
  }

  return region;
}

function buildFoldMap(luminance: Float32Array, width: number, height: number) {
  const size = luminance.length;
  const edges = new Float32Array(size);
  const samples: number[] = [];

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;

    for (let x = 0; x < width; x++) {
      const index = rowOffset + x;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        edges[index] = 0;
        continue;
      }

      const u1 = luminance[rowOffset - width + x - 1];
      const u2 = luminance[rowOffset - width + x];
      const u3 = luminance[rowOffset - width + x + 1];
      const m1 = luminance[rowOffset + x - 1];
      const m3 = luminance[rowOffset + x + 1];
      const d1 = luminance[rowOffset + width + x - 1];
      const d2 = luminance[rowOffset + width + x];
      const d3 = luminance[rowOffset + width + x + 1];
      const gradX =
        -1 * u1 +
        1 * u3 +
        -2 * m1 +
        2 * m3 +
        -1 * d1 +
        1 * d3;
      const gradY =
        -1 * u1 +
        -2 * u2 +
        -1 * u3 +
        d1 +
        2 * d2 +
        d3;

      const edge = Math.hypot(gradX, gradY);
      edges[index] = edge / 1020;
      samples.push(edges[index]);
    }
  }

  if (samples.length === 0) return edges;

  const low = percentileFromFloat32(samples, 0.05);
  const high = percentileFromFloat32(samples, 0.98);
  const span = Math.max(high - low, 0.0001);

  for (let i = 0; i < size; i++) {
    edges[i] = clamp01((edges[i] - low) / span);
  }

  return edges;
}

function percentileFromFloat32(values: number[], p: number) {
  const size = values.length;
  if (size === 0) return 0;

  const sorted = values.slice().sort((left, right) => left - right);
  const index = Math.max(0, Math.min(size - 1, Math.floor(size * p)));
  return sorted[index];
}

function rotatedBounds(width: number, height: number, rotation: number) {
  const radians = (Math.abs(rotation) * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));

  return {
    width: Math.ceil(width * cos + height * sin),
    height: Math.ceil(width * sin + height * cos),
  };
}

function rotatePointInBounds(params: {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}) {
  const { x, y, width, height, rotation } = params;
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const bounds = rotatedBounds(width, height, rotation);
  const dx = x - width / 2;
  const dy = y - height / 2;

  return {
    x: bounds.width / 2 + dx * cos - dy * sin,
    y: bounds.height / 2 + dx * sin + dy * cos,
  };
}

async function artworkVisualAnchor(params: {
  artworkPath: string;
  resizedWidth: number;
  resizedHeight: number;
  rotation: number;
}) {
  const { artworkPath, resizedWidth, resizedHeight, rotation } = params;
  const { data, info } = await sharp(artworkPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const anchor = visualAnchorFromAlpha({
    data,
    width: info.width,
    height: info.height,
    channels: info.channels,
  });

  return rotatePointInBounds({
    x: anchor.x * resizedWidth,
    y: anchor.y * resizedHeight,
    width: resizedWidth,
    height: resizedHeight,
    rotation,
  });
}

async function applyBaseImageShading(params: {
  sourcePath: string;
  artworkPath: string;
  maskPath?: string | null;
  left: number;
  top: number;
  width: number;
  height: number;
  rotation: number;
  foldIntensity: number;
  brightness: number;
  contrast: number;
}) {
  const {
    sourcePath,
    artworkPath,
    maskPath,
    left,
    top,
    width,
    height,
    rotation,
    foldIntensity,
    brightness,
    contrast,
  } = params;
  const artwork = await sharp(artworkPath)
    .ensureAlpha()
    .resize(width, height, { fit: "inside" })
    .rotate(rotation, {
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const patch = await sharp(sourcePath)
    .extract({
      left,
      top,
      width: artwork.info.width,
      height: artwork.info.height,
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mask = maskPath
    ? await sharp(maskPath)
        .extract({
          left,
          top,
          width: artwork.info.width,
          height: artwork.info.height,
        })
        .raw()
        .toBuffer({ resolveWithObject: true })
    : null;

  const luminance = new Float32Array(artwork.info.width * artwork.info.height);
  let total = 0;
  for (let i = 0; i < luminance.length; i++) {
    const base = i * patch.info.channels;
    const value =
      patch.data[base] * 0.2126 +
      patch.data[base + 1] * 0.7152 +
      patch.data[base + 2] * 0.0722;
    luminance[i] = value;
    total += value;
  }

  const autoMask = buildShirtCoverageMask(
    luminance,
    artwork.info.width,
    artwork.info.height
  );
  const foldMap = buildFoldMap(
    luminance,
    artwork.info.width,
    artwork.info.height
  );
  const mean = total / luminance.length;
  let variance = 0;
  for (const value of luminance) variance += (value - mean) ** 2;
  const contrastSpread = Math.max(Math.sqrt(variance / luminance.length), 12);
  const out = Buffer.alloc(artwork.info.width * artwork.info.height * 4);

  for (let i = 0; i < luminance.length; i++) {
    const artworkBase = i * artwork.info.channels;
    const outBase = i * 4;
    const fold = (luminance[i] - mean) / contrastSpread;
    const foldContrast = Math.max(
      -0.18,
      Math.min(0.18, fold * 0.14 * foldIntensity)
    );
    const seamFactor =
      foldIntensity > 0 ? 1 - foldMap[i] * 0.2 * foldIntensity : 1;
    const baseFactor = clamp(1 + foldContrast, 0.82, 1.18);
    const factor = clamp(baseFactor * clamp(seamFactor, 0.7, 1), 0.72, 1.22);

    const applyImageTone = (channel: number) => {
      const folded = channel * factor;
      const adjusted = (folded - 128) * contrast + 128;
      return clampChannel(adjusted * brightness);
    };

    out[outBase] = applyImageTone(artwork.data[artworkBase]);
    out[outBase + 1] = applyImageTone(artwork.data[artworkBase + 1]);
    out[outBase + 2] = applyImageTone(artwork.data[artworkBase + 2]);
    const artworkAlpha = artwork.data[artworkBase + 3] ?? 255;
    if (mask) {
      const maskBase = i * mask.info.channels;
      const maskLuminance =
        mask.data[maskBase] * 0.2126 +
        mask.data[maskBase + 1] * 0.7152 +
        mask.data[maskBase + 2] * 0.0722;
      out[outBase + 3] = clampChannel(artworkAlpha * (maskLuminance / 255));
    } else if (autoMask[i] < 1) {
      out[outBase + 3] = clampChannel(artworkAlpha * autoMask[i]);
    } else {
      out[outBase + 3] = artworkAlpha;
    }
  }

  return sharp(out, {
    raw: {
      width: artwork.info.width,
      height: artwork.info.height,
      channels: 4,
    },
  })
    .png()
    .toBuffer();
}

export async function generateMockups(
  designId: string,
  artworkPath: string,
  shirt?: ShirtTemplate
) {
  await ensureUploadDirs();

  const variants: { variant: string; outputPath: string }[] = [];
  const designBuf = await sharp(artworkPath).ensureAlpha().toBuffer();
  const designMeta = await sharp(designBuf).metadata();

  // Design is placed on the chest. Target roughly 340x340 px centered on chest.
  const targetSize = 320;
  const designWidth = designMeta.width ?? targetSize;
  const designHeight = designMeta.height ?? targetSize;
  const scale = Math.min(targetSize / designWidth, targetSize / designHeight);
  const resizedWidth = Math.round(designWidth * scale);
  const resizedHeight = Math.round(designHeight * scale);

  const resizedDesign = await sharp(designBuf)
    .resize(resizedWidth, resizedHeight, { fit: "inside" })
    .png()
    .toBuffer();

  // Chest center of 1024x1024 template is roughly (512, 480)
  const left = Math.round((TEMPLATE_WIDTH - resizedWidth) / 2);
  const top = Math.round(480 - resizedHeight / 2);

  const colors = shirt ? [shirt.color === "white" ? "white" : "black"] as const : ["white", "black"] as const;

  for (const color of colors) {
    const templatePath = shirt?.imagePath
      ? toAbsPath(shirt.imagePath)
      : await ensureTemplate(color);

    const variant = shirt ? `shirt-${shirt.id}` : `front-${color}`;
    const frontPath = path.join(MOCKUP_DIR, `${designId}-${variant}-front.png`);
    await sharp(templatePath)
      .composite([{ input: resizedDesign, left, top }])
      .png()
      .toFile(frontPath);

    variants.push({ variant, outputPath: frontPath });
  }

  if (shirt) return variants;

  // Flat lay: simple rectangular product shot with design centered.
  const flatLayPath = path.join(MOCKUP_DIR, `${designId}-flat-lay.png`);
  const canvas = sharp({
    create: {
      width: TEMPLATE_WIDTH,
      height: TEMPLATE_HEIGHT,
      channels: 4,
      background: { r: 240, g: 240, b: 240, alpha: 1 },
    },
  });
  const flatLeft = Math.round((TEMPLATE_WIDTH - resizedWidth) / 2);
  const flatTop = Math.round((TEMPLATE_HEIGHT - resizedHeight) / 2);
  await canvas
    .composite([{ input: resizedDesign, left: flatLeft, top: flatTop }])
    .png()
    .toFile(flatLayPath);

  variants.push({ variant: "flat-lay", outputPath: flatLayPath });

  return variants;
}

export async function overlayArtworkOnModelPhoto(
  sourcePath: string,
  artworkPath: string,
  outputPath: string,
  settings?: CompositionSettings
) {
  const composition = sanitizeCompositionSettings(settings);
  const baseMeta = await sharp(sourcePath).metadata();
  const baseWidth = baseMeta.width ?? TEMPLATE_WIDTH;
  const baseHeight = baseMeta.height ?? TEMPLATE_HEIGHT;
  const targetWidth = Math.round(baseWidth * composition.scale);
  const targetHeight = Math.round(baseHeight * composition.scale);

  const artworkMeta = await sharp(artworkPath).metadata();
  const originalArtworkWidth = artworkMeta.width ?? targetWidth;
  const originalArtworkHeight = artworkMeta.height ?? targetHeight;
  let artworkScale = Math.min(
    targetWidth / originalArtworkWidth,
    targetHeight / originalArtworkHeight
  );
  let scaledArtworkWidth = Math.max(1, Math.round(originalArtworkWidth * artworkScale));
  let scaledArtworkHeight = Math.max(1, Math.round(originalArtworkHeight * artworkScale));
  let { width: artworkWidth, height: artworkHeight } = rotatedBounds(
    scaledArtworkWidth,
    scaledArtworkHeight,
    composition.rotation
  );

  for (let iteration = 0; iteration < 6; iteration++) {
    if (artworkWidth <= baseWidth && artworkHeight <= baseHeight) {
      break;
    }

    // ponytail: iterative clamp is minimal and keeps extraction-safe bounds under rounding.
    const fitScaleByRotation = Math.min(
      (baseWidth - 1) / Math.max(1, artworkWidth),
      (baseHeight - 1) / Math.max(1, artworkHeight),
      1
    );
    artworkScale *= Math.max(0, fitScaleByRotation);
    scaledArtworkWidth = Math.max(1, Math.round(originalArtworkWidth * artworkScale));
    scaledArtworkHeight = Math.max(1, Math.round(originalArtworkHeight * artworkScale));
    ({ width: artworkWidth, height: artworkHeight } = rotatedBounds(
      scaledArtworkWidth,
      scaledArtworkHeight,
      composition.rotation
    ));
    artworkWidth = Math.min(artworkWidth, baseWidth);
    artworkHeight = Math.min(artworkHeight, baseHeight);
  }

  const finalArtworkWidth = scaledArtworkWidth;
  const finalArtworkHeight = scaledArtworkHeight;
  const visualAnchor = await artworkVisualAnchor({
    artworkPath,
    resizedWidth: finalArtworkWidth,
    resizedHeight: finalArtworkHeight,
    rotation: composition.rotation,
  });

  const printableAreaClearanceX =
    (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_WIDTH_INCHES) *
    composition.printAreaWidth;
  const printableAreaClearanceY =
    (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_HEIGHT_INCHES) *
    composition.printAreaHeight;
  const safePrintAreaLeft = Math.round(
    baseWidth * (composition.printAreaX + printableAreaClearanceX)
  );
  const safePrintAreaTop = Math.round(
    baseHeight * (composition.printAreaY + printableAreaClearanceY)
  );
  const safePrintAreaRight = Math.round(
    baseWidth *
      (composition.printAreaX + composition.printAreaWidth - printableAreaClearanceX)
  );
  const safePrintAreaBottom = Math.round(
    baseHeight *
      (composition.printAreaY + composition.printAreaHeight - printableAreaClearanceY)
  );

  // ponytail: fixed chest placement; upgrade to body segmentation when poses vary widely.
  const left = clampToPlacementBox({
    value: Math.round(baseWidth * composition.centerX - visualAnchor.x),
    boxStart: safePrintAreaLeft,
    boxEnd: safePrintAreaRight,
    extent: artworkWidth,
    fallbackMin: 0,
    fallbackMax: Math.max(0, baseWidth - artworkWidth),
  });
  const top = clampToPlacementBox({
    value: Math.round(baseHeight * composition.centerY - visualAnchor.y),
    boxStart: safePrintAreaTop,
    boxEnd: safePrintAreaBottom,
    extent: artworkHeight,
    fallbackMin: 0,
    fallbackMax: Math.max(0, baseHeight - artworkHeight),
  });

  const shadedArtwork = await applyBaseImageShading({
    sourcePath,
    artworkPath,
    maskPath: composition.maskPath,
    left,
    top,
    width: finalArtworkWidth,
    height: finalArtworkHeight,
    rotation: composition.rotation,
    foldIntensity: composition.foldIntensity,
    brightness: composition.brightness,
    contrast: composition.contrast,
  });

  await sharp(sourcePath)
    .composite([{ input: shadedArtwork, left, top }])
    .png()
    .toFile(outputPath);
}

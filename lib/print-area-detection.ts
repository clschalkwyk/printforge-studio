import sharp from "sharp";
import type { CompositionSettings } from "./composition-settings";

type PrintArea = Required<
  Pick<
    CompositionSettings,
    "printAreaX" | "printAreaY" | "printAreaWidth" | "printAreaHeight"
  >
>;

export async function detectDarkGarmentPrintArea(
  imagePath: string
): Promise<PrintArea | null> {
  const { data, info } = await sharp(imagePath)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const searchStartY = Math.floor(height * 0.32);
  const searchEndY = Math.floor(height * 0.95);
  const searchStartX = Math.floor(width * 0.08);
  const searchEndX = Math.floor(width * 0.92);
  const searchArea = (searchEndX - searchStartX) * (searchEndY - searchStartY);
  const pixelLumaValues: number[] = [];

  for (let y = searchStartY; y < searchEndY; y++) {
    for (let x = searchStartX; x < searchEndX; x++) {
      const i = (y * width + x) * channels;
      const luma = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      pixelLumaValues.push(luma);
    }
  }

  const attempts: Array<(luma: number, threshold: number) => boolean> = [
    (luma, threshold) => luma <= threshold,
    (luma, threshold) => luma <= threshold,
    (luma, threshold) => luma >= threshold,
  ];
  const thresholds = [
    78,
    percentile(pixelLumaValues, 0.2),
    percentile(pixelLumaValues, 0.8),
  ];
  const maybeMatch = attempts
    .map((predicate, index) =>
      detectPrintAreaByLuma(
        data,
        width,
        height,
        channels,
        searchStartX,
        searchEndX,
        searchStartY,
        searchEndY,
        searchArea,
        predicate,
        thresholds[index]
      )
    )
    .find((area) => area !== null);

  if (!maybeMatch) {
    return null;
  }

  const { minX, maxX, minY, maxY, count } = maybeMatch;
  if (count < width * height * 0.02) {
    return null;
  }

  const shirtX = minX / width;
  const shirtY = minY / height;
  const shirtWidth = (maxX - minX) / width;
  const shirtHeight = (maxY - minY) / height;

  // ponytail: fallback detector keeps heuristics simple; replace with full garment segmentation when mixed colors/outerwear matters.
  return {
    printAreaX: round(shirtX + shirtWidth * 0.2),
    printAreaY: round(shirtY + shirtHeight * 0.13),
    printAreaWidth: round(shirtWidth * 0.6),
    printAreaHeight: round(shirtHeight * 0.548),
  };
}

function detectPrintAreaByLuma(
  data: Buffer,
  width: number,
  height: number,
  channels: number,
  xStart: number,
  xEnd: number,
  yStart: number,
  yEnd: number,
  searchArea: number,
  predicate: (luma: number, threshold: number) => boolean,
  threshold: number
): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  count: number;
} | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;

  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const i = (y * width + x) * channels;
      const luma = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      if (!predicate(luma, threshold)) continue;

      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      count++;
    }
  }

  if (count === 0 || maxX <= minX || maxY <= minY) {
    return null;
  }

  const bboxW = maxX - minX + 1;
  const bboxH = maxY - minY + 1;
  if (
    bboxW < width * 0.1 ||
    bboxH < height * 0.2 ||
    count < searchArea * 0.02 ||
    count > searchArea * 0.7
  ) {
    return null;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    count,
  };
}

function percentile(values: number[], p: number) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.max(0, Math.min(values.length - 1, Math.floor(values.length * p)));
  return sorted[index];
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

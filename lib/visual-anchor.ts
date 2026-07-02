export type VisualAnchor = {
  x: number;
  y: number;
};

export function visualAnchorFromAlpha(params: {
  data: Uint8Array | Uint8ClampedArray | Buffer;
  width: number;
  height: number;
  channels: number;
  alphaThreshold?: number;
}): VisualAnchor {
  const { data, width, height, channels, alphaThreshold = 10 } = params;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * channels + 3] ?? 255;
      if (alpha <= alphaThreshold) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0.5, y: 0.5 };
  }

  return {
    x: (minX + maxX + 1) / 2 / width,
    y: (minY + maxY + 1) / 2 / height,
  };
}

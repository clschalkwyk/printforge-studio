type CanvasRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function canvasPointFromClient(
  rect: CanvasRect,
  canvasWidth: number,
  canvasHeight: number,
  clientX: number,
  clientY: number
) {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };

  return {
    x: Math.round(
      clamp((clientX - rect.left) / rect.width, 0, 1) * canvasWidth
    ),
    y: Math.round(
      clamp((clientY - rect.top) / rect.height, 0, 1) * canvasHeight
    ),
  };
}

export function clampBrushSize(value: number) {
  return Math.round(clamp(Number.isFinite(value) ? value : 1, 1, 256));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

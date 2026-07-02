"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Brush, Check, Eraser, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { canvasPointFromClient, clampBrushSize } from "@/lib/mask-editor";

type MaskEditorProps = {
  ready: boolean;
  baseImagePath?: string | null;
  savedMaskPath?: string | null;
  draftMaskFile: File | null;
  clearMask: boolean;
  onMaskFileChange: (file: File | null) => void;
  onClearMask: () => void;
};

type MaskMode = "paint" | "erase";

export function MaskEditor({
  ready,
  baseImagePath,
  savedMaskPath,
  draftMaskFile,
  clearMask,
  onMaskFileChange,
  onClearMask,
}: MaskEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [mode, setMode] = useState<MaskMode>("paint");
  const [brushSize, setBrushSize] = useState(48);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!ready || !canvas || !canvas.width) return;
    if (draftMaskFile) {
      void drawMaskFile(canvas, draftMaskFile);
      return;
    }
    resetCanvas(canvas, clearMask ? null : savedMaskPath);
  }, [ready, baseImagePath, savedMaskPath, draftMaskFile, clearMask]);

  function handleBaseLoad(event: React.SyntheticEvent<HTMLImageElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const image = event.currentTarget;
    canvas.width = image.naturalWidth || 1024;
    canvas.height = image.naturalHeight || 1024;
    if (draftMaskFile) {
      void drawMaskFile(canvas, draftMaskFile);
      return;
    }
    resetCanvas(canvas, clearMask ? null : savedMaskPath);
  }

  function paint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const point = canvasPointFromClient(
      canvas.getBoundingClientRect(),
      canvas.width,
      canvas.height,
      event.clientX,
      event.clientY
    );
    const lastPoint = lastPointRef.current ?? point;
    const size = clampBrushSize(brushSize);

    context.strokeStyle = mode === "paint" ? "#000" : "#fff";
    context.fillStyle = context.strokeStyle;
    context.lineWidth = size;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(lastPoint.x, lastPoint.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    context.beginPath();
    context.arc(point.x, point.y, size / 2, 0, Math.PI * 2);
    context.fill();
    lastPointRef.current = point;
  }

  function startPainting(event: PointerEvent<HTMLCanvasElement>) {
    if (!ready) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    paintingRef.current = true;
    lastPointRef.current = null;
    paint(event);
  }

  function continuePainting(event: PointerEvent<HTMLCanvasElement>) {
    if (!paintingRef.current) return;
    event.preventDefault();
    paint(event);
  }

  function stopPainting(event: PointerEvent<HTMLCanvasElement>) {
    const wasPainting = paintingRef.current;
    paintingRef.current = false;
    lastPointRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (wasPainting) void captureCanvasMask(false);
  }

  async function captureCanvasMask(showToast = true) {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) {
      toast.error("Could not create mask");
      return;
    }

    onMaskFileChange(
      new File([blob], "composition-mask.png", { type: "image/png" })
    );
    if (showToast) toast.success("Mask ready to save");
  }

  async function handleUpload(file: File | null) {
    onMaskFileChange(file);
    if (!file || !canvasRef.current) return;

    const url = URL.createObjectURL(file);
    try {
      await drawMaskSource(canvasRef.current, url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function clearCanvasMask() {
    const canvas = canvasRef.current;
    if (canvas) fillCanvas(canvas);
    onClearMask();
  }

  const status = draftMaskFile
    ? draftMaskFile.name
    : savedMaskPath && !clearMask
    ? "Mask saved"
    : "No mask";

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs">Mask</Label>
        <div className="flex gap-1">
          <Button
            type="button"
            variant={mode === "paint" ? "default" : "outline"}
            size="icon-xs"
            aria-label="Paint mask"
            aria-pressed={mode === "paint"}
            disabled={!ready}
            onClick={() => setMode("paint")}
          >
            <Brush />
          </Button>
          <Button
            type="button"
            variant={mode === "erase" ? "default" : "outline"}
            size="icon-xs"
            aria-label="Erase mask"
            aria-pressed={mode === "erase"}
            disabled={!ready}
            onClick={() => setMode("erase")}
          >
            <Eraser />
          </Button>
        </div>
      </div>

      <div className="relative aspect-square overflow-hidden rounded-md border bg-muted">
        {baseImagePath ? (
          // Existing uploaded files are already public app assets.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={baseImagePath}
            alt=""
            className="h-full w-full object-cover"
            onLoad={handleBaseLoad}
          />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
            Create a model reference image first.
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full touch-none opacity-60 mix-blend-multiply"
          aria-label="Mask canvas"
          onPointerDown={startPainting}
          onPointerMove={continuePainting}
          onPointerUp={stopPainting}
          onPointerCancel={stopPainting}
          onPointerLeave={stopPainting}
        />
      </div>

      <div className="grid grid-cols-[4rem_minmax(0,1fr)_4rem] items-center gap-2">
        <Label className="text-xs">Brush</Label>
        <Input
          type="range"
          min={1}
          max={160}
          step={1}
          value={brushSize}
          disabled={!ready}
          onChange={(event) =>
            setBrushSize(clampBrushSize(Number(event.target.value)))
          }
        />
        <Input
          type="number"
          min={1}
          max={160}
          step={1}
          value={brushSize}
          disabled={!ready}
          className="h-7 px-1 text-xs"
          onChange={(event) =>
            setBrushSize(clampBrushSize(Number(event.target.value)))
          }
        />
      </div>

      <Input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={!ready}
        onChange={(event) => handleUpload(event.target.files?.[0] ?? null)}
      />

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{status}</span>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!ready}
            onClick={() => void captureCanvasMask()}
          >
            <Check />
            Use mask
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!ready}
            onClick={clearCanvasMask}
          >
            <Trash2 />
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}

function fillCanvas(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
}

function resetCanvas(canvas: HTMLCanvasElement, source?: string | null) {
  fillCanvas(canvas);
  if (source) void drawMaskSource(canvas, source);
}

function drawMaskSource(canvas: HTMLCanvasElement, source: string) {
  return new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => {
      fillCanvas(canvas);
      canvas
        .getContext("2d")
        ?.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve();
    };
    image.onerror = () => resolve();
    image.src = source;
  });
}

async function drawMaskFile(canvas: HTMLCanvasElement, file: File) {
  const url = URL.createObjectURL(file);
  try {
    await drawMaskSource(canvas, url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

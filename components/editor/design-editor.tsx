"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import {
  adjustBrightnessContrast,
  deleteByColor,
  imageDataToPngBlob,
  type WandMode,
} from "./magic-wand";
import { useImageBuffer } from "./use-image-buffer";
import {
  Undo,
  RefreshCcw,
  Save,
  Lasso,
  PaintBucket,
} from "lucide-react";

type Props = {
  designId: string;
  imageUrl: string;
  designName: string;
};

const checkerboardStyle: CSSProperties = {
  backgroundColor: "#fff",
  backgroundImage:
    "linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)",
  backgroundPosition: "0 0, 0 12px, 12px -12px, -12px 0",
  backgroundSize: "24px 24px",
};

const previewBackgrounds = [
  { id: "checkerboard", label: "Checkerboard", style: checkerboardStyle },
  { id: "white", label: "White", style: { backgroundColor: "#ffffff" } },
  { id: "gray", label: "Gray", style: { backgroundColor: "#9ca3af" } },
  { id: "black", label: "Black", style: { backgroundColor: "#000000" } },
  { id: "blue", label: "Blue", style: { backgroundColor: "#38bdf8" } },
] satisfies { id: string; label: string; style: CSSProperties }[];

export function DesignEditor({ designId, imageUrl, designName }: Props) {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const { size, loading, error, getImageData, putImageData, drawToCanvas } =
    useImageBuffer(imageUrl);
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(10);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [mode, setMode] = useState<WandMode>("connected");
  const [previewBackground, setPreviewBackground] = useState("checkerboard");
  const [history, setHistory] = useState<ImageData[]>([]);
  const [saving, setSaving] = useState(false);
  const hasToneAdjustment = brightness !== 0 || contrast !== 0;
  const selectedPreviewBackground =
    previewBackgrounds.find((background) => background.id === previewBackground) ??
    previewBackgrounds[0];

  useEffect(() => {
    if (!displayCanvasRef.current || !size.width) return;
    displayCanvasRef.current.width = size.width;
    displayCanvasRef.current.height = size.height;
    drawToCanvas(displayCanvasRef.current);
  }, [size, drawToCanvas]);

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;

    // The canvas backing store is at buffer resolution, but it is displayed
    // scaled (maxWidth:100%, height:auto). Map the click from CSS pixels back
    // to buffer pixels or we'll delete the wrong pixel whenever the image is
    // shown smaller than its native size.
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;

    const imageData = getImageData();
    if (!imageData) return;

    setHistory((prev) => [...prev, imageData]);
    const next = deleteByColor(imageData, { x, y }, tolerance, {
      mode,
      feather,
    });
    putImageData(next);
    drawToCanvas(canvas);
  }

  function handleUndo() {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    putImageData(last);

    if (displayCanvasRef.current) {
      drawToCanvas(displayCanvasRef.current);
    }
  }

  function handleReset() {
    window.location.reload();
  }

  function handleApplyTone() {
    const canvas = displayCanvasRef.current;
    const imageData = getImageData();
    if (!canvas || !imageData || !hasToneAdjustment) return;

    setHistory((prev) => [...prev, imageData]);
    const next = adjustBrightnessContrast(imageData, brightness, contrast);
    putImageData(next);
    drawToCanvas(canvas);
    setBrightness(0);
    setContrast(0);
  }

  function handleResetTone() {
    setBrightness(0);
    setContrast(0);
  }

  async function handleSave() {
    const imageData = getImageData();
    if (!imageData) return;

    setSaving(true);
    try {
      const blob = await imageDataToPngBlob(imageData);
      const formData = new FormData();
      formData.append("artwork", blob, `${designName}.png`);

      const res = await fetch(`/api/designs/${designId}/edit`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save design");
      }

      toast.success("Design saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-muted-foreground">Loading image...</p>;
  if (error) return <p className="text-destructive">{error}</p>;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="tolerance">Tolerance: {tolerance}</Label>
              <Slider
                id="tolerance"
                min={0}
                max={255}
                step={1}
                value={[tolerance]}
                onValueChange={(v) => {
                  const value = Array.isArray(v) ? v[0] : v;
                  setTolerance(value);
                }}
              />
              <p className="text-xs text-muted-foreground">
                How far a pixel&apos;s color can be from the clicked color to be
                selected.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="feather">Soft edge: {feather}</Label>
              <Slider
                id="feather"
                min={0}
                max={100}
                step={1}
                value={[feather]}
                onValueChange={(v) => {
                  const value = Array.isArray(v) ? v[0] : v;
                  setFeather(value);
                }}
              />
              <p className="text-xs text-muted-foreground">
                Feather the selection edge so deleted areas fade out instead of
                leaving a hard halo.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="brightness">Brightness: {brightness}</Label>
              <Slider
                id="brightness"
                min={-100}
                max={100}
                step={1}
                value={[brightness]}
                onValueChange={(v) => {
                  const value = Array.isArray(v) ? v[0] : v;
                  setBrightness(value);
                }}
              />
              <p className="text-xs text-muted-foreground">
                Lighten or darken the current image before saving.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contrast">Contrast: {contrast}</Label>
              <Slider
                id="contrast"
                min={-100}
                max={100}
                step={1}
                value={[contrast]}
                onValueChange={(v) => {
                  const value = Array.isArray(v) ? v[0] : v;
                  setContrast(value);
                }}
              />
              <p className="text-xs text-muted-foreground">
                Push tones apart or flatten them for edge checks.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Mode:</span>
                <Button
                  size="sm"
                  variant={mode === "connected" ? "default" : "outline"}
                  onClick={() => setMode("connected")}
                >
                  <Lasso className="h-4 w-4 mr-1" />
                  Connected
                </Button>
                <Button
                  size="sm"
                  variant={mode === "global" ? "default" : "outline"}
                  onClick={() => setMode("global")}
                >
                  <PaintBucket className="h-4 w-4 mr-1" />
                  Global
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Background:</span>
                <div className="flex gap-1">
                  {previewBackgrounds.map((background) => (
                    <button
                      key={background.id}
                      type="button"
                      aria-label={`${background.label} preview background`}
                      aria-pressed={previewBackground === background.id}
                      title={background.label}
                      className={`size-7 rounded-md border border-border ring-ring/50 transition focus-visible:outline-none focus-visible:ring-3 ${
                        previewBackground === background.id ? "ring-3" : ""
                      }`}
                      style={background.style}
                      onClick={() => setPreviewBackground(background.id)}
                    >
                      <span className="sr-only">{background.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetTone}
                disabled={!hasToneAdjustment}
              >
                Reset tone
              </Button>
              <Button size="sm" onClick={handleApplyTone} disabled={!hasToneAdjustment}>
                Apply tone
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleUndo}
                disabled={history.length === 0}
              >
                <Undo className="h-4 w-4 mr-1" />
                Undo
              </Button>
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RefreshCcw className="h-4 w-4 mr-1" />
                Reset
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-1" />
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            Click any pixel to instantly delete all pixels of that RGB color.{" "}
            <strong>Connected</strong> removes the contiguous region under the
            click; <strong>Global</strong> removes that color everywhere in the
            image (use this for a solid background in one click). Adjust
            tolerance and soft edge before clicking; undo if you remove too much.
          </p>
        </CardContent>
      </Card>

      <div
        className="border rounded-md overflow-hidden inline-block"
        style={selectedPreviewBackground.style}
      >
        <canvas
          ref={displayCanvasRef}
          onClick={handleCanvasClick}
          className="cursor-crosshair block"
          style={{ maxWidth: "100%", height: "auto" }}
        />
      </div>
    </div>
  );
}

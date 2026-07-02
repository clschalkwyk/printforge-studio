"use client";

import { useEffect, useRef, useState } from "react";

export function useImageBuffer(src: string) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    function fail(message: string) {
      if (cancelled) return;
      setError(message);
      setLoading(false);
    }

    if (!ctx) {
      queueMicrotask(() => fail("Canvas 2D not supported"));
      return () => {
        cancelled = true;
      };
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.round(img.naturalWidth * scale);
      const height = Math.round(img.naturalHeight * scale);

      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);

      canvasRef.current = canvas;
      imageRef.current = img;
      setSize({ width, height });
      setError(null);
      setLoading(false);
    };
    img.onerror = () => {
      fail("Failed to load image");
    };
    img.src = src;

    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  function getImageData() {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  function putImageData(imageData: ImageData) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.putImageData(imageData, 0, 0);
  }

  function drawToCanvas(target: HTMLCanvasElement) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = target.getContext("2d")!;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(canvas, 0, 0);
  }

  return {
    size,
    loading,
    error,
    getImageData,
    putImageData,
    drawToCanvas,
  };
}

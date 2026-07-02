"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function ModelForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState<string | null>(null);
  const referencePreviewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (referencePreviewRef.current) {
        URL.revokeObjectURL(referencePreviewRef.current);
      }
    };
  }, []);

  function clearReferencePreview() {
    if (referencePreviewRef.current) {
      URL.revokeObjectURL(referencePreviewRef.current);
      referencePreviewRef.current = null;
    }
    setReferencePreviewUrl(null);
  }

  function onReferenceImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    clearReferencePreview();
    const file = e.currentTarget.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    referencePreviewRef.current = url;
    setReferencePreviewUrl(url);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);

    try {
      const res = await fetch("/api/models", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create model");
      }

      toast.success("Model added");
      e.currentTarget.reset();
      clearReferencePreview();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Model Name</Label>
        <Input id="name" name="name" required placeholder="Raven" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Look / Description</Label>
        <Textarea
          id="description"
          name="description"
          required
          placeholder="Young woman, pale skin, long black hair, gothic makeup..."
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="basePrompt">Base Prompt</Label>
        <Textarea
          id="basePrompt"
          name="basePrompt"
          required
          placeholder="Portrait of Raven wearing a black t-shirt, moody studio lighting..."
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="referenceImage">Reference Face/Body Image (optional)</Label>
        <div className="overflow-hidden rounded-md border bg-muted">
          {referencePreviewUrl ? (
            // Object URLs from local file inputs are not useful through next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={referencePreviewUrl}
              alt="Selected model body reference"
              className="h-56 w-full object-cover"
            />
          ) : (
            <div className="flex h-56 items-center justify-center bg-zinc-100">
              <svg
                aria-label="Neutral full-body reference guide"
                className="h-[92%] w-[92%]"
                viewBox="0 0 180 240"
                role="img"
              >
                <rect width="180" height="240" fill="#f4f4f5" />
                <circle cx="90" cy="34" r="16" fill="#d4d4d8" />
                <path
                  d="M72 57h36l16 48-15 7-8-31v52H79V81l-8 31-15-7 16-48Z"
                  fill="#18181b"
                />
                <path
                  d="M80 133h18l9 78H92l-6-52-6 52H65l15-78Z"
                  fill="#a1a1aa"
                />
                <path
                  d="M100 133h-18l-9 78h15l6-52 6 52h15l-15-78Z"
                  fill="#71717a"
                />
                <path
                  d="M63 66c-11 12-17 27-18 45M117 66c11 12 17 27 18 45M70 220h20M90 220h20"
                  stroke="#71717a"
                  strokeLinecap="round"
                  strokeWidth="5"
                />
                <rect
                  x="72"
                  y="72"
                  width="36"
                  height="42"
                  rx="4"
                  fill="none"
                  stroke="#f4f4f5"
                  strokeDasharray="5 5"
                  strokeWidth="3"
                />
              </svg>
            </div>
          )}
        </div>
        <Input
          id="referenceImage"
          name="referenceImage"
          type="file"
          accept="image/*"
          onChange={onReferenceImageChange}
        />
      </div>

      <Button type="submit" disabled={loading}>
        {loading ? "Saving..." : "Add Model"}
      </Button>
    </form>
  );
}

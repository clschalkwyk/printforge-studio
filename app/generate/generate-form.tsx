"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CompositionSettingsPanel } from "./composition-settings-panel";
import type { SanitizedCompositionSettings } from "@/lib/composition-settings";

type DesignWithMockups = {
  id: string;
  name: string;
  artworkPath: string;
  tags: string | null;
  mockups: { id: string; variant: string; outputPath: string }[];
};

type ModelItem = {
  id: string;
  name: string;
  description: string;
  basePrompt: string;
  referenceImagePath: string | null;
};

type ShirtItem = {
  id: string;
  name: string;
  color: string;
  imagePath: string | null;
};

type PoseItem = {
  id: string;
  name: string;
  description: string;
  promptFragment: string;
};

type GenerationItem = {
  id: string;
  designId: string;
  type: string;
  status: string;
  error?: string | null;
  design: { name: string };
  shirt?: { name: string } | null;
  model: { name: string };
  pose: { name: string };
};

export function GenerateForm({
  designs,
  shirts,
  models,
  poses,
  wavespeedConfigured,
}: {
  designs: DesignWithMockups[];
  shirts: ShirtItem[];
  models: ModelItem[];
  poses: PoseItem[];
  wavespeedConfigured: boolean;
}) {
  const router = useRouter();
  const [designId, setDesignId] = useState("");
  const [shirtId, setShirtId] = useState("");
  const [modelId, setModelId] = useState("");
  const [poseId, setPoseId] = useState("");
  const [type, setType] = useState<"model-photo" | "video">("model-photo");
  const [sourceId, setSourceId] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState("");
  const [liveCompositionSettings, setLiveCompositionSettings] =
    useState<SanitizedCompositionSettings | null>(null);
  // Aborts in-flight polling if the component unmounts mid-generation.
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  function handleTypeChange(value: "model-photo" | "video") {
    setType(value);
    setSourceId("");
    if (value === "video") {
      setModelId("");
      setPoseId("");
    }
  }

  function handleDesignChange(value: string) {
    setDesignId(value);
    setSourceId("");
  }

  // Poll the generation status endpoint until it settles, then resolve/reject.
  async function pollGeneration(id: string, signal: AbortSignal) {
    const label = type === "model-photo" ? "Model photo" : "Video";
    while (!signal.aborted) {
      await new Promise((r) => setTimeout(r, 2500));
      if (signal.aborted) return;

      let gen: GenerationItem;
      try {
        const res = await fetch(`/api/generations/${id}/status`, { signal });
        gen = (await res.json()) as GenerationItem;
      } catch {
        // network blip — keep polling unless aborted
        continue;
      }

      if (gen.status === "done") {
        toast.success(`${label} generated`);
        return;
      }
      if (gen.status === "failed") {
        throw new Error(gen.error || "Generation failed on the server");
      }
      setPhase(`Generating… (${gen.status})`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPhase("Submitting…");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          designId,
          shirtId: type === "model-photo" ? shirtId : undefined,
          modelId: type === "model-photo" ? modelId : undefined,
          poseId: type === "model-photo" ? poseId : undefined,
          compositionSettings:
            type === "model-photo" ? liveCompositionSettings ?? undefined : undefined,
          type,
          sourceGenerationId: type === "video" ? sourceId : undefined,
        }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");

      // The route returns immediately with status "running"; poll until done.
      setPhase("Generating… (running)");
      await pollGeneration(data.id, controller.signal);

      router.refresh();
      router.push("/gallery");
    } catch (error) {
      if (controller.signal.aborted) return;
      toast.error(error instanceof Error ? error.message : "Generation failed");
    } finally {
      setLoading(false);
      setPhase("");
      abortRef.current = null;
    }
  }

  const selectedDesign = designs.find((d) => d.id === designId);
  const selectedShirt = shirts.find((shirt) => shirt.id === shirtId);
  const selectedModel = models.find((m) => m.id === modelId);
  const selectedPose = poses.find((p) => p.id === poseId);
  const typeLabel = type === "model-photo" ? "Model Photo" : "Video from Photo";

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>New Generation</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label>Generation Type</Label>
              <Select
                value={type}
                onValueChange={(v) =>
                  v && handleTypeChange(v as "model-photo" | "video")
                }
              >
                <SelectTrigger>
                  <SelectValue>{typeLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="model-photo">Model Photo</SelectItem>
                  <SelectItem value="video">Video from Photo</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Design artwork</Label>
              <Select value={designId} onValueChange={(v) => v && handleDesignChange(v)}>
                <SelectTrigger>
                  <SelectValue>
                    {selectedDesign?.name ?? "Select design"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {designs.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {type === "model-photo" && (
              <>
                <div className="space-y-2">
                  <Label>T-shirt</Label>
                  <Select value={shirtId} onValueChange={(v) => v && setShirtId(v)}>
                    <SelectTrigger>
                      <SelectValue>
                        {selectedShirt?.name ?? "Select t-shirt"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {shirts.map((shirt) => (
                        <SelectItem key={shirt.id} value={shirt.id}>
                          {shirt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Person</Label>
                  <Select value={modelId} onValueChange={(v) => v && setModelId(v)}>
                    <SelectTrigger>
                      <SelectValue>
                        {selectedModel?.name ?? "Select model"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {models.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Pose</Label>
                  <Select value={poseId} onValueChange={(v) => v && setPoseId(v)}>
                    <SelectTrigger>
                      <SelectValue>
                        {selectedPose?.name ?? "Select pose"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {poses.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {type === "video" && (
              <VideoSourceSelector
                key={designId || "no-design"}
                designId={designId}
                value={sourceId}
                onChange={setSourceId}
              />
            )}

            <Button
              type="submit"
              disabled={
                loading ||
                !designId ||
                (type === "model-photo" && (!shirtId || !modelId || !poseId)) ||
                (type === "video" && !sourceId) ||
                (type === "video" && !wavespeedConfigured)
              }
            >
              {loading ? phase || "Generating..." : "Generate"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Composition</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {selectedDesign && type === "model-photo" ? (
              <CompositionSettingsPanel
              design={selectedDesign}
              model={selectedModel}
              shirt={selectedShirt}
              pose={selectedPose}
              onCompositionSettingsChange={setLiveCompositionSettings}
            />
          ) : selectedDesign ? (
            <>
              <div className="relative aspect-square bg-muted rounded-md overflow-hidden">
                <Image
                  src={selectedDesign.artworkPath}
                  alt={selectedDesign.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-contain"
                />
              </div>
              {selectedDesign.tags && (
                <div className="flex flex-wrap gap-1">
                  {selectedDesign.tags.split(",").map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag.trim()}
                    </Badge>
                  ))}
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                Mockups: {selectedDesign.mockups.length}
              </p>
              {type === "model-photo" && selectedShirt && (
                <p className="text-sm text-muted-foreground">
                  T-shirt: {selectedShirt.name}
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">Select a design to preview.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VideoSourceSelector({
  designId,
  value,
  onChange,
}: {
  designId: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const [sources, setSources] = useState<GenerationItem[]>([]);
  const [loading, setLoading] = useState(Boolean(designId));
  const selectedSource = designId
    ? sources.find((source) => source.id === value)
    : undefined;

  useEffect(() => {
    if (!designId) return;

    let cancelled = false;
    fetch("/api/generations")
      .then((res) => res.json())
      .then((data: GenerationItem[]) => {
        if (cancelled) return;
        const nextSources = data.filter(
          (g) =>
            g.type === "model-photo" &&
            g.status === "done" &&
            g.designId === designId
        );
        setSources(nextSources);
      })
      .catch(() => {
        if (!cancelled) setSources([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [designId]);

  return (
    <div className="space-y-2">
      <Label>Source Model Photo</Label>
      <Select
        value={value}
        onValueChange={(v) => v && onChange(v)}
        disabled={!designId || loading || sources.length === 0}
      >
        <SelectTrigger>
          <SelectValue>
            {selectedSource
              ? `${selectedSource.model.name} - ${selectedSource.pose.name}`
              : !designId
              ? "Select a design first"
              : loading
              ? "Loading..."
              : sources.length === 0
              ? "No completed model photos for this design"
              : "Select source photo"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {sources.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.model.name} - {s.pose.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedSource && (
        <dl className="grid grid-cols-[72px_1fr] gap-x-2 gap-y-1 rounded-md border bg-muted/30 p-3 text-xs">
          <dt className="text-muted-foreground">Design</dt>
          <dd className="truncate">{selectedSource.design.name}</dd>
          <dt className="text-muted-foreground">Model</dt>
          <dd className="truncate">{selectedSource.model.name}</dd>
          <dt className="text-muted-foreground">Pose</dt>
          <dd className="truncate">{selectedSource.pose.name}</dd>
        </dl>
      )}
    </div>
  );
}

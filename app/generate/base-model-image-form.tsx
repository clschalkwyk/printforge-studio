"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

type ModelItem = {
  id: string;
  name: string;
  description: string;
  basePrompt: string;
  referenceImagePath: string | null;
};

export function BaseModelImageForm({
  models,
  wavespeedConfigured,
}: {
  models: ModelItem[];
  wavespeedConfigured: boolean;
}) {
  const router = useRouter();
  const [modelId, setModelId] = useState("");
  const [loading, setLoading] = useState(false);
  const selectedModel = models.find((model) => model.id === modelId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedModel) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/models/${selectedModel.id}/reference-image`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create base image");

      toast.success("Base model image created");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 lg:grid-cols-[320px_1fr_auto] lg:items-end">
      <div className="space-y-2">
        <Label>Model profile</Label>
        <Select value={modelId} onValueChange={(value) => value && setModelId(value)}>
          <SelectTrigger>
            <SelectValue>{selectedModel?.name ?? "Select model"}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {models.map((model) => (
              <SelectItem key={model.id} value={model.id}>
                {model.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="min-w-0 rounded-md border bg-muted/30 p-3">
        {selectedModel ? (
          <div className="flex items-center gap-3">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background">
              {selectedModel.referenceImagePath ? (
                // Existing uploaded/generated files are public app assets.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedModel.referenceImagePath}
                  alt={`${selectedModel.name} base model image`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-lg font-semibold">
                  {selectedModel.name.slice(0, 1)}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {selectedModel.referenceImagePath
                  ? "Current base image ready"
                  : "No base image yet"}
              </p>
              <p className="line-clamp-2 text-sm text-muted-foreground">
                {selectedModel.description}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Create a clean target image for a model before generating design assets.
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={!selectedModel || loading || !wavespeedConfigured}
      >
        {loading ? "Creating..." : "Create base image"}
      </Button>
    </form>
  );
}

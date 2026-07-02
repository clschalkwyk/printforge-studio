"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export function DesignForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);

    try {
      const res = await fetch("/api/designs", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to upload design");
      }

      toast.success("Design uploaded");
      e.currentTarget.reset();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 max-w-md">
      <div className="space-y-2">
        <Label htmlFor="name">Design Name</Label>
        <Input id="name" name="name" required placeholder="Midnight Reaper"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="tags">Tags</Label>
        <Input id="tags" name="tags" placeholder="skull, gothic, dark" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="artwork">Artwork (PNG with transparent background)</Label>
        <Input
          id="artwork"
          name="artwork"
          type="file"
          accept="image/png,image/svg+xml,image/webp"
          required
        />
      </div>

      <Button type="submit" disabled={loading}>
        {loading ? "Uploading..." : "Upload Design"}
      </Button>
    </form>
  );
}

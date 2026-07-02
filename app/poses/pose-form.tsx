"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export function PoseForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [aspectHint, setAspectHint] = useState("portrait");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const body = {
      name: formData.get("name"),
      description: formData.get("description"),
      aspectHint,
      promptFragment: formData.get("promptFragment"),
    };

    try {
      const res = await fetch("/api/poses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create pose");
      }

      toast.success("Pose added");
      e.currentTarget.reset();
      setAspectHint("portrait");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 max-w-md">
      <div className="space-y-2">
        <Label htmlFor="name">Pose Name</Label>
        <Input id="name" name="name" required placeholder="Arms Crossed" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          required
          placeholder="Model stands facing camera with arms crossed..."
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="aspectHint">Aspect Hint</Label>
        <Select value={aspectHint} onValueChange={(v) => v && setAspectHint(v)} name="aspectHint">
          <SelectTrigger>
            <SelectValue placeholder="Select aspect hint" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="portrait">Portrait</SelectItem>
            <SelectItem value="landscape">Landscape</SelectItem>
            <SelectItem value="full-body">Full Body</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="promptFragment">Prompt Fragment</Label>
        <Textarea
          id="promptFragment"
          name="promptFragment"
          required
          placeholder="standing with arms crossed, facing camera, waist-up portrait"
        />
      </div>

      <Button type="submit" disabled={loading}>
        {loading ? "Saving..." : "Add Pose"}
      </Button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ShirtForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [color, setColor] = useState("black");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    formData.set("color", color);

    try {
      const res = await fetch("/api/shirts", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create shirt");

      toast.success("T-shirt created");
      e.currentTarget.reset();
      setColor("black");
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
        <Label htmlFor="name">T-shirt name</Label>
        <Input id="name" name="name" required placeholder="Black heavyweight tee" />
      </div>

      <div className="space-y-2">
        <Label>Base color</Label>
        <Select value={color} onValueChange={(value) => value && setColor(value)}>
          <SelectTrigger>
            <SelectValue>{color === "white" ? "White" : "Black"}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="black">Black</SelectItem>
            <SelectItem value="white">White</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="image">Base shirt image (optional)</Label>
        <Input id="image" name="image" type="file" accept="image/png,image/jpeg,image/webp" />
      </div>

      <Button type="submit" disabled={loading}>
        {loading ? "Saving..." : "Create T-shirt"}
      </Button>
    </form>
  );
}

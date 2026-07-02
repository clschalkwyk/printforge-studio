"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function DeleteDesignButton({ id }: { id: string }) {
  const router = useRouter();

  async function onClick() {
    if (!confirm("Delete this design and all its mockups?")) return;

    try {
      const res = await fetch(`/api/designs/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete");
      }
      toast.success("Design deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    }
  }

  return (
    <Button variant="destructive" size="sm" onClick={onClick}>
      Delete
    </Button>
  );
}

import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { DesignEditor } from "@/components/editor/design-editor";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";

export default async function EditDesignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const design = await prisma.design.findUnique({ where: { id } });

  if (!design) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href="/designs"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Edit: {design.name}</h1>
        </div>
      </div>

      <DesignEditor
        designId={design.id}
        imageUrl={design.artworkPath}
        designName={design.name}
      />
    </div>
  );
}

import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { DesignForm } from "./design-form";
import { DeleteDesignButton } from "./delete-button";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Pencil } from "lucide-react";

export default async function DesignsPage() {
  const designs = await prisma.design.findMany({
    orderBy: { createdAt: "desc" },
    include: { mockups: true },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Designs</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload New Design</CardTitle>
        </CardHeader>
        <CardContent>
          <DesignForm />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {designs.map((design) => (
          <Card key={design.id} className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{design.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative aspect-square bg-muted rounded-md overflow-hidden">
                <Image
                  src={design.artworkPath}
                  alt={design.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-contain"
                />
              </div>
              {design.tags && (
                <p className="text-sm text-muted-foreground">Tags: {design.tags}</p>
              )}
              <p className="text-sm text-muted-foreground">
                Mockups: {design.mockups.length}
              </p>
              <div className="flex gap-2">
                <Link
                  href={`/designs/${design.id}/edit`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </Link>
                <DeleteDesignButton id={design.id} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

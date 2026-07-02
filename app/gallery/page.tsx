import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { DeleteGenerationButton } from "./delete-button";
import { cn } from "@/lib/utils";
import {
  formatGenerationReference,
  parseGenerationOutputPaths,
  parseGenerationParameterSnapshot,
} from "@/lib/generation-parameters";
import Link from "next/link";
import Image from "next/image";

export default async function GalleryPage() {
  const generations = await prisma.generation.findMany({
    orderBy: { createdAt: "desc" },
    include: { design: true, shirt: true, model: true, pose: true, mockup: true },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Gallery</h1>
      </div>

      {generations.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No generations yet. Go to{" "}
            <a href="/generate" className="underline">Generate</a> to create your
            first assets.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {generations.map((gen) => {
            const outputs = parseGenerationOutputPaths(gen.outputPaths);
            const original = outputs.find((o) => o.variant === "original");
            const variants = outputs.filter((o) => o.variant !== "original");
            const snapshot = parseGenerationParameterSnapshot(
              gen.parameterSnapshot
            );
            const designName = snapshot?.designName ?? gen.design.name;
            const modelName = snapshot?.modelName ?? gen.model.name;
            const poseName = snapshot?.poseName ?? gen.pose.name;
            const shirtName = snapshot?.shirtName ?? gen.shirt?.name;
            const type = snapshot?.type ?? gen.type;
            const prompt = snapshot?.prompt ?? gen.prompt;
            const reference = snapshot
              ? formatGenerationReference(snapshot)
              : gen.mockup?.variant
              ? `Design mockup: ${gen.mockup.variant}`
              : "Design mockup";

            return (
              <Card key={gen.id} className="overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{designName}</CardTitle>
                  <div className="flex flex-wrap gap-1 mt-1">
                    <Badge variant="outline">{modelName}</Badge>
                    <Badge variant="outline">{poseName}</Badge>
                    <Badge
                      variant={
                        gen.status === "done"
                          ? "default"
                          : gen.status === "failed"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {gen.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {original && type === "model-photo" && (
                    <div className="relative aspect-square bg-muted rounded-md overflow-hidden">
                      <Image
                        src={original.path}
                        alt={`${designName} on ${modelName}`}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    </div>
                  )}

                  {original && type === "video" && (
                    <video
                      src={original.path}
                      controls
                      className="w-full rounded-md bg-black"
                    />
                  )}

                  <div className="rounded-md border bg-muted/30 p-3 text-xs">
                    <p className="mb-2 font-medium text-foreground">
                      Used parameters
                    </p>
                    <dl className="grid grid-cols-[72px_1fr] gap-x-2 gap-y-1">
                      <dt className="text-muted-foreground">Type</dt>
                      <dd>{type === "model-photo" ? "Model photo" : "Video"}</dd>
                      <dt className="text-muted-foreground">Design</dt>
                      <dd className="truncate" title={designName}>
                        {designName}
                      </dd>
                      <dt className="text-muted-foreground">Model</dt>
                      <dd className="truncate" title={modelName}>
                        {modelName}
                      </dd>
                      {shirtName && (
                        <>
                          <dt className="text-muted-foreground">T-shirt</dt>
                          <dd className="truncate" title={shirtName}>
                            {shirtName}
                          </dd>
                        </>
                      )}
                      <dt className="text-muted-foreground">Pose</dt>
                      <dd className="truncate" title={poseName}>
                        {poseName}
                      </dd>
                      <dt className="text-muted-foreground">Reference</dt>
                      <dd className="truncate" title={reference}>
                        {reference}
                      </dd>
                    </dl>
                    {prompt && (
                      <p
                        className="mt-2 max-h-16 overflow-hidden text-muted-foreground"
                        title={prompt}
                      >
                        {prompt}
                      </p>
                    )}
                  </div>

                  {gen.status === "done" && variants.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Platform Exports</p>
                      <div className="flex flex-wrap gap-2">
                        {variants.map((v) => (
                          <Link
                            key={v.variant}
                            href={v.path}
                            download
                            target="_blank"
                            rel="noreferrer"
                            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                          >
                            {v.variant}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {gen.status === "failed" && gen.error && (
                    <p className="text-sm text-destructive">{gen.error}</p>
                  )}

                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>Cost: ${gen.costUsd?.toFixed(2) ?? "—"}</span>
                    <DeleteGenerationButton id={gen.id} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

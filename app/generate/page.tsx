import { prisma } from "@/lib/db";
import { BaseModelImageForm } from "./base-model-image-form";
import { GenerateForm } from "./generate-form";
import { wavespeedConfigured } from "@/lib/wavespeed";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function GeneratePage() {
  const [designs, shirts, models, poses] = await Promise.all([
    prisma.design.findMany({
      orderBy: { createdAt: "desc" },
      include: { mockups: true },
    }),
    prisma.shirt.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.model.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.pose.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  const configured = wavespeedConfigured();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Generate Assets</h1>
      {!configured && (
        <Card className="border-destructive">
          <CardContent className="py-4 text-destructive">
            Wavespeed API key is not configured. Base model image creation and
            videos are disabled; deterministic model-photo composition still
            works with saved model reference images.
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Base Model Images</CardTitle>
        </CardHeader>
        <CardContent>
          <BaseModelImageForm
            models={models}
            wavespeedConfigured={configured}
          />
        </CardContent>
      </Card>
      <GenerateForm
        designs={designs}
        shirts={shirts}
        models={models}
        poses={poses}
        wavespeedConfigured={configured}
      />
    </div>
  );
}

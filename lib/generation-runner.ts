import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import type { CompositionSettings } from "@/lib/composition-settings";
import { createPlatformVariants } from "@/lib/export";
import { downloadFile } from "@/lib/download";
import { parseGenerationOutputPaths } from "@/lib/generation-parameters";
import { overlayArtworkOnModelPhoto } from "@/lib/mockup";
import { publicErrorMessage } from "@/lib/public-error";
import {
  MODEL_DIR,
  VIDEO_DIR,
  toAbsPath,
  toPublicPath,
} from "@/lib/storage";
import { createVideoJob, waitForWavespeedJob } from "@/lib/wavespeed";

export type GenerationInput = {
  generationId: string;
  type: "model-photo" | "video";
  prompt: string;
  artworkPath?: string;
  referenceImagePath?: string;
  compositionSettings?: CompositionSettings;
  sourceGenerationId?: string;
  seed?: number;
};

function mimeTypeFor(filePath: string) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/png";
}

function toBase64DataUri(filePath: string) {
  return fs.readFile(filePath).then((buf) => {
    return `data:${mimeTypeFor(filePath)};base64,${buf.toString("base64")}`;
  });
}

export async function runGeneration(input: GenerationInput) {
  try {
    let outputPaths: { variant: string; path: string }[] = [];
    let costUsd = 0;

    if (input.type === "model-photo") {
      if (!input.artworkPath || !input.referenceImagePath) {
        throw new Error(
          "Artwork and model reference paths are required for model photo generation"
        );
      }

      const fileName = `gen-${input.generationId}.png`;
      const filePath = path.join(MODEL_DIR, fileName);
      const compositionSettings = input.compositionSettings?.maskPath
        ? {
            ...input.compositionSettings,
            maskPath: toAbsPath(input.compositionSettings.maskPath),
          }
        : input.compositionSettings;
      await overlayArtworkOnModelPhoto(
        toAbsPath(input.referenceImagePath),
        toAbsPath(input.artworkPath),
        filePath,
        compositionSettings
      );

      const variants = await createPlatformVariants(
        filePath,
        `gen-${input.generationId}`,
        path.join(MODEL_DIR, input.generationId)
      );

      outputPaths = [
        { variant: "original", path: toPublicPath(filePath) },
        ...variants,
      ];
      costUsd = 0;
    } else {
      const source = await prisma.generation.findUnique({
        where: { id: input.sourceGenerationId! },
      });

      if (!source || source.type !== "model-photo" || !source.outputPaths) {
        throw new Error("Source model-photo generation not found or incomplete");
      }

      const paths = parseGenerationOutputPaths(source.outputPaths);
      const original = paths.find((p) => p.variant === "original");
      if (!original)
        throw new Error("No original image found in source generation");

      const image = await toBase64DataUri(toAbsPath(original.path));
      const job = await createVideoJob({
        image,
        prompt: input.prompt,
        seed: input.seed,
      });
      const completed = await waitForWavespeedJob(job);
      if (!completed.outputUrl)
        throw new Error("No output URL from video job");

      const fileName = `gen-${input.generationId}.mp4`;
      const filePath = path.join(VIDEO_DIR, fileName);
      await downloadFile(completed.outputUrl, filePath);

      outputPaths = [{ variant: "original", path: toPublicPath(filePath) }];
      costUsd = 0.1; // open-video 480p 5s
    }

    await prisma.generation.update({
      where: { id: input.generationId },
      data: {
        status: "done",
        outputPaths: JSON.stringify(outputPaths),
        costUsd,
        error: null,
      },
    });
  } catch (error) {
    const message = publicErrorMessage(error, "Generation failed");
    await prisma.generation.update({
      where: { id: input.generationId },
      data: { status: "failed", error: message },
    }).catch(() => {
      // best-effort: don't mask the original error if the status write fails
    });
    console.error(`Generation ${input.generationId} failed:`, error);
  }
}

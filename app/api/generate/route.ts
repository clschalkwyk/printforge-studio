import { NextResponse } from "next/server";
import { after } from "next/server";
import { prisma } from "@/lib/db";
import { access } from "node:fs/promises";
import {
  sanitizeCompositionSettings,
  applyAdultCrewNeckPlacementPreset,
} from "@/lib/composition-settings";
import { generateMockups } from "@/lib/mockup";
import { buildVideoPrompt } from "@/lib/prompts";
import { publicErrorMessage } from "@/lib/public-error";
import { buildWavespeedSeed, wavespeedConfigured } from "@/lib/wavespeed";
import {
  buildGenerationParameterSnapshot,
  parseGenerationOutputPaths,
} from "@/lib/generation-parameters";
import { parseGenerateRequestBody } from "@/lib/generation-request";
import { detectDarkGarmentPrintArea } from "@/lib/print-area-detection";
import {
  generationStaleCutoffTimestamp,
  generationCapacityExceeded as calculateGenerationCapacity,
} from "@/lib/generation-limits";
import { runGeneration, type GenerationInput } from "@/lib/generation-runner";
import {
  ensureUploadDirs,
  toAbsPath,
  toPublicPath,
} from "@/lib/storage";

// Background generation can run well past the response.
// `after()` runs for up to the route's max duration on a Node server.
export const maxDuration = 300;
const GENERATION_CAPACITY_ERROR_MESSAGE =
  "Too many generations are already running. Try again shortly.";

class GenerationCapacityError extends Error {
  constructor() {
    super(GENERATION_CAPACITY_ERROR_MESSAGE);
    this.name = "GenerationCapacityError";
  }
}

class AssetUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssetUnavailableError";
  }
}

async function assertPublicAssetExists(
  publicPath: string,
  label: string
) {
  try {
    await access(toAbsPath(publicPath));
  } catch {
    throw new AssetUnavailableError(`${label} is unavailable`);
  }
}

async function buildDefaultCompositionForReference(
  referenceImagePath: string | null
) {
  const base = sanitizeCompositionSettings(undefined);
  if (!referenceImagePath) {
    return applyAdultCrewNeckPlacementPreset("premium-graphic-tee", base, "L");
  }

  try {
    const detectedPrintArea = await detectDarkGarmentPrintArea(
      toAbsPath(referenceImagePath)
    );
    if (!detectedPrintArea) {
      return applyAdultCrewNeckPlacementPreset(
        "premium-graphic-tee",
        base,
        "L"
      );
    }

    return applyAdultCrewNeckPlacementPreset(
      "premium-graphic-tee",
      {
        ...base,
        ...detectedPrintArea,
      },
      "L"
    );
  } catch {
    return applyAdultCrewNeckPlacementPreset(
      "premium-graphic-tee",
      base,
      "L"
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureUploadDirs();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 }
      );
    }

    const parsed = parseGenerateRequestBody(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    if (parsed.value.type === "video" && !wavespeedConfigured()) {
      return NextResponse.json(
        {
          error:
            "WAVESPEED_API_KEY is not configured. Add it to .env and restart.",
        },
        { status: 400 }
      );
    }

      let generationDesignId: string;
      let generationModelId: string;
      let generationPoseId: string;
      let generationMockupId: string | null;
      let generationShirtId: string | null;
      let prompt: string;
      let parameterSnapshot: ReturnType<typeof buildGenerationParameterSnapshot>;
      let runInput: Omit<GenerationInput, "generationId">;

    if (parsed.value.type === "model-photo") {
      const { designId, shirtId, modelId, poseId } = parsed.value;
      const [design, shirt, model, pose, compositionSetting] = await Promise.all([
        prisma.design.findUnique({
          where: { id: designId },
          include: { mockups: true },
        }),
        prisma.shirt.findUnique({ where: { id: shirtId } }),
        prisma.model.findUnique({ where: { id: modelId } }),
        prisma.pose.findUnique({ where: { id: poseId } }),
        prisma.compositionSetting.findUnique({
          where: {
            modelId_shirtId_poseId: { modelId, shirtId, poseId },
          },
        }),
      ]);

      if (!design || !shirt || !model || !pose) {
        return NextResponse.json(
          { error: "Design, t-shirt, model, or pose not found" },
          { status: 404 }
        );
      }

      if (!model.referenceImagePath) {
        return NextResponse.json(
          {
            error:
              "Create a model reference image first. Deterministic model photos use that target image.",
          },
          { status: 400 }
        );
      }

      await assertPublicAssetExists(design.artworkPath, "Design artwork");
      await assertPublicAssetExists(
        model.referenceImagePath,
        "Model reference image"
      );

      const compositionSettings = parsed.value.compositionSettings
        ? sanitizeCompositionSettings(parsed.value.compositionSettings)
        : compositionSetting
          ? sanitizeCompositionSettings(compositionSetting)
          : await buildDefaultCompositionForReference(model.referenceImagePath);

      // Ensure a composed shirt mockup exists (fast, local Sharp work — safe to do inline).
      const shirtVariant = `shirt-${shirt.id}`;
      let mockup = design.mockups.find((m) => m.variant === shirtVariant);
      if (!mockup) {
        const generated = await generateMockups(
          design.id,
          toAbsPath(design.artworkPath),
          shirt
        );
        const composed = generated.find((m) => m.variant === shirtVariant);
        if (!composed) throw new Error("Failed to generate t-shirt mockup");
        mockup = await prisma.mockup.create({
          data: {
            designId: design.id,
            variant: composed.variant,
            outputPath: toPublicPath(composed.outputPath),
          },
        });
      }

      prompt = `Deterministic composite: "${design.name}" on "${model.name}" model reference, ${pose.name}.`;
      parameterSnapshot = buildGenerationParameterSnapshot({
        type: parsed.value.type,
        prompt,
        design,
        model,
        pose,
        mockup,
        shirt,
        referenceSource: "model-reference-with-design-overlay",
        referenceImagePath: model.referenceImagePath,
        modelReferenceImagePath: model.referenceImagePath,
        compositionSettings,
      });

      generationDesignId = design.id;
      generationModelId = model.id;
      generationPoseId = pose.id;
      generationMockupId = mockup.id;
      generationShirtId = shirt.id;
      runInput = {
        type: parsed.value.type,
        prompt,
        artworkPath: design.artworkPath,
        referenceImagePath: model.referenceImagePath,
        compositionSettings,
      };
    } else {
      const { designId, sourceGenerationId } = parsed.value;
      const source = await prisma.generation.findUnique({
        where: { id: sourceGenerationId },
        include: {
          design: { include: { mockups: true } },
          model: true,
          pose: true,
          mockup: true,
          shirt: true,
        },
      });

      if (
        !source ||
        source.type !== "model-photo" ||
        source.status !== "done" ||
        !source.outputPaths
      ) {
        return NextResponse.json(
          { error: "Source model-photo generation not found or incomplete" },
          { status: 404 }
        );
      }

      if (designId && source.designId !== designId) {
        return NextResponse.json(
          { error: "Source model photo does not belong to the selected design" },
          { status: 400 }
        );
      }

      const sourceOutputs = parseGenerationOutputPaths(source.outputPaths);
      if (!sourceOutputs.some((output) => output.variant === "original")) {
        return NextResponse.json(
          { error: "Source model photo is missing its original image" },
          { status: 400 }
        );
      }

      prompt = buildVideoPrompt(source.pose.name);
      const sourceOriginal = sourceOutputs.find(
        (output) => output.variant === "original"
      );
      if (!sourceOriginal) {
        return NextResponse.json(
          { error: "Source model photo is missing its original image" },
          { status: 400 }
        );
      }
      await assertPublicAssetExists(
        sourceOriginal.path,
        "Source model photo"
      );
      const videoSeed = buildWavespeedSeed(
        `${source.id}|${sourceOriginal.path}|${source.pose.id}|${prompt}|video|480p|5`
      );
      parameterSnapshot = buildGenerationParameterSnapshot({
        type: parsed.value.type,
        prompt,
        design: source.design,
        model: source.model,
        pose: source.pose,
        mockup: source.mockup,
        shirt: source.shirt,
        modelReferenceImagePath: null,
        seed: videoSeed,
        sourceGenerationId,
      });

      generationDesignId = source.designId;
      generationModelId = source.modelId;
      generationPoseId = source.poseId;
      generationMockupId = source.mockupId;
      generationShirtId = source.shirtId;
      runInput = {
        type: parsed.value.type,
        prompt,
        sourceGenerationId,
        seed: videoSeed,
      };
    }

    let generation: Awaited<ReturnType<typeof prisma.generation.create>> | null = null;

    // Create the generation row up front so the client can poll its status.
    try {
      generation = await prisma.$transaction(async (tx) => {
        const staleCutoff = generationStaleCutoffTimestamp();
        const runningCount = await tx.generation.count({
          where: {
            status: "running",
            updatedAt: { gte: staleCutoff },
          },
        });
        if (calculateGenerationCapacity(runningCount)) {
          throw new GenerationCapacityError();
        }
        const generation = await tx.generation.create({
          data: {
            designId: generationDesignId,
            modelId: generationModelId,
            poseId: generationPoseId,
            mockupId: generationMockupId,
            shirtId: generationShirtId,
            type: parsed.value.type,
            status: "running",
            prompt,
            parameterSnapshot: JSON.stringify(parameterSnapshot),
          },
        });
        const runningAfterCreate = await tx.generation.count({
          where: {
            status: "running",
            updatedAt: { gte: staleCutoff },
          },
        });
        if (calculateGenerationCapacity(runningAfterCreate)) {
          throw new GenerationCapacityError();
        }
        return generation;
      });
    } catch (error) {
      if (error instanceof GenerationCapacityError) {
        return NextResponse.json(
          { error: error.message },
          {
            status: 429,
            headers: { "Retry-After": "5" },
          }
        );
      }
      throw error;
    }

    if (!generation) {
      throw new Error("Generation creation failed.");
    }

    // Schedule long-running image/video work after the response is sent.
    // Only plain values are closed over — no Request or request-time APIs.
    const execution = {
      generationId: generation.id,
      ...runInput,
    };
    try {
      after(() => runGeneration(execution));
    } catch {
      // Next.js `after()` is unavailable in this test context.
      void runGeneration(execution);
    }

    // Return immediately; the client polls /api/generations/[id]/status.
    return NextResponse.json(generation, { status: 202 });
  } catch (error) {
    if (error instanceof AssetUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json(
      { error: publicErrorMessage(error, "Generation failed") },
      { status: 500 }
    );
  }
}

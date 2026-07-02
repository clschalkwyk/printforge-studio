import type { CompositionSettings } from "./composition-settings";
import { parseGenerationParameterSnapshot } from "./generation-parameters";
import type { GenerationInput } from "./generation-runner";

type RetryGeneration = {
  id: string;
  type: string;
  parameterSnapshot: string | null;
  design: { artworkPath: string };
  model: { referenceImagePath: string | null };
};

export function isStaleRunningGeneration(
  generation: { status: string; updatedAt: Date },
  staleBefore: Date
) {
  return generation.status === "running" && generation.updatedAt < staleBefore;
}

export function buildGenerationRetryInput(
  generation: RetryGeneration
): GenerationInput {
  const snapshot = parseGenerationParameterSnapshot(
    generation.parameterSnapshot
  );
  if (!snapshot) {
    throw new Error("Generation is missing a valid parameter snapshot.");
  }

  if (generation.type === "video") {
    if (!snapshot.sourceGenerationId) {
      throw new Error("Video retry is missing a source generation id.");
    }

    return {
      generationId: generation.id,
      type: "video",
      prompt: snapshot.prompt,
      sourceGenerationId: snapshot.sourceGenerationId,
      seed: snapshot.seed,
    };
  }

  const referenceImagePath =
    snapshot.referenceImagePath ?? generation.model.referenceImagePath;
  if (!referenceImagePath) {
    throw new Error("Model-photo retry is missing a reference image.");
  }

  return {
    generationId: generation.id,
    type: "model-photo",
    prompt: snapshot.prompt,
    artworkPath: generation.design.artworkPath,
    referenceImagePath,
    compositionSettings: snapshot.compositionSettings as
      | CompositionSettings
      | undefined,
  };
}

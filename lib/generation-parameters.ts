import type { SanitizedCompositionSettings } from "./composition-settings";
import { toAbsPath } from "./storage";

export type GenerationType = "model-photo" | "video";

export type GenerationReferenceSource =
  | "model-reference"
  | "design-mockup"
  | "source-generation"
  | "model-reference-with-design-overlay";

export type GenerationParameterSnapshot = {
  type: GenerationType;
  prompt: string;
  designId: string;
  designName: string;
  modelId: string;
  modelName: string;
  poseId: string;
  poseName: string;
  mockupId: string | null;
  mockupVariant: string | null;
  shirtId?: string | null;
  shirtName?: string | null;
  referenceSource: GenerationReferenceSource;
  referenceImagePath: string | null;
  compositionSettings?: SanitizedCompositionSettings;
  seed?: number;
  sourceGenerationId?: string;
};

export type GenerationOutputPath = {
  variant: string;
  path: string;
};

type SnapshotBuildInput = {
  type: GenerationType;
  prompt: string;
  design: { id: string; name: string };
  model: { id: string; name: string };
  pose: { id: string; name: string };
  mockup: { id: string; variant: string; outputPath: string } | null;
  shirt?: { id: string; name: string } | null;
  referenceSource?: GenerationReferenceSource;
  referenceImagePath?: string | null;
  modelReferenceImagePath: string | null;
  compositionSettings?: SanitizedCompositionSettings | null;
  seed?: number;
  sourceGenerationId?: string;
};

export function buildGenerationParameterSnapshot(
  input: SnapshotBuildInput
): GenerationParameterSnapshot {
  const usesSourceGeneration = input.type === "video";
  const usesModelReference =
    input.type === "model-photo" && Boolean(input.modelReferenceImagePath);
  const referenceSource = usesSourceGeneration
    ? "source-generation"
    : input.referenceSource ??
      (usesModelReference ? "model-reference" : "design-mockup");
  const hasExplicitReferenceImage = "referenceImagePath" in input;

  const snapshot: GenerationParameterSnapshot = {
    type: input.type,
    prompt: input.prompt,
    designId: input.design.id,
    designName: input.design.name,
    modelId: input.model.id,
    modelName: input.model.name,
    poseId: input.pose.id,
    poseName: input.pose.name,
    mockupId: input.mockup?.id ?? null,
    mockupVariant: input.mockup?.variant ?? null,
    shirtId: input.shirt?.id ?? null,
    shirtName: input.shirt?.name ?? null,
    referenceSource,
    referenceImagePath: usesSourceGeneration
      ? null
      : hasExplicitReferenceImage
      ? input.referenceImagePath ?? null
      : input.referenceImagePath ??
        input.modelReferenceImagePath ??
        input.mockup?.outputPath ??
        null,
    sourceGenerationId: input.sourceGenerationId,
  };

  if (input.compositionSettings) {
    snapshot.compositionSettings = input.compositionSettings;
  }
  if (typeof input.seed === "number") {
    snapshot.seed = input.seed;
  }

  return snapshot;
}

export function parseGenerationParameterSnapshot(
  value: string | null | undefined
): GenerationParameterSnapshot | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value) as Partial<GenerationParameterSnapshot>;
    if (
      !parsed ||
      (parsed.type !== "model-photo" && parsed.type !== "video") ||
      typeof parsed.prompt !== "string" ||
      typeof parsed.designName !== "string" ||
      typeof parsed.modelName !== "string" ||
      typeof parsed.poseName !== "string"
    ) {
      return null;
    }

    return parsed as GenerationParameterSnapshot;
  } catch {
    return null;
  }
}

export function parseGenerationOutputPaths(
  value: string | null | undefined
): GenerationOutputPath[] {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((entry): entry is GenerationOutputPath => {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof entry.variant !== "string" ||
        typeof entry.path !== "string"
      ) {
        return false;
      }

      try {
        toAbsPath(entry.path);
        return true;
      } catch {
        return false;
      }
    });
  } catch {
    return [];
  }
}

export function formatGenerationReference(
  snapshot: Pick<
    GenerationParameterSnapshot,
    "referenceSource" | "mockupVariant" | "sourceGenerationId"
  >
) {
  if (snapshot.referenceSource === "model-reference-with-design-overlay") {
    return "Model reference + design overlay";
  }

  if (snapshot.referenceSource === "model-reference") {
    return "Model reference body";
  }

  if (snapshot.referenceSource === "source-generation") {
    return snapshot.sourceGenerationId
      ? `Source generation: ${snapshot.sourceGenerationId.slice(0, 8)}`
      : "Source model photo";
  }

  return snapshot.mockupVariant
    ? `Design mockup: ${snapshot.mockupVariant}`
    : "Design mockup";
}

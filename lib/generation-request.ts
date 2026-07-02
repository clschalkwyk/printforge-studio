import type { CompositionSettings } from "./composition-settings";

export type GenerateRequest =
  | {
      type: "model-photo";
      designId: string;
      shirtId: string;
      modelId: string;
      poseId: string;
      compositionSettings?: Partial<CompositionSettings>;
    }
  | {
      type: "video";
      sourceGenerationId: string;
      designId?: string;
    };

export type GenerateRequestResult =
  | { ok: true; value: GenerateRequest }
  | { ok: false; error: string };

export function parseGenerateRequestBody(body: unknown): GenerateRequestResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const value = body as Record<string, unknown>;
  if (!value.type) return { ok: false, error: "type is required" };
  if (value.type !== "model-photo" && value.type !== "video") {
    return { ok: false, error: "type must be model-photo or video" };
  }

  if (value.type === "model-photo") {
    const compositionSettings = parseCompositionSettings(value.compositionSettings);
    if (!compositionSettings.ok) return compositionSettings;

    const { designId, shirtId, modelId, poseId } = value;
    if (!designId || !shirtId || !modelId || !poseId) {
      return {
        ok: false,
        error: "designId, shirtId, modelId, and poseId are required",
      };
    }
    if (
      typeof designId !== "string" ||
      typeof shirtId !== "string" ||
      typeof modelId !== "string" ||
      typeof poseId !== "string"
    ) {
      return {
        ok: false,
        error: "designId, shirtId, modelId, and poseId must be strings",
      };
    }

    return {
      ok: true,
      value: {
        type: "model-photo",
        designId,
        shirtId,
        modelId,
        poseId,
        compositionSettings: compositionSettings.value,
      },
    };
  }

  const { sourceGenerationId, designId } = value;
  if (!sourceGenerationId) {
    return {
      ok: false,
      error: "sourceGenerationId is required for video generation",
    };
  }
  if (typeof sourceGenerationId !== "string") {
    return { ok: false, error: "sourceGenerationId must be a string" };
  }
  if (designId !== undefined && typeof designId !== "string") {
    return { ok: false, error: "designId must be a string" };
  }

  return {
    ok: true,
    value: {
      type: "video",
      sourceGenerationId,
      designId: designId || undefined,
    },
  };
}

function parseCompositionSettings(
  value: unknown
): { ok: true; value?: Partial<CompositionSettings> } | { ok: false; error: string } {
  if (value === undefined) return { ok: true };
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "compositionSettings must be an object" };
  }

  const raw = value as Record<string, unknown>;
  const parsed: Partial<CompositionSettings> = {};
  const numericFields: Array<keyof CompositionSettings> = [
    "centerX",
    "centerY",
    "scale",
    "rotation",
    "foldIntensity",
    "brightness",
    "contrast",
    "printAreaX",
    "printAreaY",
    "printAreaWidth",
    "printAreaHeight",
  ];

  for (const field of numericFields) {
    const fieldValue = raw[field];
    if (fieldValue === undefined) continue;
    if (typeof fieldValue !== "number" || !Number.isFinite(fieldValue)) {
      return {
        ok: false,
        error: `compositionSettings.${field} must be a finite number`,
      };
    }

    switch (field) {
      case "centerX":
        parsed.centerX = fieldValue;
        break;
      case "centerY":
        parsed.centerY = fieldValue;
        break;
      case "scale":
        parsed.scale = fieldValue;
        break;
      case "rotation":
        parsed.rotation = fieldValue;
        break;
      case "foldIntensity":
        parsed.foldIntensity = fieldValue;
        break;
      case "brightness":
        parsed.brightness = fieldValue;
        break;
      case "contrast":
        parsed.contrast = fieldValue;
        break;
      case "printAreaX":
        parsed.printAreaX = fieldValue;
        break;
      case "printAreaY":
        parsed.printAreaY = fieldValue;
        break;
      case "printAreaWidth":
        parsed.printAreaWidth = fieldValue;
        break;
      case "printAreaHeight":
        parsed.printAreaHeight = fieldValue;
        break;
      default:
        break;
    }
  }

  if (raw.maskPath !== undefined) {
    if (raw.maskPath !== null && typeof raw.maskPath !== "string") {
      return { ok: false, error: "compositionSettings.maskPath must be a string" };
    }
    parsed.maskPath = raw.maskPath;
  }

  return { ok: true, value: parsed };
}

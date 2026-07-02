import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sanitizeCompositionSettings } from "@/lib/composition-settings";
import { readImageUpload, UploadValidationError } from "@/lib/image-upload";
import { requireJsonObject, requiredStringField } from "@/lib/request-fields";
import {
  COMPOSITION_MASK_DIR,
  ensureUploadDirs,
  safeDeletePublicFile,
  toPublicPath,
} from "@/lib/storage";
import fs from "fs/promises";
import path from "path";

function idsFromUrl(request: Request) {
  const url = new URL(request.url);
  return {
    modelId: url.searchParams.get("modelId") ?? "",
    shirtId: url.searchParams.get("shirtId") ?? "",
    poseId: url.searchParams.get("poseId") ?? "",
  };
}

function hasIds(ids: { modelId: string; shirtId: string; poseId: string }) {
  return ids.modelId && ids.shirtId && ids.poseId;
}

function requiredValue(getValue: (name: string) => unknown, name: string) {
  return requiredStringField({ [name]: getValue(name) }, name);
}

function parseNumericValue(value: unknown) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : Number.NaN;
}

function assertFiniteNumeric(value: number, fieldName: string) {
  if (!Number.isFinite(value)) {
    throw new Error(`compositionSettings.${fieldName} must be a finite number`);
  }
}

function readCompositionNumeric(
  getValue: (name: string) => unknown,
  name: string
) {
  const rawValue = getValue(name);
  if (rawValue === null || rawValue === undefined) {
    return undefined;
  }

  const value = parseNumericValue(rawValue);
  assertFiniteNumeric(value, name);
  return value;
}

export async function GET(request: Request) {
  const ids = idsFromUrl(request);
  if (!hasIds(ids)) {
    return NextResponse.json(
      { error: "modelId, shirtId, and poseId are required" },
      { status: 400 }
    );
  }

  const setting = await prisma.compositionSetting.findUnique({
    where: { modelId_shirtId_poseId: ids },
  });

  return NextResponse.json({
    exists: Boolean(setting),
    ...ids,
    ...sanitizeCompositionSettings(setting),
  });
}

export async function POST(request: Request) {
  try {
    await ensureUploadDirs();
    const contentType = request.headers.get("content-type") ?? "";
    const isMultipart = contentType.includes("multipart/form-data");
    let getValue: (name: string) => unknown;
    let maskFile: FormDataEntryValue | null = null;

    if (isMultipart) {
      const formData = await request.formData();
      getValue = (name: string) => formData.get(name);
      const mask = formData.get("mask");
      maskFile = mask instanceof File && mask.size === 0 ? null : mask;
    } else {
      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return NextResponse.json(
          { error: "Request body must be valid JSON" },
          { status: 400 }
        );
      }
      const jsonBody = requireJsonObject(rawBody);
      if (!jsonBody.ok) {
        return NextResponse.json({ error: jsonBody.error }, { status: 400 });
      }
      getValue = (name: string) => jsonBody.value[name];
    }

    const modelId = requiredValue(getValue, "modelId");
    const shirtId = requiredValue(getValue, "shirtId");
    const poseId = requiredValue(getValue, "poseId");
    if (!modelId.ok)
      return NextResponse.json({ error: modelId.error }, { status: 400 });
    if (!shirtId.ok)
      return NextResponse.json({ error: shirtId.error }, { status: 400 });
    if (!poseId.ok)
      return NextResponse.json({ error: poseId.error }, { status: 400 });

    const ids = {
      modelId: modelId.value,
      shirtId: shirtId.value,
      poseId: poseId.value,
    };

    if (!hasIds(ids)) {
      return NextResponse.json(
        { error: "modelId, shirtId, and poseId are required" },
        { status: 400 }
      );
    }

    let maskPath: string | null | undefined =
      typeof getValue("maskPath") === "string"
        ? String(getValue("maskPath"))
        : undefined;
    const clearMask = getValue("clearMask") === "true";

    // Fetch previous for cleanup of replaced mask
    const existing = await prisma.compositionSetting.findUnique({
      where: { modelId_shirtId_poseId: ids },
    });
    const previousMaskPath = existing?.maskPath ?? null;

    if (maskFile) {
      const upload = await readImageUpload(maskFile);
      const safeName = `${ids.modelId}-${ids.shirtId}-${ids.poseId}`.replace(
        /[^a-z0-9_-]/gi,
        "_"
      );
      const filePath = path.join(
        COMPOSITION_MASK_DIR,
        `${Date.now()}-${safeName}.${upload.ext}`
      );
      await fs.writeFile(filePath, upload.buffer);
      maskPath = toPublicPath(filePath);
    }

    if (clearMask) maskPath = null;

    let settings: ReturnType<typeof sanitizeCompositionSettings>;
    try {
      settings = sanitizeCompositionSettings({
        centerX: readCompositionNumeric(getValue, "centerX"),
        centerY: readCompositionNumeric(getValue, "centerY"),
        scale: readCompositionNumeric(getValue, "scale"),
        rotation: readCompositionNumeric(getValue, "rotation"),
        foldIntensity: readCompositionNumeric(getValue, "foldIntensity"),
        brightness: readCompositionNumeric(getValue, "brightness"),
        contrast: readCompositionNumeric(getValue, "contrast"),
        printAreaX: readCompositionNumeric(getValue, "printAreaX"),
        printAreaY: readCompositionNumeric(getValue, "printAreaY"),
        printAreaWidth: readCompositionNumeric(getValue, "printAreaWidth"),
        printAreaHeight: readCompositionNumeric(getValue, "printAreaHeight"),
        maskPath,
      });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("compositionSettings.")) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }

    const saved = await prisma.compositionSetting.upsert({
      where: { modelId_shirtId_poseId: ids },
      create: { ...ids, ...settings },
      update: settings,
    });

    // Best-effort cleanup of previous mask when replaced or cleared.
    const newMask = saved.maskPath;
    if (previousMaskPath && previousMaskPath !== newMask) {
      void safeDeletePublicFile(previousMaskPath);
    }

    return NextResponse.json(saved);
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error(error);
    return NextResponse.json(
      { error: "Failed to save composition settings" },
      { status: 500 }
    );
  }
}

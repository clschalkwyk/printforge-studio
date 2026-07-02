import { NextResponse } from "next/server";
import path from "path";
import { prisma } from "@/lib/db";
import { downloadFile } from "@/lib/download";
import { buildBaseModelReferencePrompt } from "@/lib/prompts";
import { PublicError, publicErrorMessage } from "@/lib/public-error";
import {
  ensureUploadDirs,
  REFERENCE_DIR,
  safeDeletePublicFile,
  toPublicPath,
} from "@/lib/storage";
import {
  createImageJob,
  waitForWavespeedJob,
  wavespeedConfigured,
  buildWavespeedSeed,
} from "@/lib/wavespeed";

export const maxDuration = 300;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    if (!wavespeedConfigured()) {
      return NextResponse.json(
        { error: "WAVESPEED_API_KEY is not configured" },
        { status: 400 }
      );
    }

    const model = await prisma.model.findUnique({ where: { id } });
    if (!model) {
      return NextResponse.json({ error: "Model not found" }, { status: 404 });
    }

    await ensureUploadDirs();

    const prompt = buildBaseModelReferencePrompt(model.basePrompt);
    const seed = buildWavespeedSeed(`${model.id}|${prompt}|768x1024`);
    const job = await createImageJob({
      prompt,
      width: 768,
      height: 1024,
      seed,
    });
    const completed = await waitForWavespeedJob(job);
    if (!completed.outputUrl) {
      throw new PublicError("Image generation service did not return an image.");
    }

    const safeName = model.name.replace(/[^a-z0-9]/gi, "_").toLowerCase();
    const filePath = path.join(
      REFERENCE_DIR,
      `base-${model.id}-${Date.now()}-${safeName}.png`
    );
    await downloadFile(completed.outputUrl, filePath);

    const newPublicPath = toPublicPath(filePath);
    const oldPath = model.referenceImagePath;

    const updated = await prisma.model.update({
      where: { id },
      data: { referenceImagePath: newPublicPath },
    });

    // Best-effort cleanup of previous reference image (stronger file hygiene).
    if (oldPath && oldPath !== newPublicPath) {
      void safeDeletePublicFile(oldPath);
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: publicErrorMessage(error, "Failed to create base image") },
      { status: 500 }
    );
  }
}

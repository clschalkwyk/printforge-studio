import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { runGeneration } from "@/lib/generation-runner";
import { parseGenerationOutputPaths } from "@/lib/generation-parameters";
import { ensureUploadDirs, toAbsPath } from "@/lib/storage";

function hashBuffer(data: Buffer) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

async function createPublicImage(
  absolutePath: string,
  color: { r: number; g: number; b: number }
) {
  await writeFile(
    absolutePath,
    await sharp({
      create: { width: 320, height: 320, channels: 4, background: color },
    }).png().toBuffer()
  );
}

test("runGeneration is deterministic for identical model-photo inputs", async () => {
  const idSuffix = crypto.randomUUID();
  const uploadRoot = path.join(process.cwd(), "public", "uploads");
  const referenceImagePath = path.join(uploadRoot, `${idSuffix}-reference.png`);
  const artworkPath = path.join(uploadRoot, `${idSuffix}-artwork.png`);

  await ensureUploadDirs();
  await createPublicImage(referenceImagePath, { r: 35, g: 35, b: 35 });
  await createPublicImage(artworkPath, { r: 220, g: 30, b: 30 });

  const design = await prisma.design.create({
    data: {
      name: `gen-runner-deterministic-design-${idSuffix}`,
      artworkPath: `/uploads/${idSuffix}-artwork.png`,
      tags: null,
    },
  });
  const model = await prisma.model.create({
    data: {
      name: `gen-runner-deterministic-model-${idSuffix}`,
      description: "deterministic model",
      basePrompt: "deterministic",
      referenceImagePath: `/uploads/${idSuffix}-reference.png`,
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: `gen-runner-deterministic-pose-${idSuffix}`,
      description: "deterministic pose",
      aspectHint: "portrait",
      promptFragment: "arms at side",
    },
  });

  const generation = await prisma.generation.create({
    data: {
      designId: design.id,
      modelId: model.id,
      poseId: pose.id,
      type: "model-photo",
      status: "running",
      prompt: "deterministic test",
    },
  });

  try {
    const input = {
      generationId: generation.id,
      type: "model-photo" as const,
      prompt: "deterministic test",
      artworkPath: `/uploads/${idSuffix}-artwork.png`,
      referenceImagePath: `/uploads/${idSuffix}-reference.png`,
      compositionSettings: {
        centerX: 0.41,
        centerY: 0.58,
        scale: 0.3,
      },
    };

    await runGeneration(input);

    const firstGeneration = await prisma.generation.findUniqueOrThrow({
      where: { id: generation.id },
    });
    const firstOutputPath = parseGenerationOutputPaths(firstGeneration.outputPaths)
      .find((variant) => variant.variant === "original")?.path;

    assert.notEqual(firstOutputPath, undefined);
    const firstOutput = await (await import("node:fs/promises")).readFile(
      toAbsPath(firstOutputPath as string)
    );
    const firstHash = hashBuffer(firstOutput);

    await runGeneration(input);

    const secondGeneration = await prisma.generation.findUniqueOrThrow({
      where: { id: generation.id },
    });
    const secondOutputPath = parseGenerationOutputPaths(secondGeneration.outputPaths)
      .find((variant) => variant.variant === "original")?.path;

    assert.equal(secondOutputPath, firstOutputPath);
    const secondOutput = await (await import("node:fs/promises")).readFile(
      toAbsPath(secondOutputPath as string)
    );
    const secondHash = hashBuffer(secondOutput);

    assert.equal(firstHash, secondHash);
    assert.equal(secondGeneration.status, "done");
  } finally {
    await prisma.generation.deleteMany({ where: { id: generation.id } });
    await prisma.design.deleteMany({ where: { id: design.id } });
    await prisma.model.deleteMany({ where: { id: model.id } });
    await prisma.pose.deleteMany({ where: { id: pose.id } });

    await rm(referenceImagePath, { force: true });
    await rm(artworkPath, { force: true });
    const outputFolder = path.join(process.cwd(), "public", "uploads", "models");
    const generated = path.join(outputFolder, `gen-${generation.id}.png`);
    await rm(generated, { force: true });
    const variantFolder = path.join(outputFolder, generation.id);
    await rm(variantFolder, { force: true, recursive: true });
  }
});

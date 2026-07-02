import assert from "node:assert/strict";
import { access, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { prisma } from "@/lib/db";
import { POST } from "@/app/api/generate/route";
import {
  parseGenerationOutputPaths,
  parseGenerationParameterSnapshot,
} from "@/lib/generation-parameters";
import { applyAdultCrewNeckPlacementPreset } from "@/lib/composition-settings";
import { detectDarkGarmentPrintArea } from "@/lib/print-area-detection";
import {
  ensureUploadDirs,
  toAbsPath,
  toPublicPath,
} from "@/lib/storage";
import sharp from "sharp";

function makeName(prefix: string, suffix: string) {
  return `${prefix}-${suffix}`;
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

async function createModelReferenceWithDarkGarment(
  absolutePath: string,
  color: { r: number; g: number; b: number },
  garment: { x: number; y: number; width: number; height: number; r: number; g: number; b: number }
) {
  const base = await sharp({
    create: { width: 320, height: 320, channels: 4, background: color },
  }).png().toBuffer();

  const garmentLayer = await sharp({
    create: {
      width: garment.width,
      height: garment.height,
      channels: 4,
      background: {
        r: garment.r,
        g: garment.g,
        b: garment.b,
        alpha: 1,
      },
    },
  }).png().toBuffer();

  await sharp(base)
    .composite([{ input: garmentLayer, left: garment.x, top: garment.y }])
    .toFile(absolutePath);
}

async function cleanupFile(pathname: string) {
  await rm(pathname, { force: true });
}

test("returns 429 when running generation limit is exceeded", async () => {
  const previousLimit = process.env.MAX_RUNNING_GENERATIONS;
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();
  const placeholderPath = path.join(process.cwd(), "public", "uploads", "placeholder.png");
  const modelRefPath = path.join(process.cwd(), "public", "uploads", "model-reference.png");

  process.env.MAX_RUNNING_GENERATIONS = "1";
  process.env.WAVESPEED_API_KEY = "disabled";
  await ensureUploadDirs();
  await createPublicImage(placeholderPath, { r: 200, g: 200, b: 200 });
  await createPublicImage(modelRefPath, { r: 80, g: 80, b: 80 });

  const design = await prisma.design.create({
    data: {
      name: makeName("limit-design", idSuffix),
      artworkPath: "/uploads/placeholder.png",
      tags: null,
    },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("limit-model", idSuffix),
      description: "Limit model",
      basePrompt: "Limit base prompt",
      referenceImagePath: "/uploads/model-reference.png",
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("limit-pose", idSuffix),
      description: "Limit pose",
      aspectHint: "portrait",
      promptFragment: "standing still",
    },
  });

  const sourceGeneration = await prisma.generation.create({
    data: {
      designId: design.id,
      modelId: model.id,
      poseId: pose.id,
      type: "model-photo",
      status: "done",
      prompt: "source",
      outputPaths: JSON.stringify([
        { variant: "original", path: "/uploads/placeholder.png" },
      ]),
    },
  });

  await prisma.generation.create({
    data: {
      designId: design.id,
      modelId: model.id,
      poseId: pose.id,
      type: "model-photo",
      status: "running",
      prompt: "blocking",
    },
  });

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "video",
          sourceGenerationId: sourceGeneration.id,
          designId: design.id,
        }),
      })
    );

    assert.equal(response.status, 429);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, "Too many generations are already running. Try again shortly.");
    assert.equal(response.headers.get("retry-after"), "5");
  } finally {
    await prisma.generation.deleteMany({
      where: {
        id: {
          in: [sourceGeneration.id],
        },
      },
    });
    await prisma.generation.deleteMany({
      where: {
        designId: design.id,
      },
    });
    await prisma.design.delete({ where: { id: design.id } });
    await prisma.model.delete({ where: { id: model.id } });
  await prisma.pose.delete({ where: { id: pose.id } });
    if (previousLimit === undefined) {
      delete process.env.MAX_RUNNING_GENERATIONS;
    } else {
      process.env.MAX_RUNNING_GENERATIONS = previousLimit;
    }
    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
    await cleanupFile(placeholderPath);
    await cleanupFile(modelRefPath);
  }
});

test("ignores stale running generations when enforcing the cap", async () => {
  const previousLimit = process.env.MAX_RUNNING_GENERATIONS;
  const previousStaleMinutes = process.env.STUCK_GENERATION_MINUTES;
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();

  process.env.MAX_RUNNING_GENERATIONS = "1";
  process.env.STUCK_GENERATION_MINUTES = "5";
  process.env.WAVESPEED_API_KEY = "disabled";

  const staleLimit = new Date(Date.now() - 10 * 60_000);

  const design = await prisma.design.create({
    data: {
      name: makeName("limit-design", idSuffix),
      artworkPath: "/uploads/placeholder.png",
      tags: null,
    },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("limit-model", idSuffix),
      description: "Limit model",
      basePrompt: "Limit base prompt",
      referenceImagePath: "/uploads/model-reference.png",
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("limit-pose", idSuffix),
      description: "Limit pose",
      aspectHint: "portrait",
      promptFragment: "standing still",
    },
  });

  const staleGeneration = await prisma.generation.create({
    data: {
      designId: design.id,
      modelId: model.id,
      poseId: pose.id,
      type: "model-photo",
      status: "running",
      prompt: "stale",
    },
  });

  await prisma.generation.update({
    where: { id: staleGeneration.id },
    data: { updatedAt: staleLimit },
  });

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "video",
          sourceGenerationId: "not-existing-source-id",
          designId: design.id,
        }),
      })
    );

    const body = (await response.json()) as { error?: string };
    assert.equal(response.status, 404);
    assert.equal(
      body.error,
      "Source model-photo generation not found or incomplete"
    );
  } finally {
    await prisma.generation.deleteMany({
      where: {
        designId: design.id,
      },
    });
    await prisma.design.delete({ where: { id: design.id } });
    await prisma.model.delete({ where: { id: model.id } });
    await prisma.pose.delete({ where: { id: pose.id } });

    if (previousLimit === undefined) {
      delete process.env.MAX_RUNNING_GENERATIONS;
    } else {
      process.env.MAX_RUNNING_GENERATIONS = previousLimit;
    }
    if (previousStaleMinutes === undefined) {
      delete process.env.STUCK_GENERATION_MINUTES;
    } else {
      process.env.STUCK_GENERATION_MINUTES = previousStaleMinutes;
    }
    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
  }
});

test("accepts model-photo composition settings with brightness and contrast", async () => {
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();

  process.env.WAVESPEED_API_KEY = "disabled";

  const design = await prisma.design.create({
    data: {
      name: makeName("composition-model-photo", idSuffix),
      artworkPath: "/uploads/test-skull.png",
      tags: null,
    },
  });

  const shirt = await prisma.shirt.create({
    data: {
      name: makeName("composition-shirt", idSuffix),
      color: "black",
    },
  });

  const model = await prisma.model.create({
    data: {
      name: makeName("composition-model", idSuffix),
      description: "composition model for settings payload",
      basePrompt: "composition base prompt",
      referenceImagePath: "/uploads/references/base-a109e98b-f181-4908-9b64-1c5a8715c54c-1782913838919-ghost.png",
    },
  });

  const pose = await prisma.pose.create({
    data: {
      name: makeName("composition-pose", idSuffix),
      description: "composition pose",
      aspectHint: "portrait",
      promptFragment: "hands at side",
    },
  });

  let generationId: string | null = null;

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "model-photo",
          designId: design.id,
          shirtId: shirt.id,
          modelId: model.id,
          poseId: pose.id,
          compositionSettings: {
            centerX: 0.5,
            centerY: 0.54,
            scale: 0.31,
            rotation: 0,
            foldIntensity: 1.1,
            printAreaX: 0.31,
            printAreaY: 0.41,
            printAreaWidth: 0.38,
            printAreaHeight: 0.42,
            brightness: 1.2,
            contrast: 0.9,
          },
        }),
      })
    );

    assert.equal(response.status, 202);
    const payload = (await response.json()) as { id: string; status: string };
    generationId = payload.id;
    assert.equal(payload.status, "running");

    let generation = await prisma.generation.findUniqueOrThrow({
      where: { id: generationId },
    });

    for (let i = 0; i < 40; i++) {
      if (generation.status !== "running") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
      generation = await prisma.generation.findUniqueOrThrow({
        where: { id: generationId },
      });
    }

    assert.notEqual(generation.status, "running");
    assert.equal(
      generation.status === "done" || generation.status === "failed",
      true
    );

    const snapshot = parseGenerationParameterSnapshot(generation.parameterSnapshot);
    assert.notEqual(snapshot, null);
    assert.equal(snapshot?.referenceSource, "model-reference-with-design-overlay");
    assert.equal(snapshot?.compositionSettings?.brightness, 1.2);
    assert.equal(snapshot?.compositionSettings?.contrast, 0.9);
  } finally {
    if (generationId) {
      await prisma.generation.deleteMany({ where: { id: generationId } });
    }
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirt.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);

    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
  }
});

test("uses research-backed Premium Graphic Tee defaults when composition settings are omitted", async () => {
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();
  process.env.WAVESPEED_API_KEY = "disabled";

  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const modelRefPath = path.join(uploadsRoot, "references", `${idSuffix}.png`);
  const artworkPath = path.join(uploadsRoot, `${idSuffix}-artwork.png`);
  const expectedComposition = applyAdultCrewNeckPlacementPreset(
    "premium-graphic-tee",
    undefined,
    "L"
  );

  await ensureUploadDirs();
  await createPublicImage(modelRefPath, { r: 50, g: 50, b: 50 });
  await createPublicImage(artworkPath, { r: 220, g: 0, b: 40 });

  const design = await prisma.design.create({
    data: {
      name: makeName("composition-default", idSuffix),
      artworkPath: toPublicPath(artworkPath),
      tags: null,
    },
  });

  const shirt = await prisma.shirt.create({
    data: {
      name: makeName("composition-default-shirt", idSuffix),
      color: "black",
    },
  });

  const model = await prisma.model.create({
    data: {
      name: makeName("composition-default-model", idSuffix),
      description: "composition default model",
      basePrompt: "composition default base",
      referenceImagePath: toPublicPath(modelRefPath),
    },
  });

  const pose = await prisma.pose.create({
    data: {
      name: makeName("composition-default-pose", idSuffix),
      description: "composition default pose",
      aspectHint: "portrait",
      promptFragment: "arms at side",
    },
  });

  const generatedFiles = new Set<string>();
  let generationId: string | null = null;

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "model-photo",
          designId: design.id,
          shirtId: shirt.id,
          modelId: model.id,
          poseId: pose.id,
        }),
      })
    );

    assert.equal(response.status, 202);
    const payload = (await response.json()) as { id: string; status: string };
    generationId = payload.id;
    assert.equal(payload.status, "running");

    let generation = await prisma.generation.findUniqueOrThrow({
      where: { id: generationId },
    });
    for (let i = 0; i < 80; i++) {
      if (generation.status !== "running") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
      generation = await prisma.generation.findUniqueOrThrow({
        where: { id: generationId },
      });
    }

    assert.equal(generation.status, "done");
    const snapshot = parseGenerationParameterSnapshot(generation.parameterSnapshot);
    assert.notEqual(snapshot, null);
    assert.equal(
      snapshot?.compositionSettings?.centerX,
      expectedComposition.centerX
    );
    assert.equal(
      snapshot?.compositionSettings?.centerY,
      expectedComposition.centerY
    );
    assert.equal(
      snapshot?.compositionSettings?.scale,
      expectedComposition.scale
    );

    const outputs = parseGenerationOutputPaths(generation.outputPaths);
    const original = outputs.find((item) => item.variant === "original");
    assert.notEqual(original, undefined);
    const originalAbs = toAbsPath(original.path);
    await access(originalAbs);
    generatedFiles.add(originalAbs);
  } finally {
    if (generationId) {
      await prisma.generation.delete({ where: { id: generationId } }).catch(
        () => undefined
      );
    }
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirt.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);

    await cleanupFile(modelRefPath);
    await cleanupFile(artworkPath);
    for (const file of generatedFiles) {
      await cleanupFile(file);
    }
    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
  }
});

test("uses detected print area on model reference as placement baseline", async () => {
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();
  process.env.WAVESPEED_API_KEY = "disabled";

  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const modelRefPath = path.join(
    uploadsRoot,
    `${idSuffix}-detected-reference.png`
  );
  const artworkPath = path.join(uploadsRoot, `${idSuffix}-artwork.png`);
  const generatedFiles = new Set<string>();
  let generationId: string | null = null;

  await ensureUploadDirs();
  await createModelReferenceWithDarkGarment(
    modelRefPath,
    { r: 220, g: 220, b: 220 },
    {
      x: 62,
      y: 90,
      width: 196,
      height: 170,
      r: 30,
      g: 30,
      b: 30,
    }
  );
  await createPublicImage(artworkPath, { r: 160, g: 10, b: 10 });

  const detectedPrintArea = await detectDarkGarmentPrintArea(modelRefPath);
  assert.notEqual(detectedPrintArea, null);
  assert.ok(detectedPrintArea);
  const expectedComposition = applyAdultCrewNeckPlacementPreset(
    "premium-graphic-tee",
    detectedPrintArea,
    "L"
  );

  const design = await prisma.design.create({
    data: {
      name: makeName("detected-composition-design", idSuffix),
      artworkPath: toPublicPath(artworkPath),
      tags: null,
    },
  });
  const shirt = await prisma.shirt.create({
    data: {
      name: makeName("detected-composition-shirt", idSuffix),
      color: "black",
    },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("detected-composition-model", idSuffix),
      description: "detected composition default model",
      basePrompt: "detection baseline",
      referenceImagePath: toPublicPath(modelRefPath),
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("detected-composition-pose", idSuffix),
      description: "detected pose",
      aspectHint: "portrait",
      promptFragment: "arms relaxed",
    },
  });

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "model-photo",
          designId: design.id,
          shirtId: shirt.id,
          modelId: model.id,
          poseId: pose.id,
        }),
      })
    );

    assert.equal(response.status, 202);
    const payload = (await response.json()) as { id: string; status: string };
    generationId = payload.id;
    assert.equal(payload.status, "running");

    let generation = await prisma.generation.findUniqueOrThrow({
      where: { id: generationId },
    });
    for (let i = 0; i < 80; i++) {
      if (generation.status !== "running") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
      generation = await prisma.generation.findUniqueOrThrow({
        where: { id: generationId },
      });
    }

    assert.equal(generation.status, "done");
    const snapshot = parseGenerationParameterSnapshot(generation.parameterSnapshot);
    assert.notEqual(snapshot, null);
    assert.equal(
      snapshot?.compositionSettings?.centerX,
      expectedComposition.centerX
    );
    assert.equal(
      snapshot?.compositionSettings?.centerY,
      expectedComposition.centerY
    );
    assert.equal(
      snapshot?.compositionSettings?.scale,
      expectedComposition.scale
    );

    const outputs = parseGenerationOutputPaths(generation.outputPaths);
    const original = outputs.find((item) => item.variant === "original");
    assert.notEqual(original, undefined);
    if (original) {
      const originalAbs = toAbsPath(original.path);
      await access(originalAbs);
      generatedFiles.add(originalAbs);
    }
  } finally {
    if (generationId) {
      await prisma.generation.deleteMany({ where: { id: generationId } });
    }
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirt.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);

    await cleanupFile(modelRefPath);
    await cleanupFile(artworkPath);
    for (const file of generatedFiles) {
      await cleanupFile(file);
    }

    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
  }
});

test("requires existing design artwork image for model-photo generation", async () => {
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();
  process.env.WAVESPEED_API_KEY = "disabled";

  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const designRefPath = path.join(uploadsRoot, `${idSuffix}-missing-artwork.png`);
  const modelRefPath = path.join(uploadsRoot, `${idSuffix}-missing-reference.png`);
  const artworkPath = toPublicPath(designRefPath);
  const referenceImagePath = toPublicPath(modelRefPath);

  await ensureUploadDirs();
  await createPublicImage(modelRefPath, { r: 40, g: 40, b: 40 });

  const design = await prisma.design.create({
    data: {
      name: makeName("missing-artwork-design", idSuffix),
      artworkPath,
      tags: null,
    },
  });
  const shirt = await prisma.shirt.create({
    data: {
      name: makeName("missing-artwork-shirt", idSuffix),
      color: "black",
    },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("missing-artwork-model", idSuffix),
      description: "missing artwork model",
      basePrompt: "missing artwork base",
      referenceImagePath,
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("missing-artwork-pose", idSuffix),
      description: "missing artwork pose",
      aspectHint: "portrait",
      promptFragment: "arms at side",
    },
  });

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "model-photo",
          designId: design.id,
          shirtId: shirt.id,
          modelId: model.id,
          poseId: pose.id,
        }),
      })
    );

    assert.equal(response.status, 400);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, "Design artwork is unavailable");
  } finally {
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirt.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);
    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
  }
});

test("requires existing source model photo output for video generation", async () => {
  const previousLimit = process.env.MAX_RUNNING_GENERATIONS;
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  const idSuffix = crypto.randomUUID();
  process.env.MAX_RUNNING_GENERATIONS = "99";
  process.env.WAVESPEED_API_KEY = "disabled";

  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const modelRefPath = path.join(uploadsRoot, `${idSuffix}-model-ref.png`);
  const artworkPath = path.join(uploadsRoot, `${idSuffix}-artwork.png`);
  const missingOutput = toPublicPath(path.join(uploadsRoot, `${idSuffix}-missing-output.png`));

  await ensureUploadDirs();
  await createPublicImage(modelRefPath, { r: 40, g: 40, b: 40 });
  await createPublicImage(artworkPath, { r: 200, g: 0, b: 40 });

  const design = await prisma.design.create({
    data: {
      name: makeName("video-missing-source-design", idSuffix),
      artworkPath: toPublicPath(artworkPath),
      tags: null,
    },
  });
  const shirt = await prisma.shirt.create({
    data: {
      name: makeName("video-missing-source-shirt", idSuffix),
      color: "black",
    },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("video-missing-source-model", idSuffix),
      description: "video missing source model",
      basePrompt: "video missing source base",
      referenceImagePath: toPublicPath(modelRefPath),
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("video-missing-source-pose", idSuffix),
      description: "video missing source pose",
      aspectHint: "portrait",
      promptFragment: "arms at side",
    },
  });
  const source = await prisma.generation.create({
    data: {
      designId: design.id,
      modelId: model.id,
      poseId: pose.id,
      type: "model-photo",
      status: "done",
      prompt: "source done",
      outputPaths: JSON.stringify([
        { variant: "original", path: missingOutput },
      ]),
    },
  });

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "video",
          sourceGenerationId: source.id,
          designId: design.id,
        }),
      })
    );

    assert.equal(response.status, 400);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, "Source model photo is unavailable");
  } finally {
    await prisma.generation.deleteMany({ where: { id: source.id } }).catch(
      () => undefined
    );
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirt.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);
    if (previousLimit === undefined) {
      delete process.env.MAX_RUNNING_GENERATIONS;
    } else {
      process.env.MAX_RUNNING_GENERATIONS = previousLimit;
    }
    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
    await cleanupFile(artworkPath);
    await cleanupFile(modelRefPath);
  }
});

test("requires a model reference image before deterministic model-photo generation", async () => {
  const idSuffix = crypto.randomUUID();

  const design = await prisma.design.create({
    data: {
      name: makeName("missing-reference-design", idSuffix),
      artworkPath: "/uploads/test-skull.png",
      tags: null,
    },
  });
  const shirt = await prisma.shirt.create({
    data: { name: makeName("missing-reference-shirt", idSuffix), color: "black" },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("missing-reference-model", idSuffix),
      description: "missing ref",
      basePrompt: "missing ref base",
      referenceImagePath: null,
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("missing-reference-pose", idSuffix),
      description: "missing ref pose",
      aspectHint: "portrait",
      promptFragment: "arms at side",
    },
  });

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "model-photo",
          designId: design.id,
          shirtId: shirt.id,
          modelId: model.id,
          poseId: pose.id,
        }),
      })
    );

    assert.equal(response.status, 400);
    const body = (await response.json()) as { error?: string };
    assert.equal(
      body.error,
      "Create a model reference image first. Deterministic model photos use that target image."
    );
  } finally {
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirt.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);
  }
});

test("renders a complete model-photo run and writes output artifacts", async () => {
  const previousApiKey = process.env.WAVESPEED_API_KEY;
  process.env.WAVESPEED_API_KEY = "disabled";

  const idSuffix = crypto.randomUUID();
  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const modelRefPath = path.join(uploadsRoot, "references", `${idSuffix}.png`);
  const artworkPath = path.join(uploadsRoot, `${idSuffix}-artwork.png`);
  const extraOutput = new Set<string>();

  await ensureUploadDirs();

  let generationId: string | null = null;
  let designId = "";
  let modelId = "";
  let poseId = "";
  let shirtId = "";

  await createPublicImage(modelRefPath, { r: 50, g: 50, b: 70 });
  await createPublicImage(artworkPath, { r: 220, g: 20, b: 40 });

  const design = await prisma.design.create({
    data: {
      name: makeName("real-run-design", idSuffix),
      artworkPath: toPublicPath(artworkPath),
      tags: null,
    },
  });
  const shirt = await prisma.shirt.create({
    data: { name: makeName("real-run-shirt", idSuffix), color: "black" },
  });
  const model = await prisma.model.create({
    data: {
      name: makeName("real-run-model", idSuffix),
      description: "real run model",
      basePrompt: "real run base",
      referenceImagePath: toPublicPath(modelRefPath),
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: makeName("real-run-pose", idSuffix),
      description: "real run pose",
      aspectHint: "portrait",
      promptFragment: "arms crossed",
    },
  });

  designId = design.id;
  shirtId = shirt.id;
  modelId = model.id;
  poseId = pose.id;

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "model-photo",
          designId,
          shirtId,
          modelId,
          poseId,
          compositionSettings: {
            centerX: 0.5,
            centerY: 0.53,
            scale: 0.28,
            rotation: 0,
            foldIntensity: 1,
            printAreaX: 0.31,
            printAreaY: 0.41,
            printAreaWidth: 0.38,
            printAreaHeight: 0.42,
            brightness: 1,
            contrast: 1,
          },
        }),
      })
    );
    assert.equal(response.status, 202);

    const payload = (await response.json()) as { id: string; status: string };
    generationId = payload.id;
    assert.equal(payload.status, "running");

    let generation = await prisma.generation.findUniqueOrThrow({
      where: { id: generationId },
    });
    for (let i = 0; i < 80; i++) {
      if (generation.status !== "running") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
      generation = await prisma.generation.findUniqueOrThrow({
        where: { id: generationId },
      });
    }

    assert.equal(generation.status, "done");
    const snapshot = parseGenerationParameterSnapshot(generation.parameterSnapshot);
    assert.equal(snapshot?.referenceSource, "model-reference-with-design-overlay");

    const outputs = parseGenerationOutputPaths(generation.outputPaths);
    assert.equal(outputs.some((output) => output.variant === "original"), true);
    const original = outputs.find((output) => output.variant === "original");
    assert.notEqual(original, undefined);

    const originalAbs = toAbsPath(original.path);
    await access(originalAbs);
    extraOutput.add(originalAbs);
  } finally {
    if (generationId) {
      const generation = await prisma.generation.findUnique({
        where: { id: generationId },
      });
      const outputs = parseGenerationOutputPaths(generation?.outputPaths);
      for (const output of outputs) {
        const absolute = toAbsPath(output.path);
        extraOutput.add(absolute);
      }
      await prisma.generation.deleteMany({ where: { id: generationId } });
    }

    await prisma.pose.delete({ where: { id: poseId } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: modelId } }).catch(() => undefined);
    await prisma.shirt.delete({ where: { id: shirtId } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: designId } }).catch(() => undefined);
    await cleanupFile(modelRefPath);
    await cleanupFile(artworkPath);
    for (const generated of extraOutput) {
      await cleanupFile(generated);
    }

    if (previousApiKey === undefined) {
      delete process.env.WAVESPEED_API_KEY;
    } else {
      process.env.WAVESPEED_API_KEY = previousApiKey;
    }
  }
});

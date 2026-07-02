import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { ensureUploadDirs } from "@/lib/storage";
import { GET } from "@/app/api/composition-settings/detect-print-area/route";

test("returns a print area for a detected model reference", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "detect-route-test-"));
  const uploadDir = path.join(process.cwd(), "public", "uploads", "references");
  await ensureUploadDirs();
  const imageName = `${path.basename(dir)}.png`;
  const absPath = path.join(uploadDir, imageName);

  try {
    await sharp({
      create: {
        width: 200,
        height: 260,
        channels: 3,
        background: "#333",
      },
    })
      .png()
      .composite([
        {
          input: Buffer.from(`
            <svg xmlns="http://www.w3.org/2000/svg" width="200" height="260">
              <path d="M55 80 L145 80 L170 250 L30 250 Z" fill="#f6f4ef"/>
            </svg>
          `),
          top: 0,
          left: 0,
        },
      ])
      .toFile(absPath);

    const model = await prisma.model.create({
      data: {
        name: `Detect Model ${imageName}`,
        description: "detect model test",
        basePrompt: "model reference prompt",
        referenceImagePath: `/uploads/references/${imageName}`,
      },
    });

    try {
      const res = await GET(
        new Request(
          `http://localhost/api/composition-settings/detect-print-area?modelId=${model.id}`
        )
      );
      const payload = (await res.json()) as Record<string, unknown>;

      assert.equal(res.status, 200);
      assert.equal(typeof payload.printAreaX, "number");
      assert.equal(typeof payload.printAreaY, "number");
      assert.equal(typeof payload.printAreaWidth, "number");
      assert.equal(typeof payload.printAreaHeight, "number");
    } finally {
      await prisma.model.delete({ where: { id: model.id } });
    }
  } finally {
    await Promise.all([
      rm(dir, { recursive: true, force: true }),
      rm(absPath, { force: true }),
    ]);
  }
});

test("rejects requests without a model reference image", async () => {
  const model = await prisma.model.create({
    data: {
      name: `Prompt-only ${crypto.randomUUID()}`,
      description: "prompt-only model",
      basePrompt: "base prompt",
    },
  });

  try {
    const res = await GET(
      new Request(
        `http://localhost/api/composition-settings/detect-print-area?modelId=${model.id}`
      )
    );
    const payload = (await res.json()) as { error?: string };

    assert.equal(res.status, 400);
    assert.equal(payload.error, "Model reference image is required");
  } finally {
    await prisma.model.delete({ where: { id: model.id } });
  }
});

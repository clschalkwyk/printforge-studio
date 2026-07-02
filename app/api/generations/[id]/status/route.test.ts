import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "@/app/api/generations/[id]/status/route";
import { prisma } from "@/lib/db";

function toRequestWithParams(id: string) {
  return new Request(`http://localhost/api/generations/${id}/status`, {
    method: "GET",
  });
}

test("returns 404 for missing generation", async () => {
  const response = await GET(toRequestWithParams("non-existent-id"), {
    params: Promise.resolve({ id: "non-existent-id" }),
  });

  assert.equal(response.status, 404);
  const body = (await response.json()) as { error?: string };
  assert.equal(body.error, "Generation not found");
});

test("returns generation status for existing generation", async () => {
  const idSuffix = crypto.randomUUID();

  const design = await prisma.design.create({
    data: {
      name: `status-design-${idSuffix}`,
      artworkPath: "/uploads/placeholder.png",
      tags: null,
    },
  });
  const model = await prisma.model.create({
    data: {
      name: `status-model-${idSuffix}`,
      description: "Status model",
      basePrompt: "status",
      referenceImagePath: "/uploads/placeholder.png",
    },
  });
  const pose = await prisma.pose.create({
    data: {
      name: `status-pose-${idSuffix}`,
      description: "Status pose",
      aspectHint: "portrait",
      promptFragment: "status",
    },
  });

  const generation = await prisma.generation.create({
    data: {
      designId: design.id,
      modelId: model.id,
      poseId: pose.id,
      type: "model-photo",
      status: "running",
      prompt: "status check",
    },
  });

  try {
    const response = await GET(toRequestWithParams(generation.id), {
      params: Promise.resolve({ id: generation.id }),
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { id: string; status: string };
    assert.equal(body.id, generation.id);
    assert.equal(body.status, "running");
    assert.equal(body.designId, design.id);
    assert.equal(body.modelId, model.id);
    assert.equal(body.poseId, pose.id);
  } finally {
    await prisma.generation.delete({ where: { id: generation.id } }).catch(() => undefined);
    await prisma.design.delete({ where: { id: design.id } }).catch(() => undefined);
    await prisma.model.delete({ where: { id: model.id } }).catch(() => undefined);
    await prisma.pose.delete({ where: { id: pose.id } }).catch(() => undefined);
  }
});

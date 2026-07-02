import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "@/lib/db";
import { GET, POST } from "@/app/api/composition-settings/route";

test("requires all ids for retrieving composition settings", async () => {
  const res = await GET(
    new Request("http://localhost/api/composition-settings?modelId=model-only")
  );
  const body = (await res.json()) as { error?: string };

  assert.equal(res.status, 400);
  assert.equal(body.error, "modelId, shirtId, and poseId are required");
});

test("stores and reads composed placement settings", async () => {
  const idSuffix = crypto.randomUUID();

  const model = await prisma.model.create({
    data: {
      name: `Composition Model ${idSuffix}`,
      description: "composition model test",
      basePrompt: "base composition prompt",
    },
  });

  const shirt = await prisma.shirt.create({
    data: {
      name: `Composition Shirt ${idSuffix}`,
      color: "black",
    },
  });

  const pose = await prisma.pose.create({
    data: {
      name: `Composition Pose ${idSuffix}`,
      description: "composition pose test",
      aspectHint: "portrait",
      promptFragment: "hands on hips",
    },
  });

  try {
    const getParams = new URLSearchParams({
      modelId: model.id,
      shirtId: shirt.id,
      poseId: pose.id,
    });
    const before = await GET(
      new Request(`http://localhost/api/composition-settings?${getParams}`)
    );
    const beforeBody = (await before.json()) as {
      exists: boolean;
      centerX: number;
    };
    assert.equal(before.status, 200);
    assert.equal(beforeBody.exists, false);
    assert.equal(typeof beforeBody.centerX, "number");

    const postBody = new FormData();
    postBody.set("modelId", model.id);
    postBody.set("shirtId", shirt.id);
    postBody.set("poseId", pose.id);
    postBody.set("centerX", "0.47");
    postBody.set("centerY", "0.46");
    postBody.set("scale", "0.31");
    postBody.set("rotation", "4");
    postBody.set("foldIntensity", "1.1");
    postBody.set("brightness", "1.4");
    postBody.set("contrast", "0.8");
    postBody.set("printAreaX", "0.21");
    postBody.set("printAreaY", "0.27");
    postBody.set("printAreaWidth", "0.56");
    postBody.set("printAreaHeight", "0.38");

    const saved = await POST(new Request("http://localhost/api/composition-settings", {
      method: "POST",
      body: postBody,
    }));
    const savedBody = (await saved.json()) as { id: string; centerX: number };
    assert.equal(saved.status, 200);
    assert.equal(savedBody.centerX, 0.47);
    assert.equal(savedBody.brightness, 1.4);
    assert.equal(savedBody.contrast, 0.8);
    assert.equal(savedBody.printAreaWidth, 0.56);

    const after = await GET(
      new Request(`http://localhost/api/composition-settings?${getParams}`)
    );
    const afterBody = (await after.json()) as { exists: boolean; centerX: number };
    assert.equal(after.status, 200);
    assert.equal(afterBody.exists, true);
    assert.equal(afterBody.centerX, 0.47);
    assert.equal(afterBody.brightness, 1.4);
    assert.equal(afterBody.contrast, 0.8);
    assert.equal(afterBody.scale, 0.31);
  } finally {
    await prisma.compositionSetting.deleteMany({
      where: {
        modelId: model.id,
        shirtId: shirt.id,
        poseId: pose.id,
      },
    });
    await prisma.pose.delete({ where: { id: pose.id } });
    await prisma.shirt.delete({ where: { id: shirt.id } });
    await prisma.model.delete({ where: { id: model.id } });
  }
});

test("stores and reads composed placement settings via JSON", async () => {
  const idSuffix = crypto.randomUUID();

  const model = await prisma.model.create({
    data: {
      name: `Composition JSON Model ${idSuffix}`,
      description: "composition json model test",
      basePrompt: "base composition json prompt",
    },
  });

  const shirt = await prisma.shirt.create({
    data: {
      name: `Composition JSON Shirt ${idSuffix}`,
      color: "black",
    },
  });

  const pose = await prisma.pose.create({
    data: {
      name: `Composition JSON Pose ${idSuffix}`,
      description: "composition pose json test",
      aspectHint: "portrait",
      promptFragment: "hands on hips",
    },
  });

  try {
    const getParams = new URLSearchParams({
      modelId: model.id,
      shirtId: shirt.id,
      poseId: pose.id,
    });

    const res = await POST(
      new Request("http://localhost/api/composition-settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          modelId: model.id,
          shirtId: shirt.id,
          poseId: pose.id,
          centerX: 0.47,
          centerY: 0.46,
          scale: 0.31,
          rotation: 4,
          foldIntensity: 1.1,
          brightness: 1.4,
          contrast: 0.8,
          printAreaX: 0.21,
          printAreaY: 0.27,
          printAreaWidth: 0.56,
          printAreaHeight: 0.38,
        }),
      })
    );
    const savedBody = (await res.json()) as {
      centerX: number;
      brightness: number;
      contrast: number;
    };
    assert.equal(res.status, 200);
    assert.equal(savedBody.centerX, 0.47);
    assert.equal(savedBody.brightness, 1.4);
    assert.equal(savedBody.contrast, 0.8);

    const after = await GET(
      new Request(`http://localhost/api/composition-settings?${getParams}`)
    );
    const afterBody = (await after.json()) as {
      exists: boolean;
      centerX: number;
      brightness: number;
      contrast: number;
    };
    assert.equal(after.status, 200);
    assert.equal(afterBody.exists, true);
    assert.equal(afterBody.centerX, 0.47);
    assert.equal(afterBody.brightness, 1.4);
    assert.equal(afterBody.contrast, 0.8);
  } finally {
    await prisma.compositionSetting.deleteMany({
      where: {
        modelId: model.id,
        shirtId: shirt.id,
        poseId: pose.id,
      },
    });
    await prisma.pose.delete({ where: { id: pose.id } });
    await prisma.shirt.delete({ where: { id: shirt.id } });
    await prisma.model.delete({ where: { id: model.id } });
  }
});

test("rejects invalid numeric composition payload", async () => {
  const idSuffix = crypto.randomUUID();

  const model = await prisma.model.create({
    data: {
      name: `Bad Model ${idSuffix}`,
      description: "composition model invalid payload",
      basePrompt: "base invalid prompt",
    },
  });

  const shirt = await prisma.shirt.create({
    data: {
      name: `Bad Shirt ${idSuffix}`,
      color: "white",
    },
  });

  const pose = await prisma.pose.create({
    data: {
      name: `Bad Pose ${idSuffix}`,
      description: "bad pose",
      aspectHint: "portrait",
      promptFragment: "hands down",
    },
  });

  try {
    const body = new FormData();
    body.set("modelId", model.id);
    body.set("shirtId", shirt.id);
    body.set("poseId", pose.id);
    body.set("centerX", "not-a-number");

    const res = await POST(new Request("http://localhost/api/composition-settings", {
      method: "POST",
      body,
    }));
    const payload = (await res.json()) as { error?: string };

    assert.equal(res.status, 400);
    assert.equal(
      payload.error,
      "compositionSettings.centerX must be a finite number"
    );
  } finally {
    await prisma.pose.delete({ where: { id: pose.id } });
    await prisma.shirt.delete({ where: { id: shirt.id } });
    await prisma.model.delete({ where: { id: model.id } });
  }
});

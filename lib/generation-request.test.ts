import assert from "node:assert/strict";
import test from "node:test";
import { parseGenerateRequestBody } from "./generation-request";

test("parses a model-photo request with string ids", () => {
  assert.deepEqual(
    parseGenerateRequestBody({
      type: "model-photo",
      designId: "design-1",
      shirtId: "shirt-1",
      modelId: "model-1",
      poseId: "pose-1",
      compositionSettings: {
        centerX: 0.51,
        centerY: 0.58,
        scale: 0.31,
        rotation: 3,
        foldIntensity: 1.1,
        brightness: 1.3,
        contrast: 0.9,
      },
    }),
    {
      ok: true,
      value: {
        type: "model-photo",
        designId: "design-1",
        shirtId: "shirt-1",
        modelId: "model-1",
        poseId: "pose-1",
        compositionSettings: {
          centerX: 0.51,
          centerY: 0.58,
          scale: 0.31,
          rotation: 3,
          foldIntensity: 1.1,
          brightness: 1.3,
          contrast: 0.9,
        },
      },
    }
  );
});

test("rejects invalid composition settings payload", () => {
  assert.deepEqual(
    parseGenerateRequestBody({
      type: "model-photo",
      designId: "design-1",
      shirtId: "shirt-1",
      modelId: "model-1",
      poseId: "pose-1",
      compositionSettings: { centerX: "not-a-number" },
    }),
    {
      ok: false,
      error: "compositionSettings.centerX must be a finite number",
    }
  );
});

test("parses a video request with source generation id", () => {
  assert.deepEqual(
    parseGenerateRequestBody({
      type: "video",
      sourceGenerationId: "generation-1",
      designId: "design-1",
    }),
    {
      ok: true,
      value: {
        type: "video",
        sourceGenerationId: "generation-1",
        designId: "design-1",
      },
    }
  );
});

test("rejects non-object request bodies", () => {
  assert.deepEqual(parseGenerateRequestBody(null), {
    ok: false,
    error: "Request body must be a JSON object",
  });
});

test("rejects invalid generation type", () => {
  assert.deepEqual(parseGenerateRequestBody({ type: "image" }), {
    ok: false,
    error: "type must be model-photo or video",
  });
});

test("rejects missing model-photo ids", () => {
  assert.deepEqual(parseGenerateRequestBody({ type: "model-photo" }), {
    ok: false,
    error: "designId, shirtId, modelId, and poseId are required",
  });
});

test("rejects non-string ids before they reach Prisma", () => {
  assert.deepEqual(
    parseGenerateRequestBody({
      type: "model-photo",
      designId: 123,
      shirtId: "shirt-1",
      modelId: "model-1",
      poseId: "pose-1",
    }),
    {
      ok: false,
      error: "designId, shirtId, modelId, and poseId must be strings",
    }
  );
});

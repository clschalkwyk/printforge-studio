import assert from "node:assert/strict";
import test from "node:test";
import { buildGenerationRetryInput, isStaleRunningGeneration } from "./generation-retry";

test("detects stale running generations by updated time", () => {
  assert.equal(
    isStaleRunningGeneration(
      { status: "running", updatedAt: new Date("2026-07-02T09:00:00Z") },
      new Date("2026-07-02T09:30:00Z")
    ),
    true
  );
  assert.equal(
    isStaleRunningGeneration(
      { status: "done", updatedAt: new Date("2026-07-02T09:00:00Z") },
      new Date("2026-07-02T09:30:00Z")
    ),
    false
  );
});

test("rebuilds model-photo retry input from persisted generation data", () => {
  assert.deepEqual(
    buildGenerationRetryInput({
      id: "generation-1",
      type: "model-photo",
      parameterSnapshot: JSON.stringify({
        type: "model-photo",
        prompt: "prompt",
        designName: "Skull Queen",
        modelName: "Ghost",
        poseName: "Hands",
        referenceSource: "model-reference-with-design-overlay",
        referenceImagePath: "/uploads/references/ghost.png",
        compositionSettings: {
          centerX: 0.5,
          centerY: 0.58,
          scale: 0.3,
          rotation: 0,
          foldIntensity: 1.2,
          printAreaX: 0.31,
          printAreaY: 0.41,
          printAreaWidth: 0.38,
          printAreaHeight: 0.42,
        },
      }),
      design: { artworkPath: "/uploads/skull.png" },
      model: { referenceImagePath: "/uploads/references/current.png" },
    }),
    {
      generationId: "generation-1",
      type: "model-photo",
      prompt: "prompt",
      artworkPath: "/uploads/skull.png",
      referenceImagePath: "/uploads/references/ghost.png",
      compositionSettings: {
        centerX: 0.5,
        centerY: 0.58,
        scale: 0.3,
        rotation: 0,
        foldIntensity: 1.2,
        printAreaX: 0.31,
        printAreaY: 0.41,
        printAreaWidth: 0.38,
        printAreaHeight: 0.42,
      },
    }
  );
});

test("rebuilds video retry input from the source generation snapshot", () => {
  assert.deepEqual(
    buildGenerationRetryInput({
      id: "generation-2",
      type: "video",
      parameterSnapshot: JSON.stringify({
        type: "video",
        prompt: "motion",
        designName: "Skull Queen",
        modelName: "Ghost",
        poseName: "Hands",
        referenceSource: "source-generation",
        referenceImagePath: null,
        sourceGenerationId: "source-1",
        seed: 999,
      }),
      design: { artworkPath: "/uploads/skull.png" },
      model: { referenceImagePath: null },
    }),
    {
      generationId: "generation-2",
      type: "video",
      prompt: "motion",
      sourceGenerationId: "source-1",
      seed: 999,
    }
  );
});

test("rejects retry when the generation snapshot is missing", () => {
  assert.throws(
    () =>
      buildGenerationRetryInput({
        id: "generation-3",
        type: "model-photo",
        parameterSnapshot: null,
        design: { artworkPath: "/uploads/skull.png" },
        model: { referenceImagePath: null },
      }),
    /valid parameter snapshot/
  );
});

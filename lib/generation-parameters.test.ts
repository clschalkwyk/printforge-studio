import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGenerationParameterSnapshot,
  formatGenerationReference,
  parseGenerationOutputPaths,
  parseGenerationParameterSnapshot,
} from "./generation-parameters";

test("builds and parses the exact submitted generation parameters", () => {
  const snapshot = buildGenerationParameterSnapshot({
    type: "model-photo",
    prompt: "portrait prompt",
    design: { id: "design-1", name: "Skull Queen" },
    model: { id: "model-1", name: "Ghost" },
    pose: { id: "pose-1", name: "Walking Toward Camera" },
    mockup: {
      id: "mockup-1",
      variant: "front-black",
      outputPath: "/uploads/mockups/front-black.png",
    },
    shirt: { id: "shirt-1", name: "Black heavyweight tee" },
    modelReferenceImagePath: "/uploads/models/ghost.png",
  });

  assert.deepEqual(parseGenerationParameterSnapshot(JSON.stringify(snapshot)), {
    type: "model-photo",
    prompt: "portrait prompt",
    designId: "design-1",
    designName: "Skull Queen",
    modelId: "model-1",
    modelName: "Ghost",
    poseId: "pose-1",
    poseName: "Walking Toward Camera",
    mockupId: "mockup-1",
    mockupVariant: "front-black",
    shirtId: "shirt-1",
    shirtName: "Black heavyweight tee",
    referenceSource: "model-reference",
    referenceImagePath: "/uploads/models/ghost.png",
  });
});

test("falls back to the mockup when a model has no reference body image", () => {
  const snapshot = buildGenerationParameterSnapshot({
    type: "model-photo",
    prompt: "portrait prompt",
    design: { id: "design-1", name: "Skull Queen" },
    model: { id: "model-1", name: "Ghost" },
    pose: { id: "pose-1", name: "Walking Toward Camera" },
    mockup: {
      id: "mockup-1",
      variant: "front-black",
      outputPath: "/uploads/mockups/front-black.png",
    },
    modelReferenceImagePath: null,
  });

  assert.equal(snapshot.referenceSource, "design-mockup");
  assert.equal(snapshot.referenceImagePath, "/uploads/mockups/front-black.png");
  assert.equal(formatGenerationReference(snapshot), "Design mockup: front-black");
});

test("can explicitly use the design mockup even when the model has a reference body", () => {
  const snapshot = buildGenerationParameterSnapshot({
    type: "model-photo",
    prompt: "portrait prompt",
    design: { id: "design-1", name: "Skull Queen" },
    model: { id: "model-1", name: "Ghost" },
    pose: { id: "pose-1", name: "Hands in Pockets" },
    mockup: {
      id: "mockup-1",
      variant: "shirt-default-black-shirt",
      outputPath: "/uploads/mockups/skull-queen-shirt.png",
    },
    shirt: { id: "shirt-1", name: "Black heavyweight tee" },
    referenceSource: "design-mockup",
    referenceImagePath: "/uploads/mockups/skull-queen-shirt.png",
    modelReferenceImagePath: "/uploads/references/ghost.png",
  });

  assert.equal(snapshot.referenceSource, "design-mockup");
  assert.equal(
    snapshot.referenceImagePath,
    "/uploads/mockups/skull-queen-shirt.png"
  );
  assert.equal(
    formatGenerationReference(snapshot),
    "Design mockup: shirt-default-black-shirt"
  );
});

test("records model photos with a deterministic design overlay", () => {
  const snapshot = buildGenerationParameterSnapshot({
    type: "model-photo",
    prompt: "portrait prompt",
    design: { id: "design-1", name: "Skull Queen" },
    model: { id: "model-1", name: "Ghost" },
    pose: { id: "pose-1", name: "Hands in Pockets" },
    mockup: {
      id: "mockup-1",
      variant: "shirt-default-black-shirt",
      outputPath: "/uploads/mockups/skull-queen-shirt.png",
    },
    referenceSource: "model-reference-with-design-overlay",
    referenceImagePath: "/uploads/references/ghost.png",
    modelReferenceImagePath: "/uploads/references/ghost.png",
    compositionSettings: {
      centerX: 0.5,
      centerY: 0.54,
      scale: 0.24,
      rotation: -2,
      foldIntensity: 1.2,
      printAreaX: 0.31,
      printAreaY: 0.41,
      printAreaWidth: 0.38,
      printAreaHeight: 0.42,
      maskPath: "/uploads/composition-masks/ghost-mask.png",
      brightness: 1,
      contrast: 1,
    },
  });

  assert.equal(
    formatGenerationReference(snapshot),
    "Model reference + design overlay"
  );
  assert.equal(snapshot.referenceImagePath, "/uploads/references/ghost.png");
  assert.deepEqual(snapshot.compositionSettings, {
    centerX: 0.5,
    centerY: 0.54,
    scale: 0.24,
    rotation: -2,
    foldIntensity: 1.2,
    printAreaX: 0.31,
    printAreaY: 0.41,
    printAreaWidth: 0.38,
    printAreaHeight: 0.42,
    maskPath: "/uploads/composition-masks/ghost-mask.png",
    brightness: 1,
    contrast: 1,
  });
});

test("preserves composition brightness and contrast in snapshot", () => {
  const snapshot = buildGenerationParameterSnapshot({
    type: "model-photo",
    prompt: "contrast test",
    design: { id: "design-1", name: "Skull Queen" },
    model: { id: "model-1", name: "Ghost" },
    pose: { id: "pose-1", name: "Tighten Grip" },
    mockup: {
      id: "mockup-1",
      variant: "front-black",
      outputPath: "/uploads/mockups/front-black.png",
    },
    modelReferenceImagePath: "/uploads/references/ghost.png",
    referenceSource: "model-reference",
    compositionSettings: {
      centerX: 0.5,
      centerY: 0.5,
      scale: 0.3,
      rotation: 0,
      foldIntensity: 1,
      printAreaX: 0.31,
      printAreaY: 0.41,
      printAreaWidth: 0.38,
      printAreaHeight: 0.42,
      maskPath: null,
      brightness: 1.25,
      contrast: 0.8,
    },
  });

  assert.equal(snapshot.compositionSettings?.brightness, 1.25);
  assert.equal(snapshot.compositionSettings?.contrast, 0.8);
});

test("records video parameters as coming from the source generation", () => {
  const snapshot = buildGenerationParameterSnapshot({
    type: "video",
    prompt: "motion prompt",
    design: { id: "design-1", name: "Skull Queen" },
    model: { id: "model-1", name: "Ghost" },
    pose: { id: "pose-1", name: "Walking Toward Camera" },
    mockup: null,
    modelReferenceImagePath: null,
    sourceGenerationId: "source-generation-1234",
    seed: 12345,
  });

  assert.equal(snapshot.referenceSource, "source-generation");
  assert.equal(snapshot.referenceImagePath, null);
  assert.equal(snapshot.modelName, "Ghost");
  assert.equal(snapshot.poseName, "Walking Toward Camera");
  assert.equal(snapshot.seed, 12345);
  assert.equal(
    formatGenerationReference(snapshot),
    "Source generation: source-g"
  );
});

test("parses old or invalid rows as null", () => {
  assert.equal(parseGenerationParameterSnapshot(null), null);
  assert.equal(parseGenerationParameterSnapshot(""), null);
  assert.equal(parseGenerationParameterSnapshot("{bad json"), null);
});

test("parses generation output paths defensively", () => {
  assert.deepEqual(
    parseGenerationOutputPaths(
      JSON.stringify([
        { variant: "original", path: "/uploads/models/gen.png" },
        { variant: "bad-type", path: 123 },
        { variant: "escape", path: "/uploads/../favicon.ico" },
      ])
    ),
    [{ variant: "original", path: "/uploads/models/gen.png" }]
  );
  assert.deepEqual(parseGenerationOutputPaths("{bad json"), []);
  assert.deepEqual(parseGenerationOutputPaths(null), []);
});

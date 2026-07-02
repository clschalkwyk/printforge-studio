import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_COMPOSITION_SETTINGS,
  GARMENT_PLACEMENT_PRESETS,
  GARMENT_PLACEMENT_DEFINITIONS,
  ADULT_CREW_NECK_PLACEMENT_RULES,
  ADULT_CREW_NECK_PLACEMENT_SPEC,
  applyAdultCrewNeckPlacementPreset,
  applyGarmentPlacementPreset,
  sanitizeCompositionSettings,
} from "./composition-settings";

const EPSILON = 0.001;

test("sanitizes composition settings into safe normalized values", () => {
    assert.deepEqual(
      sanitizeCompositionSettings({
      centerX: 1.5,
      centerY: -1,
      scale: 2,
      rotation: 725,
      foldIntensity: -3,
      brightness: 3,
      contrast: 0,
      printAreaX: 0.9,
      printAreaY: -1,
      printAreaWidth: 2,
      printAreaHeight: 0.01,
    }),
    {
      centerX: 1,
      centerY: 0,
      scale: 0.8,
      rotation: 5,
      foldIntensity: 0,
      brightness: 2,
      contrast: 0,
      printAreaX: 0,
      printAreaY: 0,
      printAreaWidth: 1,
      printAreaHeight: 0.05,
    }
  );
});

test("fills missing composition settings with defaults", () => {
  assert.deepEqual(sanitizeCompositionSettings({}), DEFAULT_COMPOSITION_SETTINGS);
});

test("falls back to defaults for non-finite numbers", () => {
  assert.deepEqual(
    sanitizeCompositionSettings({
      centerX: Number.NaN,
      centerY: Number.POSITIVE_INFINITY,
      scale: Number.NEGATIVE_INFINITY,
      rotation: Number.NaN,
      foldIntensity: Number.NaN,
      brightness: Number.NEGATIVE_INFINITY,
      contrast: Number.POSITIVE_INFINITY,
    }),
    DEFAULT_COMPOSITION_SETTINGS
  );
});

test("preserves explicit null mask path for clearing saved masks", () => {
  assert.equal(
    sanitizeCompositionSettings({ maskPath: null }).maskPath,
    null
  );
});

test("keeps researched garment placement presets in the safe settings range", () => {
  assert.equal(GARMENT_PLACEMENT_PRESETS[0].id, "full-front");
  assert.deepEqual(
    DEFAULT_COMPOSITION_SETTINGS,
    GARMENT_PLACEMENT_PRESETS[0].settings
  );

  for (const preset of GARMENT_PLACEMENT_PRESETS) {
    assert.deepEqual(
      sanitizeCompositionSettings(preset.settings),
      preset.settings,
      preset.id
    );
  }
});

test("derives garment placement presets from the calibrated print area", () => {
  const calibrated = sanitizeCompositionSettings({
    printAreaX: 0.2,
    printAreaY: 0.3,
    printAreaWidth: 0.5,
    printAreaHeight: 0.4,
  });

  assert.deepEqual(applyGarmentPlacementPreset("full-front", calibrated), {
    ...calibrated,
    centerX: 0.45,
    centerY: 0.491,
    scale: 0.356,
    rotation: 0,
    foldIntensity: 1.2,
  });

  assert.deepEqual(applyGarmentPlacementPreset("center-chest", calibrated), {
    ...calibrated,
    centerX: 0.45,
    centerY: 0.461,
    scale: 0.286,
    rotation: 0,
    foldIntensity: 1.1,
  });

  assert.deepEqual(applyGarmentPlacementPreset("left-chest", calibrated), {
    ...calibrated,
    centerX: 0.549,
    centerY: 0.375,
    scale: 0.125,
    rotation: 0,
    foldIntensity: 0.95,
  });
});

test("uses adult print-placement measurements anchored from the collar", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.25,
    printAreaY: 0.25,
    printAreaWidth: 0.5,
    printAreaHeight: 0.6,
  });

  assert.deepEqual(applyGarmentPlacementPreset("full-front", printArea), {
    ...printArea,
    centerX: 0.5,
    centerY: 0.465,
    scale: 0.393,
    rotation: 0,
    foldIntensity: 1.2,
  });

  assert.deepEqual(applyGarmentPlacementPreset("oversized-front", printArea), {
    ...printArea,
    centerX: 0.5,
    centerY: 0.501,
    scale: 0.464,
    rotation: 0,
    foldIntensity: 1.25,
  });

  assert.deepEqual(applyGarmentPlacementPreset("center-chest", printArea), {
    ...printArea,
    centerX: 0.5,
    centerY: 0.42,
    scale: 0.286,
    rotation: 0,
    foldIntensity: 1.1,
  });
});

test("clamps top offset overrides to placement-specific ranges", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.25,
    printAreaY: 0.25,
    printAreaWidth: 0.5,
    printAreaHeight: 0.6,
  });

  const centerBoundedAbove = applyGarmentPlacementPreset("center-chest", printArea, "L", {
    topOffsetInches: 10,
  });
  const centerMaxOffset = applyGarmentPlacementPreset("center-chest", printArea, "L", {
    topOffsetInches: 3.5,
  });
  assert.deepEqual(centerBoundedAbove, centerMaxOffset);

  const fullBoundedBelow = applyGarmentPlacementPreset("full-front", printArea, "L", {
    topOffsetInches: 1,
  });
  const fullMinOffset = applyGarmentPlacementPreset("full-front", printArea, "L", {
    topOffsetInches: 3,
  });
  assert.deepEqual(fullBoundedBelow, fullMinOffset);
});

test("scales standard full-front placement by shirt size", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.25,
    printAreaY: 0.25,
    printAreaWidth: 0.5,
    printAreaHeight: 0.6,
  });

  assert.equal(applyGarmentPlacementPreset("full-front", printArea, "XS").scale, 0.339);
  assert.equal(applyGarmentPlacementPreset("full-front", printArea, "M").scale, 0.375);
  assert.equal(applyGarmentPlacementPreset("full-front", printArea, "3XL").scale, 0.446);
});

test("scales back-oriented placement by back size chart", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.25,
    printAreaY: 0.25,
    printAreaWidth: 0.5,
    printAreaHeight: 0.6,
  });

  assert.equal(applyGarmentPlacementPreset("full-back", printArea, "XS").scale, 0.357);
  assert.equal(applyGarmentPlacementPreset("full-back", printArea, "M").scale, 0.393);
  assert.equal(applyGarmentPlacementPreset("full-back", printArea, "3XL").scale, 0.464);
});

test("scales all back placements by back-size guidance", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.25,
    printAreaY: 0.25,
    printAreaWidth: 0.5,
    printAreaHeight: 0.6,
  });

  const upperBack = applyGarmentPlacementPreset("upper-back", printArea);
  const oversizedBack = applyGarmentPlacementPreset("oversized-back", printArea);
  const upperBackSmall = applyGarmentPlacementPreset(
    "upper-back",
    printArea,
    "XS"
  );
  const upperBackLarge = applyGarmentPlacementPreset(
    "upper-back",
    printArea,
    "3XL"
  );
  const oversizedBackSmall = applyGarmentPlacementPreset(
    "oversized-back",
    printArea,
    "XS"
  );
  const oversizedBackLarge = applyGarmentPlacementPreset(
    "oversized-back",
    printArea,
    "3XL"
  );

  assert.equal(upperBackSmall.scale < upperBack.scale, true);
  assert.equal(upperBack.scale < upperBackLarge.scale, true);
  assert.equal(oversizedBackSmall.scale < oversizedBack.scale, true);
  assert.equal(oversizedBack.scale < oversizedBackLarge.scale, true);
});

test("places right chest art opposite wearer-left chest art", () => {
  const printArea = {
    printAreaX: 0.2,
    printAreaY: 0.3,
    printAreaWidth: 0.5,
    printAreaHeight: 0.4,
  };

  const leftChest = applyGarmentPlacementPreset("left-chest", printArea);
  const rightChest = applyGarmentPlacementPreset("right-chest", printArea);

  assert.equal(leftChest.centerX > 0.5, true);
  assert.equal(rightChest.centerX < 0.5, true);
  assert.equal(leftChest.scale, rightChest.scale);
  assert.equal(leftChest.centerY, rightChest.centerY);
});

test("keeps chest-side placements near a 2-inch armhole offset", () => {
  const printArea = {
    printAreaX: 0.2,
    printAreaY: 0.3,
    printAreaWidth: 0.5,
    printAreaHeight: 0.4,
  };
  const physicalPrintWidthInches = 14;

  const leftChest = applyGarmentPlacementPreset("left-chest", printArea);
  const rightChest = applyGarmentPlacementPreset("right-chest", printArea);

  const leftInsetInches =
    (printArea.printAreaX + printArea.printAreaWidth - leftChest.centerX) *
    physicalPrintWidthInches;
  const rightInsetInches =
    (rightChest.centerX - printArea.printAreaX) * physicalPrintWidthInches;

  assert.equal(leftInsetInches > 1.5 && leftInsetInches < 2.5, true);
  assert.equal(rightInsetInches > 1.5 && rightInsetInches < 2.5, true);
});

test("keeps professional placement presets inside the printable shirt box", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.31,
    printAreaY: 0.41,
    printAreaWidth: 0.38,
    printAreaHeight: 0.42,
  });

  for (const preset of GARMENT_PLACEMENT_PRESETS) {
    const placement = applyGarmentPlacementPreset(preset.id, printArea);
    const halfSize = placement.scale / 2;

    assert.equal(
      placement.centerX - halfSize >= placement.printAreaX - EPSILON,
      true,
      `${preset.id} left edge should stay inside the print box`
    );
    assert.equal(
      placement.centerX + halfSize <=
        placement.printAreaX + placement.printAreaWidth + EPSILON,
      true,
      `${preset.id} right edge should stay inside the print box`
    );
    assert.equal(
      placement.centerY - halfSize >= placement.printAreaY - EPSILON,
      true,
      `${preset.id} top edge should stay below the collar-safe print box`
    );
    assert.equal(
      placement.centerY + halfSize <=
        placement.printAreaY + placement.printAreaHeight + EPSILON,
      true,
      `${preset.id} bottom edge should avoid belly placement`
    );
  }
});

test("keeps presets clear of printable-edge margin", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.31,
    printAreaY: 0.41,
    printAreaWidth: 0.38,
    printAreaHeight: 0.42,
  });

  for (const preset of GARMENT_PLACEMENT_PRESETS) {
    const placement = applyGarmentPlacementPreset(preset.id, printArea);
    const clearanceX = 0.5 / 14;
    const clearanceY = 0.5 / 16;
    const printAreaEdgeX = printArea.printAreaX + printArea.printAreaWidth;
    const printAreaEdgeY = printArea.printAreaY + printArea.printAreaHeight;
    const halfSize = placement.scale / 2;

    assert.equal(
      placement.centerX - halfSize >=
        printArea.printAreaX + printArea.printAreaWidth * clearanceX - EPSILON,
      true,
      `${preset.id} should keep 0.5 in margin on the left`
    );
    assert.equal(
      placement.centerX + halfSize <=
        printAreaEdgeX - printArea.printAreaWidth * clearanceX + EPSILON,
      true,
      `${preset.id} should keep 0.5 in margin on the right`
    );
    assert.equal(
      placement.centerY - halfSize >=
        printArea.printAreaY + printArea.printAreaHeight * clearanceY - EPSILON,
      true,
      `${preset.id} should keep 0.5 in margin on the top`
    );
    assert.equal(
      placement.centerY + halfSize <=
        printAreaEdgeY - printArea.printAreaHeight * clearanceY + EPSILON,
      true,
      `${preset.id} should keep 0.5 in margin on the bottom`
    );
  }
});

test("applies adult crew-neck profile overrides (size and collar offset)", () => {
  const printArea = sanitizeCompositionSettings({
    printAreaX: 0.25,
    printAreaY: 0.25,
    printAreaWidth: 0.5,
    printAreaHeight: 0.6,
  });

  const premium = applyAdultCrewNeckPlacementPreset(
    "premium-graphic-tee",
    printArea,
    "L"
  );
  assert.equal(premium.scale, applyGarmentPlacementPreset("full-front", printArea).scale);

  const streetwear = applyAdultCrewNeckPlacementPreset(
    "streetwear",
    printArea,
    "L"
  );
  assert.equal(streetwear.scale > premium.scale, true);
  assert.equal(streetwear.centerY > premium.centerY, true);

  const minimal = applyAdultCrewNeckPlacementPreset(
    "minimal-brand-tee",
    printArea,
    "L"
  );
  const minimalExpected = applyGarmentPlacementPreset(
    "left-chest",
    printArea,
    "L"
  );
  assert.deepEqual(minimal, minimalExpected);

  const minimalBack = applyAdultCrewNeckPlacementPreset(
    "minimal-brand-tee",
    printArea,
    "L",
    "back"
  );
  const minimalBackExpected = applyGarmentPlacementPreset(
    "back-collar",
    printArea,
    "L"
  );
  assert.deepEqual(minimalBack, minimalBackExpected);
});

test("keeps the research placement rules explicit", () => {
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_SPEC.generalRules.includes(
      "Never vertically center artwork on the entire garment."
    ),
    true
  );
  const fullFront = ADULT_CREW_NECK_PLACEMENT_SPEC.placement["full-front"];
  const oversizedFront =
    ADULT_CREW_NECK_PLACEMENT_SPEC.placement["oversized-front"];
  assert.equal(fullFront.recommendedWidthInches.min, 10);
  assert.equal(fullFront.recommendedWidthInches.max, 12);
  assert.equal(fullFront.recommendedHeightInches.min, 10);
  assert.equal(fullFront.recommendedHeightInches.max, 14);
  assert.equal(
    fullFront.topOffsetInches >= fullFront.topOffsetInchesRange.min &&
      fullFront.topOffsetInches <= fullFront.topOffsetInchesRange.max,
    true
  );
  assert.equal(
    oversizedFront.topOffsetInchesRange.min === 2 &&
      oversizedFront.topOffsetInchesRange.max === 3,
    true
  );
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_RULES.find(
      (rule) => rule.id === "concert-gothic-tattoo"
    )?.frontWidthInches,
    11
  );
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_SPEC.presetDefaults["concert-gothic-tattoo"]
      .width,
    "11 in"
  );
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_SPEC.placement["full-front"]
      .recommendedWidthInches.max,
    12
  );
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_SPEC.placement["full-front"].topOffsetInches,
    3
  );
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_SPEC.placement["full-front"]
      .topOffsetInchesRange.max,
    4
  );
  assert.deepEqual(
    ADULT_CREW_NECK_PLACEMENT_SPEC.sizeScaleRecommendationInches,
    {
      front: {
        XS: 9.5,
        S: 10,
        M: 10.5,
        L: 11,
        XL: 11.5,
        "2XL": 12,
        "3XL": 12.5,
      },
      back: {
        XS: 10,
        S: 10.5,
        M: 11,
        L: 11.5,
        XL: 12,
        "2XL": 12.5,
        "3XL": 13,
      },
    }
  );
  assert.deepEqual(
    ADULT_CREW_NECK_PLACEMENT_SPEC.presetDefaults,
    {
      "premium-graphic-tee": {
        preset: "full-front",
        width: "11 in",
        topOffsetInches: 3,
      },
      streetwear: {
        preset: "oversized-front",
        width: "13 in",
        topOffsetInches: 2.5,
      },
      "minimal-brand-tee": {
        front: { preset: "left-chest", width: "3.5 in" },
        back: { preset: "back-collar", width: "2 in" },
      },
      "concert-gothic-tattoo": {
        preset: "full-front",
        width: "11 in",
        topOffsetInches: 3,
      },
    }
  );
  assert.equal(
    ADULT_CREW_NECK_PLACEMENT_SPEC.placement["oversized-front"]
      .topOffsetInchesRange.max,
    3
  );
});

test("exposes adult crew-neck preset bundles", () => {
  const ids = ADULT_CREW_NECK_PLACEMENT_RULES.map((rule) => rule.id);
  assert.deepEqual(ids, [
    "premium-graphic-tee",
    "streetwear",
    "minimal-brand-tee",
    "concert-gothic-tattoo",
  ]);
});

test("places wearer-left chest art on the viewer-right side of a front-facing model", () => {
  const placement = applyGarmentPlacementPreset("left-chest", {
    printAreaX: 0.2,
    printAreaY: 0.3,
    printAreaWidth: 0.5,
    printAreaHeight: 0.4,
  });

  assert.equal(placement.centerX > 0.5, true);
});

test("definition entries remain aligned with the adult crew-neck placement spec", () => {
  for (const definition of GARMENT_PLACEMENT_DEFINITIONS) {
    const spec = ADULT_CREW_NECK_PLACEMENT_SPEC.placement[definition.id];

    assert.equal(definition.recommendedSize.includes("W x"), true);

    assert.equal(
      definition.minWidthInches >= spec.recommendedWidthInches.min,
      true,
      `${definition.id} min width should respect spec minimum`
    );
    assert.equal(
      definition.maxWidthInches <= spec.recommendedWidthInches.max,
      true,
      `${definition.id} max width should respect spec maximum`
    );
    assert.equal(
      definition.minRecommendedHeightInches >= spec.recommendedHeightInches.min,
      true,
      `${definition.id} min height should respect spec minimum`
    );
    assert.equal(
      definition.maxRecommendedHeightInches <= spec.recommendedHeightInches.max,
      true,
      `${definition.id} max height should respect spec maximum`
    );
    assert.equal(
      definition.widthInches >= definition.minWidthInches,
      true,
      `${definition.id} width should be within configured range`
    );
    assert.equal(
      definition.widthInches <= definition.maxWidthInches,
      true,
      `${definition.id} width should be within configured range`
    );
    assert.equal(
      definition.recommendedHeightInches >= definition.minRecommendedHeightInches,
      true,
      `${definition.id} height should be within configured range`
    );
    assert.equal(
      definition.recommendedHeightInches <= definition.maxRecommendedHeightInches,
      true,
      `${definition.id} height should be within configured range`
    );
    assert.equal(
      definition.topOffsetInches >= spec.topOffsetInchesRange.min,
      true,
      `${definition.id} top offset should be within spec range`
    );
    assert.equal(
      definition.topOffsetInches <= spec.topOffsetInchesRange.max,
      true,
      `${definition.id} top offset should be within spec range`
    );
    assert.equal(
      definition.topOffsetInchesRange.min >= spec.topOffsetInchesRange.min,
      true,
      `${definition.id} top range min should be at least spec min`
    );
    assert.equal(
      definition.topOffsetInchesRange.max <= spec.topOffsetInchesRange.max,
      true,
      `${definition.id} top range max should be at most spec max`
    );
  }
});

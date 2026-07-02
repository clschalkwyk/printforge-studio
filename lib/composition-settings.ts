export type CompositionSettings = {
  centerX?: number;
  centerY?: number;
  scale?: number;
  rotation?: number;
  foldIntensity?: number;
  brightness?: number;
  contrast?: number;
  printAreaX?: number;
  printAreaY?: number;
  printAreaWidth?: number;
  printAreaHeight?: number;
  maskPath?: string | null;
};

export type SanitizedCompositionSettings = Required<
  Omit<CompositionSettings, "maskPath">
> & {
  maskPath?: string | null;
};

export type AdultCrewNeckPlacementPresetId =
  | "premium-graphic-tee"
  | "streetwear"
  | "minimal-brand-tee"
  | "concert-gothic-tattoo";

export type AdultCrewNeckPlacementProfile = {
  id: AdultCrewNeckPlacementPresetId;
  label: string;
  description: string;
  applyTo: "front" | "back" | "frontAndBack";
  frontPreset?: PlacementPresetId;
  backPreset?: PlacementPresetId;
  frontWidthInches?: number;
  backWidthInches?: number;
  frontTopOffsetInches?: number;
  backTopOffsetInches?: number;
};

export type AdultCrewNeckPlacementSurface = "front" | "back";

type PlacementPreset = {
  id:
    | "left-chest"
    | "right-chest"
    | "center-chest"
    | "full-front"
    | "oversized-front"
    | "collar-medallion"
    | "back-collar"
    | "upper-back"
    | "full-back"
    | "oversized-back";
  label: string;
  recommendedSize: string;
  positioning: string;
  notes: string;
  settings: Required<Omit<CompositionSettings, "maskPath">>;
};

type PlacementRange = {
  min: number;
  max: number;
};

type PlacementSpecRule = {
  use: string;
  recommended: string;
  recommendedWidthInches: PlacementRange;
  recommendedHeightInches: PlacementRange;
  topOffsetInches: number;
  topOffsetInchesRange: PlacementRange;
  anchor: string;
};

type PlacementRuleMap = Record<PlacementPresetId, PlacementSpecRule>;

type PlacementPresetId = PlacementPreset["id"];
export type GarmentSize = "XS" | "S" | "M" | "L" | "XL" | "2XL" | "3XL";
type PrintArea = Pick<
  Required<Omit<CompositionSettings, "maskPath">>,
  "printAreaX" | "printAreaY" | "printAreaWidth" | "printAreaHeight"
>;

type PlacementDefinition = {
  id: PlacementPresetId;
  label: string;
  recommendedSize: string;
  positioning: string;
  notes: string;
  widthInches: number;
  minWidthInches: number;
  maxWidthInches: number;
  recommendedHeightInches: number;
  minRecommendedHeightInches: number;
  maxRecommendedHeightInches: number;
  topOffsetInches: number;
  topOffsetInchesRange: PlacementRange;
  horizontalAnchor: "center" | "wearer-left" | "wearer-right";
  foldIntensity: number;
  sizeSource?: "front" | "back";
};

export type AdultCrewNeckPlacementRule = {
  id: AdultCrewNeckPlacementPresetId;
  label: string;
  description: string;
  applyTo: AdultCrewNeckPlacementProfile["applyTo"];
  frontPreset?: PlacementPresetId;
  backPreset?: PlacementPresetId;
  frontWidthInches?: number;
  backWidthInches?: number;
  frontTopOffsetInches?: number;
  backTopOffsetInches?: number;
};

export const ADULT_CREW_NECK_PLACEMENT_SPEC = {
  generalRules: [
    "All placements are horizontally centered unless otherwise stated.",
    "Measurements are taken from the bottom edge of the collar.",
    "Never vertically center artwork on the entire garment.",
    "Artwork should never extend over seams.",
    "Scale artwork proportionally for XS/S and 2XL+ garments.",
    "Preview every design on a mockup before final rendering.",
    "Use the artwork's visual center (anchor point) rather than image canvas center for asymmetrical artwork.",
    "Maintain consistent visual spacing from the neckline across all sizes.",
    "Do not allow artwork to overlap seams or collars.",
    "Keep at least 0.5 in clearance from printable-area edges.",
    "Asymmetrical artwork should be centered using visual weight.",
    "Large artwork should contain negative space to reduce fabric distortion and keep it readable.",
    "Logo placements should prioritize readability over maximum size.",
  ] as const,
  placement: {
    "left-chest": {
      use: "brand logo / crest / badge",
      recommended: "2.5-5 in W × 2.5-5 in H",
      recommendedWidthInches: {
        min: 2.5,
        max: 5,
      },
      recommendedHeightInches: {
        min: 2.5,
        max: 5,
      },
      topOffsetInches: 3,
      topOffsetInchesRange: {
        min: 3,
        max: 3,
      },
      anchor: "wearer-left chest",
    },
    "right-chest": {
      use: "secondary logo / event badge",
      recommended: "2.5-5 in W × 2.5-5 in H",
      recommendedWidthInches: {
        min: 2.5,
        max: 5,
      },
      recommendedHeightInches: {
        min: 2.5,
        max: 5,
      },
      topOffsetInches: 3,
      topOffsetInchesRange: {
        min: 3,
        max: 3,
      },
      anchor: "wearer-right chest",
    },
    "center-chest": {
      use: "small graphic / typography / emblem",
      recommended: "6-10 in W × 6-8 in H",
      recommendedWidthInches: {
        min: 6,
        max: 10,
      },
      recommendedHeightInches: {
        min: 6,
        max: 8,
      },
      topOffsetInches: 3.25,
      topOffsetInchesRange: {
        min: 3,
        max: 3.5,
      },
      anchor: "chest center",
    },
    "full-front": {
      use: "main illustration",
      recommended: "10-12 in W × 10-14 in H",
      recommendedWidthInches: {
        min: 10,
        max: 12,
      },
      recommendedHeightInches: {
        min: 10,
        max: 14,
      },
      topOffsetInches: 3,
      topOffsetInchesRange: {
        min: 3,
        max: 4,
      },
      anchor: "chest center",
    },
    "oversized-front": {
      use: "fashion / streetwear",
      recommended: "12-15 in W × 14-16 in H",
      recommendedWidthInches: {
        min: 12,
        max: 15,
      },
      recommendedHeightInches: {
        min: 14,
        max: 16,
      },
      topOffsetInches: 2.5,
      topOffsetInchesRange: {
        min: 2,
        max: 3,
      },
      anchor: "chest center",
    },
    "collar-medallion": {
      use: "small front neck logo",
      recommended: "1-3 in W × 1-3 in H",
      recommendedWidthInches: {
        min: 1,
        max: 3,
      },
      recommendedHeightInches: {
        min: 1,
        max: 3,
      },
      topOffsetInches: 1.5,
      topOffsetInchesRange: {
        min: 1,
        max: 2,
      },
      anchor: "chest center",
    },
    "back-collar": {
      use: "small back logo",
      recommended: "1-3 in W × 1-3 in H",
      recommendedWidthInches: {
        min: 1,
        max: 3,
      },
      recommendedHeightInches: {
        min: 1,
        max: 3,
      },
      topOffsetInches: 1.5,
      topOffsetInchesRange: {
        min: 1,
        max: 2,
      },
      anchor: "upper back center",
    },
    "upper-back": {
      use: "team/company text",
      recommended: "10-14 in W × 2-6 in H",
      recommendedWidthInches: {
        min: 10,
        max: 14,
      },
      recommendedHeightInches: {
        min: 2,
        max: 6,
      },
      topOffsetInches: 4,
      topOffsetInchesRange: {
        min: 4,
        max: 4,
      },
      anchor: "upper back center",
    },
    "full-back": {
      use: "large back illustration",
      recommended: "10-14 in W × 13-15 in H",
      recommendedWidthInches: {
        min: 10,
        max: 14,
      },
      recommendedHeightInches: {
        min: 13,
        max: 15,
      },
      topOffsetInches: 3.5,
      topOffsetInchesRange: {
        min: 3,
        max: 4,
      },
      anchor: "upper back center",
    },
    "oversized-back": {
      use: "statement back print",
      recommended: "12-15 in W × 14-16 in H",
      recommendedWidthInches: {
        min: 12,
        max: 15,
      },
      recommendedHeightInches: {
        min: 14,
        max: 16,
      },
      topOffsetInches: 2.5,
      topOffsetInchesRange: {
        min: 2,
        max: 3,
      },
      anchor: "upper back center",
    },
  } as const satisfies PlacementRuleMap,
  presetDefaults: {
    "premium-graphic-tee": {
      preset: "full-front",
      width: "11 in",
      topOffsetInches: 3,
    },
    streetwear: { preset: "oversized-front", width: "13 in", topOffsetInches: 2.5 },
    "minimal-brand-tee": {
      front: { preset: "left-chest", width: "3.5 in" },
      back: { preset: "back-collar", width: "2 in" },
    },
    "concert-gothic-tattoo": {
      preset: "full-front",
      width: "11 in",
      topOffsetInches: 3,
    },
  },
  sizeScaleRecommendationInches: {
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
  } as const,
} as const;

const DEFAULT_PRINT_AREA: PrintArea = {
  printAreaX: 0.31,
  printAreaY: 0.41,
  printAreaWidth: 0.38,
  printAreaHeight: 0.42,
};

const BASE_COMPOSITION_SETTINGS = {
  ...DEFAULT_PRINT_AREA,
  centerX: 0.5,
  centerY: 0.572,
  scale: 0.299,
  rotation: 0,
  foldIntensity: 1.2,
  brightness: 1,
  contrast: 1,
};

export type PlacementPresetOverride = {
  widthInches?: number;
  topOffsetInches?: number;
};

export const GARMENT_SIZE_OPTIONS: GarmentSize[] = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
];

const FRONT_GRAPHIC_WIDTH_BY_SIZE: Record<GarmentSize, number> = {
  ...ADULT_CREW_NECK_PLACEMENT_SPEC.sizeScaleRecommendationInches.front,
};

const BACK_GRAPHIC_WIDTH_BY_SIZE: Record<GarmentSize, number> = {
  ...ADULT_CREW_NECK_PLACEMENT_SPEC.sizeScaleRecommendationInches.back,
};

export const PRINT_AREA_WIDTH_INCHES = 14;
export const PRINT_AREA_HEIGHT_INCHES = 16;
export const BASE_COLLAR_OFFSET_INCHES = 3;
export const PRINT_AREA_EDGE_CLEARANCE_INCHES = 0.5;
const SIDE_ARMHOLE_OFFSET_INCHES = 2;
const SIDE_INSET_RATIO_MIN = 0.08;
const SIDE_INSET_RATIO_MAX = 0.45;

export const GARMENT_PLACEMENT_DEFINITIONS: PlacementDefinition[] = [
  {
    id: "full-front",
    label: "Full front",
    recommendedSize: "10-12 in W x 10-14 in H",
    positioning: "Top 3-4 in below collar",
    notes: "Default main illustration placement for graphic tees.",
    widthInches: 11,
    minWidthInches: 10,
    maxWidthInches: 12,
    recommendedHeightInches: 12,
    minRecommendedHeightInches: 10,
    maxRecommendedHeightInches: 14,
    topOffsetInches: 3,
    topOffsetInchesRange: {
      min: 3,
      max: 4,
    },
    horizontalAnchor: "center",
    foldIntensity: 1.2,
    sizeSource: "front",
  },
  {
    id: "center-chest",
    label: "Center chest",
    recommendedSize: "6-10 in W x 6-8 in H",
    positioning: "Top 3-3.5 in below collar",
    notes: "Use for smaller graphics, emblems, and readable typography.",
    widthInches: 8,
    minWidthInches: 6,
    maxWidthInches: 10,
    recommendedHeightInches: 7,
    minRecommendedHeightInches: 6,
    maxRecommendedHeightInches: 8,
    topOffsetInches: 3.25,
    topOffsetInchesRange: {
      min: 3,
      max: 3.5,
    },
    horizontalAnchor: "center",
    foldIntensity: 1.1,
  },
  {
    id: "left-chest",
    label: "Left chest",
    recommendedSize: "2.5-5 in W x 2.5-5 in H",
    positioning: "Top about 3 in below collar",
    notes: "Best for logos and badges; avoid detailed artwork.",
    widthInches: 3.5,
    minWidthInches: 2.5,
    maxWidthInches: 5,
    recommendedHeightInches: 3.5,
    minRecommendedHeightInches: 2.5,
    maxRecommendedHeightInches: 5,
    topOffsetInches: 3,
    topOffsetInchesRange: {
      min: 3,
      max: 3,
    },
    horizontalAnchor: "wearer-left",
    foldIntensity: 0.95,
  },
  {
    id: "right-chest",
    label: "Right chest",
    recommendedSize: "2.5-5 in W x 2.5-5 in H",
    positioning: "Mirror left chest placement",
    notes: "Use sparingly for secondary logos or event badges.",
    widthInches: 3.5,
    minWidthInches: 2.5,
    maxWidthInches: 5,
    recommendedHeightInches: 3.5,
    minRecommendedHeightInches: 2.5,
    maxRecommendedHeightInches: 5,
    topOffsetInches: 3,
    topOffsetInchesRange: {
      min: 3,
      max: 3,
    },
    horizontalAnchor: "wearer-right",
    foldIntensity: 0.95,
  },
  {
    id: "oversized-front",
    label: "Oversized front",
    recommendedSize: "12-15 in W x 14-16 in H",
    positioning: "Top 2-3 in below collar",
    notes: "Streetwear placement; verify seams and printable area.",
    widthInches: 13,
    minWidthInches: 12,
    maxWidthInches: 15,
    recommendedHeightInches: 15,
    minRecommendedHeightInches: 14,
    maxRecommendedHeightInches: 16,
    topOffsetInches: 2.5,
    topOffsetInchesRange: {
      min: 2,
      max: 3,
    },
    horizontalAnchor: "center",
    foldIntensity: 1.25,
  },
  {
    id: "collar-medallion",
    label: "Collar medallion",
    recommendedSize: "1-3 in W x 1-3 in H",
    positioning: "Centered 1-2 in below front collar",
    notes: "Small secondary branding near the neckline.",
    widthInches: 2,
    minWidthInches: 1,
    maxWidthInches: 3,
    recommendedHeightInches: 2,
    minRecommendedHeightInches: 1,
    maxRecommendedHeightInches: 3,
    topOffsetInches: 1.5,
    topOffsetInchesRange: {
      min: 1,
      max: 2,
    },
    horizontalAnchor: "center",
    foldIntensity: 0.85,
  },
  {
    id: "back-collar",
    label: "Back collar",
    recommendedSize: "1-3 in W x 1-3 in H",
    positioning: "Centered 1-2 in below rear collar",
    notes: "Secondary branding for back-view base images.",
    widthInches: 2,
    minWidthInches: 1,
    maxWidthInches: 3,
    recommendedHeightInches: 2,
    minRecommendedHeightInches: 1,
    maxRecommendedHeightInches: 3,
    topOffsetInches: 1.5,
    topOffsetInchesRange: {
      min: 1,
      max: 2,
    },
    horizontalAnchor: "center",
    foldIntensity: 0.85,
    sizeSource: "back",
  },
  {
    id: "upper-back",
    label: "Upper back",
    recommendedSize: "10-14 in W x 2-6 in H",
    positioning: "Top about 4 in below collar",
    notes: "Good for team names, company text, and horizontal graphics.",
    widthInches: 12,
    minWidthInches: 10,
    maxWidthInches: 14,
    recommendedHeightInches: 4,
    minRecommendedHeightInches: 2,
    maxRecommendedHeightInches: 6,
    topOffsetInches: 4,
    topOffsetInchesRange: {
      min: 4,
      max: 4,
    },
    horizontalAnchor: "center",
    foldIntensity: 1.1,
    sizeSource: "back",
  },
  {
    id: "full-back",
    label: "Full back",
    recommendedSize: "10-14 in W x 13-15 in H",
    positioning: "Top 3-4 in below collar",
    notes: "Standard large back print placement.",
    widthInches: 11.5,
    minWidthInches: 10,
    maxWidthInches: 14,
    recommendedHeightInches: 14,
    minRecommendedHeightInches: 13,
    maxRecommendedHeightInches: 15,
    topOffsetInches: 3.5,
    topOffsetInchesRange: {
      min: 3,
      max: 4,
    },
    horizontalAnchor: "center",
    foldIntensity: 1.2,
    sizeSource: "back",
  },
  {
    id: "oversized-back",
    label: "Oversized back",
    recommendedSize: "12-15 in W x 14-16 in H",
    positioning: "Top 2-3 in below collar",
    notes: "Streetwear back placement; verify printable area first.",
    widthInches: 13,
    minWidthInches: 12,
    maxWidthInches: 15,
    recommendedHeightInches: 15,
    minRecommendedHeightInches: 14,
    maxRecommendedHeightInches: 16,
    topOffsetInches: 2.5,
    topOffsetInchesRange: {
      min: 2,
      max: 3,
    },
    horizontalAnchor: "center",
    foldIntensity: 1.25,
    sizeSource: "back",
  },
];

export const GARMENT_PLACEMENT_PRESETS: PlacementPreset[] =
  GARMENT_PLACEMENT_DEFINITIONS.map((preset) => {
    const defaultSettings = placementFromPrintArea(preset.id, DEFAULT_PRINT_AREA);
    return {
      id: preset.id,
      label: preset.label,
      recommendedSize: preset.recommendedSize,
      positioning: preset.positioning,
      notes: preset.notes,
      settings: {
        ...defaultSettings,
        brightness: BASE_COMPOSITION_SETTINGS.brightness,
        contrast: BASE_COMPOSITION_SETTINGS.contrast,
      },
    };
  });

export const ADULT_CREW_NECK_PLACEMENT_RULES: AdultCrewNeckPlacementRule[] = [
  {
    id: "premium-graphic-tee",
    label: "Premium Graphic Tee",
    description:
      "Full-front print (11 in default), anchor from collar at 3 in. Good baseline for premium graphic tees.",
    applyTo: "front",
    frontPreset: "full-front",
    frontWidthInches: 11,
    frontTopOffsetInches: 3,
  },
  {
    id: "streetwear",
    label: "Streetwear",
    description:
      "Oversized-front print (13 in default), 2.5 in below collar for stronger streetwear presence.",
    applyTo: "front",
    frontPreset: "oversized-front",
    frontWidthInches: 13,
    frontTopOffsetInches: 2.5,
  },
  {
    id: "minimal-brand-tee",
    label: "Minimal Brand Tee",
    description:
      "Left chest (3.5 in default) with optional back-collar logo (2 in default) for clean branding.",
    applyTo: "frontAndBack",
    frontPreset: "left-chest",
    frontWidthInches: 3.5,
    frontTopOffsetInches: 3,
    backPreset: "back-collar",
    backWidthInches: 2,
    backTopOffsetInches: 1.5,
  },
  {
    id: "concert-gothic-tattoo",
    label: "Concert / Gothic / Tattoo",
    description:
      "Full-front print (11 in default) with chest-forward placement; use lower extension only when balanced.",
    applyTo: "front",
    frontPreset: "full-front",
    frontWidthInches: 11,
    frontTopOffsetInches: 3,
  },
  ];

export const GARMENT_PRESET_GROUPS = [
  {
    label: "Front",
    ids: [
      "full-front",
      "center-chest",
      "left-chest",
      "right-chest",
      "oversized-front",
      "collar-medallion",
    ] satisfies PlacementPresetId[],
  },
  {
    label: "Back",
    ids: [
      "full-back",
      "upper-back",
      "back-collar",
      "oversized-back",
    ] satisfies PlacementPresetId[],
  },
];

export const DEFAULT_COMPOSITION_SETTINGS: Required<
  Omit<CompositionSettings, "maskPath">
> = BASE_COMPOSITION_SETTINGS;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function normalizeRotation(value: number) {
  const normalized = value % 360;
  return normalized > 180
    ? normalized - 360
    : normalized < -180
    ? normalized + 360
    : normalized;
}

function finiteOrDefault(value: number | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

function placementDefinition(presetId: PlacementPresetId) {
  return (
    GARMENT_PLACEMENT_DEFINITIONS.find((preset) => preset.id === presetId) ??
    GARMENT_PLACEMENT_DEFINITIONS[0]
  );
}

function sizeAdjustedWidth(definition: PlacementDefinition, size: GarmentSize) {
  if (definition.sizeSource === "front") {
    return FRONT_GRAPHIC_WIDTH_BY_SIZE[size];
  }

  if (definition.sizeSource === "back") {
    return BACK_GRAPHIC_WIDTH_BY_SIZE[size];
  }

  const sizeScale = FRONT_GRAPHIC_WIDTH_BY_SIZE[size] / FRONT_GRAPHIC_WIDTH_BY_SIZE.L;
  return clamp(
    definition.widthInches * sizeScale,
    definition.minWidthInches,
    definition.maxWidthInches
  );
}

function sanitizePrintArea(
  settings: CompositionSettings | null | undefined
): PrintArea {
  const printAreaWidth = clamp(
    finiteOrDefault(settings?.printAreaWidth, DEFAULT_PRINT_AREA.printAreaWidth),
    0.05,
    1
  );
  const printAreaHeight = clamp(
    finiteOrDefault(
      settings?.printAreaHeight,
      DEFAULT_PRINT_AREA.printAreaHeight
    ),
    0.05,
    1
  );

  return {
    printAreaX: clamp(
      finiteOrDefault(settings?.printAreaX, DEFAULT_PRINT_AREA.printAreaX),
      0,
      1 - printAreaWidth
    ),
    printAreaY: clamp(
      finiteOrDefault(settings?.printAreaY, DEFAULT_PRINT_AREA.printAreaY),
      0,
      1 - printAreaHeight
    ),
    printAreaWidth,
    printAreaHeight,
  };
}

function placementFromPrintArea(
  presetId: PlacementPresetId,
  printArea: PrintArea,
  size: GarmentSize = "L",
  overrides?: PlacementPresetOverride
): Required<Omit<CompositionSettings, "maskPath">> {
  const definition = placementDefinition(presetId);
  const widthInches = sizeAdjustedWidth(
    {
      ...definition,
      widthInches: finiteOrDefault(overrides?.widthInches, definition.widthInches),
    },
    size
  );
  const widthScale = (widthInches / PRINT_AREA_WIDTH_INCHES) * printArea.printAreaWidth;
  const marginX =
    (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_WIDTH_INCHES) *
    printArea.printAreaWidth;
  const marginY =
    (PRINT_AREA_EDGE_CLEARANCE_INCHES / PRINT_AREA_HEIGHT_INCHES) *
    printArea.printAreaHeight;
  const safePrintArea = {
    x: clamp(printArea.printAreaX + marginX, printArea.printAreaX, 1),
    y: clamp(printArea.printAreaY + marginY, printArea.printAreaY, 1),
    width: clamp(printArea.printAreaWidth - marginX * 2, 0.001, 1),
    height: clamp(printArea.printAreaHeight - marginY * 2, 0.001, 1),
  };
  const scale = Math.min(
    widthScale,
    safePrintArea.width,
    safePrintArea.height * 0.95
  );
  const topOffsetDelta =
    (((clamp(
      finiteOrDefault(
        overrides?.topOffsetInches,
        definition.topOffsetInches
      ),
      definition.topOffsetInchesRange.min,
      definition.topOffsetInchesRange.max
    ) -
      BASE_COLLAR_OFFSET_INCHES) /
      PRINT_AREA_HEIGHT_INCHES) *
    safePrintArea.height);
  const top = clamp(
    safePrintArea.y + topOffsetDelta,
    safePrintArea.y,
    safePrintArea.y + safePrintArea.height - scale
  );
  const printableSideInset = clamp(
    SIDE_ARMHOLE_OFFSET_INCHES / (printArea.printAreaWidth * PRINT_AREA_WIDTH_INCHES),
    SIDE_INSET_RATIO_MIN,
    SIDE_INSET_RATIO_MAX
  );
  const sideInset = definition.horizontalAnchor === "wearer-left"
    ? 1 - printableSideInset
    : definition.horizontalAnchor === "wearer-right"
      ? printableSideInset
      : 0.5;
  const anchorX =
    definition.horizontalAnchor === "wearer-left" ||
    definition.horizontalAnchor === "wearer-right"
      ? safePrintArea.x + safePrintArea.width * sideInset
      : safePrintArea.x + safePrintArea.width / 2;
  const halfScale = scale / 2;
  const centerX = clamp(
    anchorX,
    safePrintArea.x + halfScale,
    safePrintArea.x + safePrintArea.width - halfScale
  );

  return {
    ...printArea,
    centerX: round(centerX),
    centerY: round(top + halfScale),
    scale: round(scale),
    rotation: 0,
    brightness: BASE_COMPOSITION_SETTINGS.brightness,
    contrast: BASE_COMPOSITION_SETTINGS.contrast,
    foldIntensity: definition.foldIntensity,
  };
}

export function applyGarmentPlacementPreset(
  presetId: PlacementPresetId,
  settings: CompositionSettings | null | undefined,
  size: GarmentSize = "L",
  overrides?: PlacementPresetOverride
): SanitizedCompositionSettings {
  const sanitized = sanitizeCompositionSettings(settings);
  return {
    ...sanitized,
    ...placementFromPrintArea(presetId, sanitized, size, overrides),
  };
}

export function applyAdultCrewNeckPlacementPreset(
  presetId: AdultCrewNeckPlacementPresetId,
  settings: CompositionSettings | null | undefined,
  size: GarmentSize = "L",
  placementSide: AdultCrewNeckPlacementSurface = "front"
): SanitizedCompositionSettings {
  const rule = ADULT_CREW_NECK_PLACEMENT_RULES.find((item) => item.id === presetId);
  if (!rule) {
    return sanitizeCompositionSettings(settings);
  }

  const effectiveApplyTo =
    rule.applyTo === "frontAndBack" ? placementSide : rule.applyTo;

  const preset =
    effectiveApplyTo === "back"
      ? rule.backPreset
      : rule.frontPreset ?? rule.backPreset;
  // ponytail: this keeps surface-specific mapping explicit even when presets share a single flow.

  if (!preset) return sanitizeCompositionSettings(settings);

  const widthOverride =
    effectiveApplyTo === "back"
      ? rule.backWidthInches ?? rule.frontWidthInches
      : rule.frontWidthInches ?? rule.backWidthInches;
  const topOffsetOverride =
    effectiveApplyTo === "back"
      ? rule.backTopOffsetInches ?? rule.frontTopOffsetInches
      : rule.frontTopOffsetInches ?? rule.backTopOffsetInches;

  return applyGarmentPlacementPreset(
    preset,
    settings,
    size,
    {
      widthInches: widthOverride,
      topOffsetInches: topOffsetOverride,
    }
  );
}

export function sanitizeCompositionSettings(
  settings: CompositionSettings | null | undefined
): SanitizedCompositionSettings {
  const printArea = sanitizePrintArea(settings);
  const sanitized: SanitizedCompositionSettings = {
    ...printArea,
    centerX: clamp(
      finiteOrDefault(settings?.centerX, DEFAULT_COMPOSITION_SETTINGS.centerX),
      0,
      1
    ),
    centerY: clamp(
      finiteOrDefault(settings?.centerY, DEFAULT_COMPOSITION_SETTINGS.centerY),
      0,
      1
    ),
    scale: clamp(
      finiteOrDefault(settings?.scale, DEFAULT_COMPOSITION_SETTINGS.scale),
      0.02,
      0.8
    ),
    rotation: normalizeRotation(
      finiteOrDefault(settings?.rotation, DEFAULT_COMPOSITION_SETTINGS.rotation)
    ),
    foldIntensity: clamp(
      finiteOrDefault(
        settings?.foldIntensity,
        DEFAULT_COMPOSITION_SETTINGS.foldIntensity
      ),
      0,
      2
    ),
    brightness: clamp(
      finiteOrDefault(
        settings?.brightness,
        DEFAULT_COMPOSITION_SETTINGS.brightness
      ),
      0,
      2
    ),
    contrast: clamp(
      finiteOrDefault(
        settings?.contrast,
        DEFAULT_COMPOSITION_SETTINGS.contrast
      ),
      0,
      2
    ),
  };

  if (settings && "maskPath" in settings) {
    sanitized.maskPath = settings.maskPath || null;
  }

  return sanitized;
}

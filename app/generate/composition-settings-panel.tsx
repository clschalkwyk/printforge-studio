"use client";

import { useEffect, useState } from "react";
import { ScanLine, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ADULT_CREW_NECK_PLACEMENT_RULES,
  applyGarmentPlacementPreset,
  applyAdultCrewNeckPlacementPreset,
  DEFAULT_COMPOSITION_SETTINGS,
  GARMENT_PRESET_GROUPS,
  GARMENT_PLACEMENT_PRESETS,
  GARMENT_SIZE_OPTIONS,
  type AdultCrewNeckPlacementPresetId,
  type AdultCrewNeckPlacementSurface,
  sanitizeCompositionSettings,
  type CompositionSettings,
  type GarmentSize,
  type SanitizedCompositionSettings,
} from "@/lib/composition-settings";
import { visualAnchorFromAlpha, type VisualAnchor } from "@/lib/visual-anchor";
import { MaskEditor } from "./mask-editor";

type PlacementPresetId = (typeof GARMENT_PLACEMENT_PRESETS)[number]["id"];
type StylePresetId = AdultCrewNeckPlacementPresetId | "custom";

const PRESETS_BY_ID = new Map(
  GARMENT_PLACEMENT_PRESETS.map((preset) => [preset.id, preset])
);
const STYLE_PRESETS_BY_ID = new Map(
  ADULT_CREW_NECK_PLACEMENT_RULES.map((preset) => [preset.id, preset])
);
const DEFAULT_VISUAL_ANCHOR: VisualAnchor = { x: 0.5, y: 0.5 };

type DesignItem = {
  name: string;
  artworkPath: string;
};

type ModelItem = {
  id: string;
  name: string;
  referenceImagePath: string | null;
};

type ShirtItem = {
  id: string;
  name: string;
};

type PoseItem = {
  id: string;
  name: string;
};

type SavedSettings = SanitizedCompositionSettings & {
  exists?: boolean;
};

type CompositionSettingsPayload = Omit<SavedSettings, "exists">;

type DetectedPrintArea = Pick<
  SanitizedCompositionSettings,
  "printAreaX" | "printAreaY" | "printAreaWidth" | "printAreaHeight"
>;

export function CompositionSettingsPanel({
  design,
  model,
  shirt,
  pose,
  onCompositionSettingsChange,
}: {
  design?: DesignItem;
  model?: ModelItem;
  shirt?: ShirtItem;
  pose?: PoseItem;
  onCompositionSettingsChange?: (settings: CompositionSettingsPayload) => void;
}) {
  const [settings, setSettings] = useState<SavedSettings>({
    ...DEFAULT_COMPOSITION_SETTINGS,
  });
  const [garmentSize, setGarmentSize] = useState<GarmentSize>("L");
  const [activePresetId, setActivePresetId] =
    useState<PlacementPresetId>("full-front");
  const [stylePresetId, setStylePresetId] = useState<StylePresetId>(
    "premium-graphic-tee"
  );
  const [styleSurface, setStyleSurface] =
    useState<AdultCrewNeckPlacementSurface>("front");
  const [maskFile, setMaskFile] = useState<File | null>(null);
  const [clearMask, setClearMask] = useState(false);
  const [detectingPrintArea, setDetectingPrintArea] = useState(false);
  const [saving, setSaving] = useState(false);
  const ready = Boolean(design && model?.referenceImagePath && shirt && pose);
  const visibleSettings = ready ? settings : DEFAULT_COMPOSITION_SETTINGS;
  const artworkAnchor = useArtworkVisualAnchor(design?.artworkPath);

  useEffect(() => {
    const { exists, ...payload } = settings;
    void exists;
    onCompositionSettingsChange?.(payload as CompositionSettingsPayload);
  }, [settings, onCompositionSettingsChange]);

  useEffect(() => {
    if (!model || !shirt || !pose) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams({
      modelId: model.id,
      shirtId: shirt.id,
      poseId: pose.id,
    });

    const resetToDefault = (baseline: CompositionSettingsPayload) => {
      setSettings(
        applyAdultCrewNeckPlacementPreset(
          "premium-graphic-tee",
          baseline,
          garmentSize,
          "front"
        )
      );
      setStyleSurface("front");
      setStylePresetId("premium-graphic-tee");
      setActivePresetId("full-front");
    };

    const loadAutoPrintArea = async () => {
      try {
        const printAreaParams = new URLSearchParams({ modelId: model.id });
        const printAreaRes = await fetch(
          `/api/composition-settings/detect-print-area?${printAreaParams.toString()}`
        );
        if (!printAreaRes.ok) {
          return {} as Partial<DetectedPrintArea>;
        }

        const payload = await printAreaRes.json();
        return parsePrintAreaFromPayload(payload);
      } catch {
        return {} as Partial<DetectedPrintArea>;
      }
    };

    const loadSettings = async () => {
      try {
        const res = await fetch(`/api/composition-settings?${params.toString()}`);
        const data = (await res.json()) as SavedSettings;

        if (cancelled) return;

        if (data.exists) {
          setSettings(data);
          setStylePresetId("custom");
          setStyleSurface("front");
          setActivePresetId("full-front");
          return;
        }

        const detected = await loadAutoPrintArea();
        resetToDefault({ ...data, ...detected });
      } catch {
        if (!cancelled) {
          resetToDefault(DEFAULT_COMPOSITION_SETTINGS);
        }
      }
    };

    void (async () => {
      await loadSettings();
      if (!cancelled) {
        setMaskFile(null);
        setClearMask(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [model, shirt, pose, garmentSize]);

  function updateSetting(key: keyof CompositionSettings, value: number) {
    setStylePresetId("custom");
    setSettings((current) =>
      sanitizeCompositionSettings({ ...current, [key]: value })
    );
  }

  function applyPreset(presetId: PlacementPresetId, size = garmentSize) {
    setActivePresetId(presetId);
    setStylePresetId("custom");
    setSettings((current) => applyGarmentPlacementPreset(presetId, current, size));
  }

  function applyStylePreset(
    presetId: AdultCrewNeckPlacementPresetId,
    size = garmentSize
  ) {
    const stylePreset = STYLE_PRESETS_BY_ID.get(presetId);
    if (!stylePreset) return;
    const targetSurface =
      stylePreset.applyTo === "front"
        ? "front"
        : stylePreset.applyTo === "back"
          ? "back"
          : styleSurface;

    setStyleSurface(targetSurface);
    setStylePresetId(presetId);
    setActivePresetId(
      targetSurface === "back" && stylePreset.backPreset
        ? stylePreset.backPreset
        : stylePreset.frontPreset ?? "full-front"
    );
    setSettings((current) =>
      applyAdultCrewNeckPlacementPreset(
        presetId,
        current,
        size,
        targetSurface
      )
    );
  }

  function applyStyleSurface(surface: AdultCrewNeckPlacementSurface) {
    const stylePreset =
      stylePresetId === "custom" ? null : STYLE_PRESETS_BY_ID.get(stylePresetId);
    if (!stylePreset) return;
    if (stylePreset.applyTo !== "frontAndBack") return;

    setStyleSurface(surface);
    const targetPresetId =
      surface === "back"
        ? stylePreset.backPreset ?? stylePreset.frontPreset ?? activePresetId
        : stylePreset.frontPreset ?? stylePreset.backPreset ?? activePresetId;
    setActivePresetId(
      targetPresetId
    );
    setSettings((current) =>
      applyAdultCrewNeckPlacementPreset(
        stylePreset.id,
        current,
        garmentSize,
        surface
      )
    );
  }

  function applyActivePlacement(size: GarmentSize, current: CompositionSettings) {
    if (stylePresetId !== "custom") {
      return applyAdultCrewNeckPlacementPreset(
        stylePresetId,
        current,
        size,
        styleSurface
      );
    }

    return applyGarmentPlacementPreset(activePresetId, current, size);
  }

  function changeGarmentSize(size: GarmentSize) {
    setGarmentSize(size);
    setSettings((current) =>
      applyActivePlacement(size, current)
    );
  }

  async function detectPrintArea() {
    if (!model?.referenceImagePath) return;

    setDetectingPrintArea(true);
    try {
      const params = new URLSearchParams({ modelId: model.id });
      const res = await fetch(
        `/api/composition-settings/detect-print-area?${params.toString()}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Detection failed");
      setSettings((current) =>
        applyActivePlacement(garmentSize, {
          ...current,
          printAreaX: data.printAreaX,
          printAreaY: data.printAreaY,
          printAreaWidth: data.printAreaWidth,
          printAreaHeight: data.printAreaHeight,
        })
      );
      toast.success("Print box detected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Detection failed");
    } finally {
      setDetectingPrintArea(false);
    }
  }

  async function saveSettings() {
    if (!model || !shirt || !pose) return;

    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("modelId", model.id);
      formData.set("shirtId", shirt.id);
      formData.set("poseId", pose.id);
      formData.set("centerX", String(settings.centerX));
      formData.set("centerY", String(settings.centerY));
      formData.set("scale", String(settings.scale));
      formData.set("rotation", String(settings.rotation));
      formData.set("foldIntensity", String(settings.foldIntensity));
      formData.set("brightness", String(settings.brightness));
      formData.set("contrast", String(settings.contrast));
      formData.set("printAreaX", String(settings.printAreaX));
      formData.set("printAreaY", String(settings.printAreaY));
      formData.set("printAreaWidth", String(settings.printAreaWidth));
      formData.set("printAreaHeight", String(settings.printAreaHeight));
      if (settings.maskPath) formData.set("maskPath", settings.maskPath);
      if (maskFile) formData.set("mask", maskFile);
      if (clearMask) formData.set("clearMask", "true");

      const res = await fetch("/api/composition-settings", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      setSettings(data);
      setMaskFile(null);
      setClearMask(false);
      toast.success("Composition settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function resetSettings() {
    setSettings(
      applyAdultCrewNeckPlacementPreset(
        "premium-graphic-tee",
        undefined,
        garmentSize,
        "front"
      )
    );
    setGarmentSize("L");
    setActivePresetId("full-front");
    setStyleSurface("front");
    setStylePresetId("premium-graphic-tee");
    setMaskFile(null);
    setClearMask(false);
  }

  const activePreset = PRESETS_BY_ID.get(activePresetId);
  const activeStylePreset = stylePresetId === "custom" ? null : STYLE_PRESETS_BY_ID.get(stylePresetId);
  const supportsStyleSurface = activeStylePreset?.applyTo === "frontAndBack";

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-md border bg-muted">
        {model?.referenceImagePath ? (
          // Existing uploaded files are already public app assets.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={model.referenceImagePath}
            alt={model.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
            Create a model reference image first.
          </div>
        )}
        {design && model?.referenceImagePath && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={design.artworkPath}
            alt={design.name}
            className="pointer-events-none absolute h-auto"
            style={{
              left: `${visibleSettings.centerX * 100}%`,
              top: `${visibleSettings.centerY * 100}%`,
              width: `${visibleSettings.scale * 100}%`,
              transform: `translate(-${artworkAnchor.x * 100}%, -${
                artworkAnchor.y * 100
              }%) rotate(${visibleSettings.rotation}deg)`,
              transformOrigin: `${artworkAnchor.x * 100}% ${
                artworkAnchor.y * 100
              }%`,
            }}
          />
        )}
        {model?.referenceImagePath && (
          <div
            className="pointer-events-none absolute border border-dashed border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
            style={{
              left: `${visibleSettings.printAreaX * 100}%`,
              top: `${visibleSettings.printAreaY * 100}%`,
              width: `${visibleSettings.printAreaWidth * 100}%`,
              height: `${visibleSettings.printAreaHeight * 100}%`,
            }}
          />
        )}
      </div>

      <div className="grid gap-3">
        <div className="grid gap-2">
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs">Style preset</Label>
              <span className="text-xs text-muted-foreground">
                {activeStylePreset ? "Auto (research-based)" : "Manual"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {ADULT_CREW_NECK_PLACEMENT_RULES.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  variant={
                    preset.id === stylePresetId ? "secondary" : "outline"
                  }
                  size="sm"
                  disabled={!ready}
                  onClick={() => applyStylePreset(preset.id)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            {activeStylePreset && (
              <div className="rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground">
                <div className="font-medium text-foreground">
                  {activeStylePreset.label}
                </div>
                <div>{activeStylePreset.description}</div>
              </div>
            )}
            {supportsStyleSurface && (
              <div className="grid gap-1">
                <Label className="text-xs">Placement surface</Label>
                <div className="grid grid-cols-2 gap-1">
                  <Button
                    type="button"
                    variant={
                      styleSurface === "front" ? "secondary" : "outline"
                    }
                    size="sm"
                    disabled={!ready}
                    onClick={() => applyStyleSurface("front")}
                  >
                    Front
                  </Button>
                  <Button
                    type="button"
                    variant={styleSurface === "back" ? "secondary" : "outline"}
                    size="sm"
                    disabled={!ready}
                    onClick={() => applyStyleSurface("back")}
                  >
                    Back
                  </Button>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs">Placement</Label>
            <Select
              value={garmentSize}
              onValueChange={(value) =>
                value && changeGarmentSize(value as GarmentSize)
              }
            >
              <SelectTrigger size="sm" disabled={!ready} className="w-24">
                <SelectValue>{garmentSize}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {GARMENT_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={size}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            {GARMENT_PRESET_GROUPS.map((group) => (
              <div key={group.label} className="grid gap-1">
                <div className="text-[0.7rem] font-medium uppercase tracking-normal text-muted-foreground">
                  {group.label}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {group.ids.map((id) => {
                    const preset = PRESETS_BY_ID.get(id);
                    if (!preset) return null;

                    return (
                      <Button
                        key={preset.id}
                        type="button"
                        variant={
                          preset.id === activePresetId ? "secondary" : "outline"
                        }
                        size="sm"
                        disabled={!ready}
                        onClick={() => applyPreset(preset.id)}
                      >
                        {preset.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {activePreset && (
            <div className="rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground">
              <div className="font-medium text-foreground">
                {activePreset.recommendedSize}
              </div>
              <div>{activePreset.positioning}</div>
              <div>{activePreset.notes}</div>
            </div>
          )}
        </div>
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs">Print box</Label>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={!ready || detectingPrintArea}
              onClick={detectPrintArea}
            >
              <ScanLine />
              {detectingPrintArea ? "Detecting..." : "Auto"}
            </Button>
          </div>
          <SettingRange
            label="Box X"
            value={visibleSettings.printAreaX}
            min={0}
            max={1}
            step={0.01}
            onChange={(value) => updateSetting("printAreaX", value)}
          />
          <SettingRange
            label="Box Y"
            value={visibleSettings.printAreaY}
            min={0}
            max={1}
            step={0.01}
            onChange={(value) => updateSetting("printAreaY", value)}
          />
          <SettingRange
            label="Box W"
            value={visibleSettings.printAreaWidth}
            min={0.05}
            max={1}
            step={0.01}
            onChange={(value) => updateSetting("printAreaWidth", value)}
          />
          <SettingRange
            label="Box H"
            value={visibleSettings.printAreaHeight}
            min={0.05}
            max={1}
            step={0.01}
            onChange={(value) => updateSetting("printAreaHeight", value)}
          />
        </div>
        <SettingRange
          label="X"
          value={visibleSettings.centerX}
          min={0}
          max={1}
          step={0.01}
          onChange={(value) => updateSetting("centerX", value)}
        />
        <SettingRange
          label="Y"
          value={visibleSettings.centerY}
          min={0}
          max={1}
          step={0.01}
          onChange={(value) => updateSetting("centerY", value)}
        />
        <SettingRange
          label="Scale"
          value={visibleSettings.scale}
          min={0.02}
          max={0.8}
          step={0.01}
          onChange={(value) => updateSetting("scale", value)}
        />
        <SettingRange
          label="Rotate"
          value={visibleSettings.rotation}
          min={-45}
          max={45}
          step={1}
          onChange={(value) => updateSetting("rotation", value)}
        />
        <SettingRange
          label="Fold"
          value={visibleSettings.foldIntensity}
          min={0}
          max={2}
          step={0.05}
          onChange={(value) => updateSetting("foldIntensity", value)}
        />
        <SettingRange
          label="Brightness"
          value={visibleSettings.brightness}
          min={0}
          max={2}
          step={0.05}
          onChange={(value) => updateSetting("brightness", value)}
        />
        <SettingRange
          label="Contrast"
          value={visibleSettings.contrast}
          min={0}
          max={2}
          step={0.05}
          onChange={(value) => updateSetting("contrast", value)}
        />
        <MaskEditor
          ready={ready}
          baseImagePath={model?.referenceImagePath}
          savedMaskPath={settings.maskPath}
          draftMaskFile={maskFile}
          clearMask={clearMask}
          onMaskFileChange={(file) => {
            setMaskFile(file);
            setClearMask(false);
          }}
          onClearMask={() => {
            setMaskFile(null);
            setClearMask(true);
          }}
        />
      </div>

      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={resetSettings}>
          <RotateCcw />
          Reset
        </Button>
        <Button type="button" onClick={saveSettings} disabled={!ready || saving}>
          <Save />
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}

function useArtworkVisualAnchor(src?: string) {
  const [anchorState, setAnchorState] = useState<{
    src?: string;
    anchor: VisualAnchor;
  }>({ anchor: DEFAULT_VISUAL_ANCHOR });

  useEffect(() => {
    if (!src) {
      return;
    }

    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        return;
      }

      try {
        context.drawImage(image, 0, 0);
        const imageData = context.getImageData(
          0,
          0,
          image.naturalWidth,
          image.naturalHeight
        );
        if (!cancelled) {
          setAnchorState({
            src,
            anchor: visualAnchorFromAlpha({
              data: imageData.data,
              width: imageData.width,
              height: imageData.height,
              channels: 4,
            }),
          });
        }
      } catch {
        if (!cancelled) {
          setAnchorState({ src, anchor: DEFAULT_VISUAL_ANCHOR });
        }
      }
    };
    image.onerror = () => {
      if (!cancelled) {
        setAnchorState({ src, anchor: DEFAULT_VISUAL_ANCHOR });
      }
    };
    image.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return anchorState.src === src ? anchorState.anchor : DEFAULT_VISUAL_ANCHOR;
}

function parsePrintAreaFromPayload(
  payload: unknown
): Partial<DetectedPrintArea> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {};
  }

  const candidate = payload as Record<string, unknown>;
  const keys: Array<keyof DetectedPrintArea> = [
    "printAreaX",
    "printAreaY",
    "printAreaWidth",
    "printAreaHeight",
  ];

  const parsed: Partial<DetectedPrintArea> = {};
  for (const key of keys) {
    const value = candidate[key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return {};
    }
    parsed[key] = value;
  }

  return parsed;
}

function SettingRange({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="grid grid-cols-[4rem_minmax(0,1fr)_4rem] items-center gap-2">
      <Label className="text-xs">{label}</Label>
      <Input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <Input
        type="number"
        value={Number(value.toFixed(2))}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-7 px-1 text-xs"
      />
    </div>
  );
}

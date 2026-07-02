import sharp from "sharp";
import fs from "fs/promises";
import path from "path";
import { ensureUploadDirs, toPublicPath } from "./storage";

export async function createPlatformVariants(
  sourcePath: string,
  prefix: string,
  outDir: string
): Promise<{ variant: string; path: string }[]> {
  await ensureUploadDirs();
  await fs.mkdir(outDir, { recursive: true });

  const presets = [
    { name: "website", width: 1024, height: 1024 },
    { name: "instagram", width: 1080, height: 1350 },
    { name: "facebook", width: 1200, height: 1200 },
    { name: "tiktok", width: 1080, height: 1920 },
  ];

  const results: { variant: string; path: string }[] = [];

  for (const preset of presets) {
    const outputPath = path.join(outDir, `${prefix}-${preset.name}.png`);
    const base = sharp(sourcePath);
    const meta = await base.metadata();
    const srcWidth = meta.width ?? preset.width;
    const srcHeight = meta.height ?? preset.height;

    // Cover-crop to target aspect ratio, center-weighted.
    const targetRatio = preset.width / preset.height;
    const srcRatio = srcWidth / srcHeight;

    let cropWidth = srcWidth;
    let cropHeight = srcHeight;
    let left = 0;
    let top = 0;

    if (srcRatio > targetRatio) {
      cropWidth = Math.round(srcHeight * targetRatio);
      left = Math.round((srcWidth - cropWidth) / 2);
    } else {
      cropHeight = Math.round(srcWidth / targetRatio);
      top = Math.round((srcHeight - cropHeight) / 2);
    }

    await base
      .extract({ left, top, width: cropWidth, height: cropHeight })
      .resize(preset.width, preset.height, { fit: "fill" })
      .png()
      .toFile(outputPath);

    results.push({ variant: preset.name, path: toPublicPath(outputPath) });
  }

  return results;
}

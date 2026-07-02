import fs from "fs/promises";
import path from "path";

export const PUBLIC_DIR = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "public"
);
export const UPLOAD_DIR = path.join(PUBLIC_DIR, "uploads");
export const MOCKUP_DIR = path.join(UPLOAD_DIR, "mockups");
export const MODEL_DIR = path.join(UPLOAD_DIR, "models");
export const VIDEO_DIR = path.join(UPLOAD_DIR, "videos");
export const REFERENCE_DIR = path.join(UPLOAD_DIR, "references");
export const SHIRT_DIR = path.join(UPLOAD_DIR, "shirts");
export const COMPOSITION_MASK_DIR = path.join(UPLOAD_DIR, "composition-masks");

export async function ensureUploadDirs() {
  await fs.mkdir(MOCKUP_DIR, { recursive: true });
  await fs.mkdir(MODEL_DIR, { recursive: true });
  await fs.mkdir(VIDEO_DIR, { recursive: true });
  await fs.mkdir(REFERENCE_DIR, { recursive: true });
  await fs.mkdir(SHIRT_DIR, { recursive: true });
  await fs.mkdir(COMPOSITION_MASK_DIR, { recursive: true });
}

export function toPublicPath(absPath: string) {
  const absolutePath = path.resolve(absPath);
  const relativePath = path.relative(PUBLIC_DIR, absolutePath);
  if (
    relativePath === "" ||
    relativePath.startsWith(`..${path.sep}`) ||
    relativePath === ".."
  ) {
    throw new Error("Invalid public path");
  }

  return `/${relativePath.split(path.sep).join("/")}`;
}

export function toAbsPath(publicPath: string) {
  const absPath = path.resolve(PUBLIC_DIR, publicPath.replace(/^\/+/, ""));
  const uploadRoot = path.resolve(UPLOAD_DIR);
  if (absPath !== uploadRoot && !absPath.startsWith(`${uploadRoot}${path.sep}`)) {
    throw new Error("Invalid upload path");
  }

  return absPath;
}

/**
 * Safely deletes a public upload file if the path is provided.
 * Ignores missing files or any errors (best-effort cleanup).
 */
export async function safeDeletePublicFile(
  publicPath: string | null | undefined
): Promise<void> {
  if (!publicPath) return;
  try {
    const absPath = toAbsPath(publicPath);
    await fs.unlink(absPath);
  } catch {
    // File may not exist or be in use; ignore for cleanup.
  }
}

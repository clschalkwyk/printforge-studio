export const MAX_IMAGE_UPLOAD_BYTES = 20 * 1024 * 1024;

export class UploadValidationError extends Error {}

type ImageExtension = "jpg" | "png" | "webp";

export async function readImageUpload(file: unknown): Promise<{
  buffer: Buffer;
  ext: ImageExtension;
}> {
  if (!isFileLike(file) || file.size <= 0) {
    throw new UploadValidationError("Image file is required");
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new UploadValidationError("Image uploads must be 20MB or smaller");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = detectImageExtension(buffer);
  if (!ext) {
    throw new UploadValidationError("Upload must be a PNG, JPEG, or WebP image");
  }

  return { buffer, ext };
}

function isFileLike(file: unknown): file is File {
  return (
    typeof file === "object" &&
    file !== null &&
    typeof (file as File).size === "number" &&
    typeof (file as File).arrayBuffer === "function"
  );
}

function detectImageExtension(buffer: Buffer): ImageExtension | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpg";
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

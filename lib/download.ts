import fs from "fs/promises";
import path from "path";
import { PublicError } from "./public-error";

export const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;

export async function downloadFile(
  url: string,
  destPath: string,
  maxBytes = MAX_DOWNLOAD_BYTES
) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new PublicError(`Image download failed with status ${res.status}.`);
  }
  const contentLength = Number(res.headers.get("content-length") ?? 0);
  if (contentLength > maxBytes) {
    throw new Error("Download is too large");
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength > maxBytes) {
    throw new Error("Download is too large");
  }

  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, buffer);
  return destPath;
}

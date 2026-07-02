import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readImageUpload, UploadValidationError } from "@/lib/image-upload";
import { ensureUploadDirs, safeDeletePublicFile, toPublicPath } from "@/lib/storage";
import fs from "fs/promises";
import path from "path";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    await ensureUploadDirs();
    const formData = await request.formData();
    const file = formData.get("artwork");

    const design = await prisma.design.findUnique({ where: { id } });
    if (!design) {
      return NextResponse.json({ error: "Design not found" }, { status: 404 });
    }

    const upload = await readImageUpload(file);
    const safeName = design.name.replace(/[^a-z0-9]/gi, "_").toLowerCase();
    const fileName = `edited-${Date.now()}-${safeName}.${upload.ext}`;
    const filePath = path.join(process.cwd(), "public", "uploads", fileName);

    await fs.writeFile(filePath, upload.buffer);

    const oldMockups = await prisma.mockup.findMany({ where: { designId: id } });
    const updated = await prisma.$transaction(async (tx) => {
      await tx.mockup.deleteMany({ where: { designId: id } });
      return tx.design.update({
        where: { id },
        data: {
          artworkPath: toPublicPath(filePath),
        },
        include: { mockups: true },
      });
    });

    // Best-effort cleanup of replaced artwork + old mockups
    await Promise.all([
      safeDeletePublicFile(design.artworkPath),
      ...oldMockups.map((m) => safeDeletePublicFile(m.outputPath)),
    ]);

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error(error);
    return NextResponse.json(
      { error: "Failed to save edited design" },
      { status: 500 }
    );
  }
}

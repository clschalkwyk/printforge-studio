import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { readImageUpload, UploadValidationError } from "@/lib/image-upload";
import {
  optionalFormStringField,
  requiredFormStringField,
} from "@/lib/request-fields";
import { ensureUploadDirs, SHIRT_DIR, toPublicPath } from "@/lib/storage";

export async function GET() {
  const shirts = await prisma.shirt.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(shirts);
}

export async function POST(request: Request) {
  try {
    await ensureUploadDirs();

    const formData = await request.formData();
    const name = requiredFormStringField(formData, "name");
    const color = optionalFormStringField(formData, "color", "black");
    const file = formData.get("image");
    if (!name.ok) {
      return NextResponse.json({ error: name.error }, { status: 400 });
    }
    if (!color.ok) {
      return NextResponse.json({ error: color.error }, { status: 400 });
    }

    let imagePath: string | null = null;
    if (file && !(file instanceof File && file.size === 0)) {
      const upload = await readImageUpload(file);
      const safeName = name.value.replace(/[^a-z0-9]/gi, "_").toLowerCase();
      const filePath = path.join(
        SHIRT_DIR,
        `${Date.now()}-${safeName}.${upload.ext}`
      );
      await fs.writeFile(filePath, upload.buffer);
      imagePath = toPublicPath(filePath);
    }

    const shirt = await prisma.shirt.create({
      data: { name: name.value, color: color.value.toLowerCase(), imagePath },
    });

    return NextResponse.json(shirt, { status: 201 });
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error(error);
    return NextResponse.json(
      { error: "Failed to create shirt" },
      { status: 500 }
    );
  }
}

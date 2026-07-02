import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readImageUpload, UploadValidationError } from "@/lib/image-upload";
import {
  optionalFormStringField,
  requiredFormStringField,
} from "@/lib/request-fields";
import { ensureUploadDirs, toPublicPath } from "@/lib/storage";
import fs from "fs/promises";
import path from "path";

export async function GET() {
  const designs = await prisma.design.findMany({
    orderBy: { createdAt: "desc" },
    include: { mockups: true },
  });
  return NextResponse.json(designs);
}

export async function POST(request: Request) {
  try {
    await ensureUploadDirs();
    const formData = await request.formData();
    const name = requiredFormStringField(formData, "name");
    const tags = optionalFormStringField(formData, "tags");
    const file = formData.get("artwork");
    if (!name.ok) {
      return NextResponse.json({ error: name.error }, { status: 400 });
    }
    if (!tags.ok) {
      return NextResponse.json({ error: tags.error }, { status: 400 });
    }

    const upload = await readImageUpload(file);
    const safeName = name.value.replace(/[^a-z0-9]/gi, "_").toLowerCase();
    const fileName = `${Date.now()}-${safeName}.${upload.ext}`;
    const filePath = path.join(process.cwd(), "public", "uploads", fileName);

    await fs.writeFile(filePath, upload.buffer);

    const design = await prisma.design.create({
      data: {
        name: name.value,
        tags: tags.value,
        artworkPath: toPublicPath(filePath),
      },
    });

    return NextResponse.json(design, { status: 201 });
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error(error);
    return NextResponse.json(
      { error: "Failed to upload design" },
      { status: 500 }
    );
  }
}

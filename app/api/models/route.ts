import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readImageUpload, UploadValidationError } from "@/lib/image-upload";
import { requiredFormStringField } from "@/lib/request-fields";
import { ensureUploadDirs, toPublicPath } from "@/lib/storage";
import fs from "fs/promises";
import path from "path";

export async function GET() {
  const models = await prisma.model.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(models);
}

export async function POST(request: Request) {
  try {
    await ensureUploadDirs();
    const formData = await request.formData();
    const name = requiredFormStringField(formData, "name");
    const description = requiredFormStringField(formData, "description");
    const basePrompt = requiredFormStringField(formData, "basePrompt");
    const file = formData.get("referenceImage");
    if (!name.ok) {
      return NextResponse.json({ error: name.error }, { status: 400 });
    }
    if (!description.ok) {
      return NextResponse.json(
        { error: description.error },
        { status: 400 }
      );
    }
    if (!basePrompt.ok) {
      return NextResponse.json({ error: basePrompt.error }, { status: 400 });
    }

    let referenceImagePath: string | null = null;
    if (file && !(file instanceof File && file.size === 0)) {
      const upload = await readImageUpload(file);
      const safeName = name.value.replace(/[^a-z0-9]/gi, "_").toLowerCase();
      const fileName = `ref-${Date.now()}-${safeName}.${upload.ext}`;
      const filePath = path.join(
        process.cwd(),
        "public",
        "uploads",
        "references",
        fileName
      );
      await fs.writeFile(filePath, upload.buffer);
      referenceImagePath = toPublicPath(filePath);
    }

    const model = await prisma.model.create({
      data: {
        name: name.value,
        description: description.value,
        basePrompt: basePrompt.value,
        referenceImagePath,
      },
    });

    return NextResponse.json(model, { status: 201 });
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error(error);
    return NextResponse.json(
      { error: "Failed to create model" },
      { status: 500 }
    );
  }
}

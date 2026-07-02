import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateMockups } from "@/lib/mockup";
import { requireJsonObject, requiredStringField } from "@/lib/request-fields";
import { toAbsPath, toPublicPath } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 }
      );
    }
    const body = requireJsonObject(rawBody);
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: 400 });
    }
    const designId = requiredStringField(body.value, "designId");
    if (!designId.ok) {
      return NextResponse.json({ error: designId.error }, { status: 400 });
    }

    const design = await prisma.design.findUnique({
      where: { id: designId.value },
      include: { mockups: true },
    });

    if (!design) {
      return NextResponse.json({ error: "Design not found" }, { status: 404 });
    }

    // Delete existing mockups if regenerating
    if (design.mockups.length > 0) {
      await prisma.mockup.deleteMany({ where: { designId: designId.value } });
    }

    const mockups = await generateMockups(
      designId.value,
      toAbsPath(design.artworkPath)
    );

    const created = await prisma.mockup.createMany({
      data: mockups.map((m) => ({
        designId: designId.value,
        variant: m.variant,
        outputPath: toPublicPath(m.outputPath),
      })),
    });

    const updatedDesign = await prisma.design.findUnique({
      where: { id: designId.value },
      include: { mockups: true },
    });

    return NextResponse.json({ count: created.count, design: updatedDesign });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to generate mockups" },
      { status: 500 }
    );
  }
}

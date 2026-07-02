import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { safeDeletePublicFile } from "@/lib/storage";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const design = await prisma.design.findUnique({
      where: { id },
      include: { mockups: true },
    });

    if (!design) {
      return NextResponse.json({ error: "Design not found" }, { status: 404 });
    }

    // Best-effort file cleanup for artwork + mockups
    await Promise.all([
      safeDeletePublicFile(design.artworkPath),
      ...design.mockups.map((m) => safeDeletePublicFile(m.outputPath)),
    ]);

    await prisma.design.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to delete design" },
      { status: 500 }
    );
  }
}

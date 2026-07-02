import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parseGenerationOutputPaths } from "@/lib/generation-parameters";
import { safeDeletePublicFile } from "@/lib/storage";

export async function GET() {
  const generations = await prisma.generation.findMany({
    orderBy: { createdAt: "desc" },
    include: { design: true, model: true, pose: true, mockup: true },
  });
  return NextResponse.json(generations);
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const gen = await prisma.generation.findUnique({ where: { id } });
    if (!gen) {
      return NextResponse.json({ error: "Generation not found" }, { status: 404 });
    }

    if (gen.outputPaths) {
      const paths = parseGenerationOutputPaths(gen.outputPaths);
      await Promise.all(paths.map((p) => safeDeletePublicFile(p.path)));
    }

    await prisma.generation.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to delete generation" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { detectDarkGarmentPrintArea } from "@/lib/print-area-detection";
import { toAbsPath } from "@/lib/storage";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const modelId = url.searchParams.get("modelId") ?? "";

  if (!modelId) {
    return NextResponse.json({ error: "modelId is required" }, { status: 400 });
  }

  const model = await prisma.model.findUnique({
    where: { id: modelId },
    select: { referenceImagePath: true },
  });

  if (!model?.referenceImagePath) {
    return NextResponse.json(
      { error: "Model reference image is required" },
      { status: 400 }
    );
  }

  const printArea = await detectDarkGarmentPrintArea(
    toAbsPath(model.referenceImagePath)
  );
  if (!printArea) {
    return NextResponse.json(
      { error: "Could not detect a dark garment print area" },
      { status: 422 }
    );
  }

  return NextResponse.json(printArea);
}

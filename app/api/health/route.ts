import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkRuntimeHealth } from "@/lib/health";
import { ensureUploadDirs, UPLOAD_DIR } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const health = await checkRuntimeHealth({
    checkDatabase: async () => {
      await prisma.$queryRaw`SELECT 1`;
    },
    checkUploads: async () => {
      await ensureUploadDirs();
      const probePath = path.join(UPLOAD_DIR, `.health-${randomUUID()}`);
      await fs.writeFile(probePath, "ok");
      await fs.unlink(probePath);
    },
  });

  return NextResponse.json(health, { status: health.ok ? 200 : 503 });
}

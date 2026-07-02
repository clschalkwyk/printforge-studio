import { readFileSync } from "node:fs";
import path from "node:path";

loadDatabaseUrlFromDotEnv();

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Retry failed");
    process.exitCode = 1;
  });

async function main() {
  const [{ prisma }, { buildGenerationRetryInput }, { runGeneration }, { ensureUploadDirs }] =
    await Promise.all([
      import("@/lib/db"),
      import("@/lib/generation-retry"),
      import("@/lib/generation-runner"),
      import("@/lib/storage"),
    ]);

  await ensureUploadDirs();

  const staleMinutes = Number(process.env.STUCK_GENERATION_MINUTES ?? 30);
  const limit = Number(process.env.STUCK_GENERATION_LIMIT ?? 10);
  const staleBefore = new Date(Date.now() - staleMinutes * 60_000);
  const generations = await prisma.generation.findMany({
    where: {
      status: "running",
      updatedAt: { lt: staleBefore },
    },
    include: { design: true, model: true },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });

  if (generations.length === 0) {
    console.log("No stale running generations.");
    return;
  }

  for (const generation of generations) {
    try {
      console.log(`Retrying generation ${generation.id}`);
      await prisma.generation.update({
        where: { id: generation.id },
        data: { error: null },
      });
      await runGeneration(buildGenerationRetryInput(generation));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Generation retry failed";
      await prisma.generation.update({
        where: { id: generation.id },
        data: { status: "failed", error: message },
      });
      console.error(`Generation ${generation.id} retry failed: ${message}`);
    }
  }

  await prisma.$disconnect();
}

function loadDatabaseUrlFromDotEnv() {
  if (process.env.DATABASE_URL) return;

  try {
    const env = readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const match = env.match(/^DATABASE_URL=(.*)$/m);
    if (!match) return;
    process.env.DATABASE_URL = match[1].trim().replace(/^["']|["']$/g, "");
  } catch {
    // Prisma will report the missing DATABASE_URL.
  }
}

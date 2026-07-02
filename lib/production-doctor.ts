import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { resolveSqliteDatabasePath } from "./backup";

type DoctorEnv = {
  NODE_ENV?: string;
  ADMIN_PASSWORD?: string;
  DATABASE_URL?: string;
  VERCEL?: string;
  NETLIFY?: string;
  AWS_LAMBDA_FUNCTION_NAME?: string;
};

export type ProductionDoctorFinding = {
  level: "error";
  message: string;
};

type StorageDoctorOptions = {
  env?: DoctorEnv;
  cwd?: string;
  probeDir?: (dir: string) => Promise<void>;
};

export function checkProductionConfig(
  env: DoctorEnv = process.env
): ProductionDoctorFinding[] {
  if (env.NODE_ENV !== "production") return [];

  const findings: ProductionDoctorFinding[] = [];

  if (!env.ADMIN_PASSWORD) {
    findings.push({
      level: "error",
      message: "ADMIN_PASSWORD is required in production.",
    });
  }

  if (!env.DATABASE_URL) {
    findings.push({
      level: "error",
      message: "DATABASE_URL is required.",
    });
  } else if (isDefaultDevDatabase(env.DATABASE_URL)) {
    findings.push({
      level: "error",
      message:
        "DATABASE_URL must not point at the default development database in production.",
    });
  }

  if (env.VERCEL || env.NETLIFY || env.AWS_LAMBDA_FUNCTION_NAME) {
    findings.push({
      level: "error",
      message:
        "Local SQLite/uploads are not durable on serverless platforms; deploy on a persistent host or add external storage first.",
    });
  }

  return findings;
}

function isDefaultDevDatabase(databaseUrl: string) {
  return /^file:(\.\/)?dev\.db$/i.test(databaseUrl);
}

export async function checkProductionStorage({
  env = process.env,
  cwd = process.cwd(),
  probeDir = defaultProbeDir,
}: StorageDoctorOptions = {}): Promise<ProductionDoctorFinding[]> {
  if (env.NODE_ENV !== "production" || !env.DATABASE_URL) return [];

  const findings: ProductionDoctorFinding[] = [];
  const databasePath = resolveSqliteDatabasePath(
    env.DATABASE_URL,
    path.join(cwd, "prisma")
  );
  const checks = [
    {
      dir: path.dirname(databasePath),
      message: `SQLite database directory is not writable: ${path.dirname(
        databasePath
      )}`,
    },
    {
      dir: path.join(cwd, "public", "uploads"),
      message: `Upload directory is not writable: ${path.join(
        cwd,
        "public",
        "uploads"
      )}`,
    },
  ];

  for (const check of checks) {
    try {
      await probeDir(check.dir);
    } catch {
      findings.push({ level: "error", message: check.message });
    }
  }

  return findings;
}

async function defaultProbeDir(dir: string) {
  await mkdir(dir, { recursive: true });
  const probe = path.join(dir, `.doctor-${randomUUID()}`);
  await writeFile(probe, "ok");
  await unlink(probe);
}

export type RuntimeHealth = {
  ok: boolean;
  checks: {
    database: "ok" | "error";
    uploads: "ok" | "error";
  };
};

export async function checkRuntimeHealth(checks: {
  checkDatabase: () => Promise<void>;
  checkUploads: () => Promise<void>;
}): Promise<RuntimeHealth> {
  const [database, uploads] = await Promise.allSettled([
    checks.checkDatabase(),
    checks.checkUploads(),
  ]);

  return {
    ok: database.status === "fulfilled" && uploads.status === "fulfilled",
    checks: {
      database: database.status === "fulfilled" ? "ok" : "error",
      uploads: uploads.status === "fulfilled" ? "ok" : "error",
    },
  };
}

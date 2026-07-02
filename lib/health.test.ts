import assert from "node:assert/strict";
import test from "node:test";
import { checkRuntimeHealth } from "./health";

test("reports healthy when database and uploads checks pass", async () => {
  assert.deepEqual(
    await checkRuntimeHealth({
      checkDatabase: async () => {},
      checkUploads: async () => {},
    }),
    {
      ok: true,
      checks: { database: "ok", uploads: "ok" },
    }
  );
});

test("reports database failure without leaking error details", async () => {
  assert.deepEqual(
    await checkRuntimeHealth({
      checkDatabase: async () => {
        throw new Error("secret db path");
      },
      checkUploads: async () => {},
    }),
    {
      ok: false,
      checks: { database: "error", uploads: "ok" },
    }
  );
});

test("reports upload failure while still checking database", async () => {
  let checkedDatabase = false;

  assert.deepEqual(
    await checkRuntimeHealth({
      checkDatabase: async () => {
        checkedDatabase = true;
      },
      checkUploads: async () => {
        throw new Error("permission denied");
      },
    }),
    {
      ok: false,
      checks: { database: "ok", uploads: "error" },
    }
  );
  assert.equal(checkedDatabase, true);
});

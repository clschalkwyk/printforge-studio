import assert from "node:assert/strict";
import test from "node:test";
import { checkBasicAuth } from "./basic-auth";

function headers(authorization?: string) {
  return new Headers(authorization ? { authorization } : {});
}

function basic(username: string, password: string) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

test("allows local development when no admin password is configured", () => {
  assert.deepEqual(
    checkBasicAuth(headers(), { NODE_ENV: "development" }),
    { ok: true }
  );
});

test("fails closed in production when no admin password is configured", () => {
  assert.deepEqual(
    checkBasicAuth(headers(), { NODE_ENV: "production" }),
    {
      ok: false,
      status: 503,
      body: "ADMIN_PASSWORD is required in production.",
    }
  );
});

test("requires basic auth when an admin password is configured", () => {
  assert.deepEqual(
    checkBasicAuth(headers(), {
      NODE_ENV: "development",
      ADMIN_PASSWORD: "secret",
    }),
    {
      ok: false,
      status: 401,
      body: "Authentication required.",
      headers: { "WWW-Authenticate": 'Basic realm="SkullStock"' },
    }
  );
});

test("rejects wrong credentials", () => {
  assert.equal(
    checkBasicAuth(headers(basic("admin", "wrong")), {
      NODE_ENV: "production",
      ADMIN_PASSWORD: "secret",
    }).ok,
    false
  );
});

test("accepts configured credentials", () => {
  assert.deepEqual(
    checkBasicAuth(headers(basic("owner", "secret")), {
      NODE_ENV: "production",
      ADMIN_USERNAME: "owner",
      ADMIN_PASSWORD: "secret",
    }),
    { ok: true }
  );
});

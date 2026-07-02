import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";

function withEnv(overrides: Record<string, string | undefined>, run: () => void | Promise<void>) {
  const previous = { ...process.env };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  return Promise.resolve(run()).finally(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in previous)) delete process.env[key];
    }
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });
}

function request(path: string) {
  return new NextRequest(`http://localhost${path}`);
}

test("allows health checks without auth even in production", async () => {
  await withEnv({ NODE_ENV: "production", ADMIN_PASSWORD: undefined }, async () => {
    const response = proxy(request("/api/health"));
    assert.equal(response.status, 200);
  });
});

test("allows health-prefixed paths without auth even in production", async () => {
  await withEnv({ NODE_ENV: "production", ADMIN_PASSWORD: undefined }, async () => {
    const response = proxy(request("/api/health/ready"));
    assert.equal(response.status, 200);
  });
});

test("protects non-health routes when auth is required", async () => {
  await withEnv({ NODE_ENV: "production", ADMIN_PASSWORD: undefined }, async () => {
    const response = proxy(request("/generate"));
    assert.equal(response.status, 503);
    assert.equal(await response.text(), "ADMIN_PASSWORD is required in production.");
  });
});

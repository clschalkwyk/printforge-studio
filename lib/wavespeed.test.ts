import assert from "node:assert/strict";
import test from "node:test";
import { PublicError } from "./public-error";

const originalFetch = globalThis.fetch;
const originalKey = process.env.WAVESPEED_API_KEY;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) {
    delete process.env.WAVESPEED_API_KEY;
  } else {
    process.env.WAVESPEED_API_KEY = originalKey;
  }
});

test("hides provider response bodies from image request errors", async () => {
  process.env.WAVESPEED_API_KEY = "test-key";
  globalThis.fetch = async () =>
    new Response("api-key=secret-provider-detail", { status: 429 });

  const { createImageJob } = await import("./wavespeed");

  await assert.rejects(
    () => createImageJob({ prompt: "portrait" }),
    (error) =>
      error instanceof PublicError &&
      error.message ===
        "Image generation service request failed with status 429." &&
      !error.message.includes("secret-provider-detail")
  );
});

test("derives deterministic seeds for identical image job payloads", async () => {
  process.env.WAVESPEED_API_KEY = "test-key";
  const payloads: unknown[] = [];
  globalThis.fetch = async (_url: string, init?: RequestInit) => {
    if (init?.body && typeof init.body === "string") {
      payloads.push(JSON.parse(init.body));
    }

    return new Response(
      JSON.stringify({
        data: {
          id: "seed-test",
          status: "created",
        },
      }),
      { status: 200 }
    );
  };

  const { createImageJob } = await import("./wavespeed");
  await createImageJob({ prompt: "tshirt", width: 768, height: 1024 });
  await createImageJob({ prompt: "tshirt", width: 768, height: 1024 });

  assert.equal(payloads.length, 2);
  const first = payloads[0] as { seed?: number };
  const second = payloads[1] as { seed?: number };
  assert.equal(typeof first.seed, "number");
  assert.equal(first.seed, second.seed);
});

test("uses explicit image seed when provided", async () => {
  process.env.WAVESPEED_API_KEY = "test-key";
  let body: unknown = null;
  globalThis.fetch = async (_url: string, init?: RequestInit) => {
    if (init?.body && typeof init.body === "string") {
      body = JSON.parse(init.body);
    }
    return new Response(
      JSON.stringify({
        data: {
          id: "seed-test",
          status: "created",
        },
      }),
      { status: 200 }
    );
  };

  const { createImageJob } = await import("./wavespeed");
  await createImageJob({ prompt: "tshirt", width: 768, height: 1024, seed: 12 });
  const parsed = body as { seed?: number };

  assert.equal(parsed.seed, 12);
});

test("derives deterministic seeds for identical video job payloads", async () => {
  process.env.WAVESPEED_API_KEY = "test-key";
  const payloads: unknown[] = [];
  globalThis.fetch = async (_url: string, init?: RequestInit) => {
    if (init?.body && typeof init.body === "string") {
      payloads.push(JSON.parse(init.body));
    }

    return new Response(
      JSON.stringify({
        data: {
          id: "seed-video-test",
          status: "created",
        },
      }),
      { status: 200 }
    );
  };

  const { createVideoJob } = await import("./wavespeed");
  await createVideoJob({ image: "data:image/png;base64,AAA", prompt: "spin" });
  await createVideoJob({ image: "data:image/png;base64,AAA", prompt: "spin" });

  assert.equal(payloads.length, 2);
  const first = payloads[0] as { seed?: number };
  const second = payloads[1] as { seed?: number };
  assert.equal(typeof first.seed, "number");
  assert.equal(first.seed, second.seed);
});

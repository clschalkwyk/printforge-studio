import assert from "node:assert/strict";
import test from "node:test";
import {
  maxRunningGenerations,
  generationCapacityExceeded,
  maxRunningGenerationStaleMinutes,
  generationStaleCutoffTimestamp,
} from "./generation-limits";

test("uses default when env value is missing", () => {
  assert.equal(
    maxRunningGenerations({}),
    3,
    "default cap should be used when no env value is provided"
  );
});

test("coerces invalid values to default", () => {
  assert.equal(
    maxRunningGenerations({ MAX_RUNNING_GENERATIONS: "abc" }),
    3
  );
  assert.equal(
    maxRunningGenerations({ MAX_RUNNING_GENERATIONS: "3.2" }),
    3
  );
});

test("clamps cap to safe boundaries", () => {
  assert.equal(maxRunningGenerations({ MAX_RUNNING_GENERATIONS: "0" }), 1);
  assert.equal(maxRunningGenerations({ MAX_RUNNING_GENERATIONS: "999" }), 50);
});

test("returns a usable limit for valid values", () => {
  assert.equal(maxRunningGenerations({ MAX_RUNNING_GENERATIONS: "7" }), 7);
});

test("trims whitespace in env values", () => {
  assert.equal(maxRunningGenerations({ MAX_RUNNING_GENERATIONS: " 6 " }), 6);
});

test("detects capacity breaches", () => {
  assert.equal(generationCapacityExceeded(2, { MAX_RUNNING_GENERATIONS: "2" }), true);
  assert.equal(generationCapacityExceeded(1, { MAX_RUNNING_GENERATIONS: "2" }), false);
});

test("uses default stale minute window", () => {
  const minutes = maxRunningGenerationStaleMinutes({});
  assert.equal(minutes, 30);
});

test("clamps stale minute values", () => {
  assert.equal(
    maxRunningGenerationStaleMinutes({ STUCK_GENERATION_MINUTES: "0" }),
    1
  );
  assert.equal(
    maxRunningGenerationStaleMinutes({ STUCK_GENERATION_MINUTES: "2000" }),
    1440
  );
});

test("computes cutoff from a stable timestamp", () => {
  const fixedNow = new Date("2026-07-02T12:00:00.000Z");
  const cutoff = generationStaleCutoffTimestamp(
    { STUCK_GENERATION_MINUTES: "30" },
    fixedNow
  ).getTime();
  assert.equal(cutoff, fixedNow.getTime() - 30 * 60_000);
});

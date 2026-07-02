import assert from "node:assert/strict";
import test from "node:test";
import { publicErrorMessage, PublicError } from "./public-error";

test("returns public error messages and hides unknown internals", () => {
  assert.equal(
    publicErrorMessage(
      new PublicError("Image generation service failed with status 429."),
      "Fallback"
    ),
    "Image generation service failed with status 429."
  );
  assert.equal(
    publicErrorMessage(new Error("secret token abc123"), "Fallback"),
    "Fallback"
  );
});

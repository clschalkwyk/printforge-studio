import assert from "node:assert/strict";
import test from "node:test";
import {
  optionalFormStringField,
  optionalStringField,
  requiredFormStringField,
  requiredStringField,
  requireJsonObject,
} from "./request-fields";

test("accepts plain JSON objects", () => {
  assert.deepEqual(requireJsonObject({ name: "Skull" }), {
    ok: true,
    value: { name: "Skull" },
  });
});

test("rejects non-object JSON bodies", () => {
  assert.deepEqual(requireJsonObject(null), {
    ok: false,
    error: "Request body must be a JSON object",
  });
  assert.deepEqual(requireJsonObject([]), {
    ok: false,
    error: "Request body must be a JSON object",
  });
});

test("requires a string field", () => {
  const body = { designId: "design-1" };

  assert.deepEqual(requiredStringField(body, "designId"), {
    ok: true,
    value: "design-1",
  });
  assert.deepEqual(requiredStringField({}, "designId"), {
    ok: false,
    error: "designId is required",
  });
  assert.deepEqual(requiredStringField({ designId: 123 }, "designId"), {
    ok: false,
    error: "designId must be a string",
  });
  assert.deepEqual(requiredStringField({ designId: false }, "designId"), {
    ok: false,
    error: "designId must be a string",
  });
});

test("defaults an optional string field", () => {
  assert.deepEqual(optionalStringField({}, "aspectHint", "portrait"), {
    ok: true,
    value: "portrait",
  });
  assert.deepEqual(optionalStringField({ aspectHint: "square" }, "aspectHint"), {
    ok: true,
    value: "square",
  });
  assert.deepEqual(optionalStringField({ aspectHint: 123 }, "aspectHint"), {
    ok: false,
    error: "aspectHint must be a string",
  });
});

test("validates string fields from multipart form data", () => {
  const formData = new FormData();
  formData.set("name", "Skull Queen");
  formData.set("tags", new File(["x"], "tags.txt", { type: "text/plain" }));

  assert.deepEqual(requiredFormStringField(formData, "name"), {
    ok: true,
    value: "Skull Queen",
  });
  assert.deepEqual(requiredFormStringField(formData, "missing"), {
    ok: false,
    error: "missing is required",
  });
  assert.deepEqual(optionalFormStringField(formData, "color", "black"), {
    ok: true,
    value: "black",
  });
  assert.deepEqual(optionalFormStringField(formData, "tags"), {
    ok: false,
    error: "tags must be a string",
  });
});

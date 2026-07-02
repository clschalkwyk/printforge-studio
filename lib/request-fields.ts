type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function requireJsonObject(body: unknown): Result<Record<string, unknown>> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  return { ok: true, value: body as Record<string, unknown> };
}

export function requiredStringField(
  body: Record<string, unknown>,
  field: string
): Result<string> {
  const value = body[field];
  if (value === undefined || value === null || value === "") {
    return { ok: false, error: `${field} is required` };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `${field} must be a string` };
  }

  return { ok: true, value };
}

export function optionalStringField(
  body: Record<string, unknown>,
  field: string,
  fallback = ""
): Result<string> {
  const value = body[field];
  if (value === undefined || value === null || value === "") {
    return { ok: true, value: fallback };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `${field} must be a string` };
  }

  return { ok: true, value };
}

export function requiredFormStringField(
  formData: FormData,
  field: string
): Result<string> {
  return requiredStringField({ [field]: formData.get(field) }, field);
}

export function optionalFormStringField(
  formData: FormData,
  field: string,
  fallback = ""
): Result<string> {
  return optionalStringField({ [field]: formData.get(field) }, field, fallback);
}

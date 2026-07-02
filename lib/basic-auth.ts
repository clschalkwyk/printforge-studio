type AuthEnv = {
  NODE_ENV?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
};

type AuthDecision =
  | { ok: true }
  | {
      ok: false;
      status: 401 | 503;
      body: string;
      headers?: Record<string, string>;
    };

const REALM = "SkullStock";

export function checkBasicAuth(
  headers: Pick<Headers, "get">,
  env: AuthEnv = process.env
): AuthDecision {
  const password = env.ADMIN_PASSWORD ?? "";
  const authRequired = Boolean(password) || env.NODE_ENV === "production";

  if (!authRequired) return { ok: true };
  if (!password) {
    return {
      ok: false,
      status: 503,
      body: "ADMIN_PASSWORD is required in production.",
    };
  }

  const username = env.ADMIN_USERNAME || "admin";
  const credentials = parseBasicAuth(headers.get("authorization"));

  if (!credentials || credentials.username !== username || credentials.password !== password) {
    return {
      ok: false,
      status: 401,
      body: "Authentication required.",
      headers: { "WWW-Authenticate": `Basic realm="${REALM}"` },
    };
  }

  return { ok: true };
}

function parseBasicAuth(header: string | null) {
  if (!header?.startsWith("Basic ")) return null;

  try {
    const decoded = atob(header.slice("Basic ".length));
    const separator = decoded.indexOf(":");
    if (separator < 0) return null;
    return {
      username: decoded.slice(0, separator),
      password: decoded.slice(separator + 1),
    };
  } catch {
    return null;
  }
}

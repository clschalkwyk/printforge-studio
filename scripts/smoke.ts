import assert from "node:assert/strict";

const baseUrl = new URL(
  process.env.SMOKE_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
).toString().replace(/\/$/, "");

const expectProtectedRouteAuth = process.env.SMOKE_REQUIRE_AUTH !== "false";
const failures: string[] = [];

type EndpointExpectation = {
  path: string;
  assertResponse: (response: Response, body?: string) => void | Promise<void>;
};

const endpointExpectations: EndpointExpectation[] = [
  {
    path: "/api/health",
    assertResponse: async (response) => {
      assert.equal(response.status, 200);
      const health = await response.json();
      assert.equal(health.ok, true);
      assert.ok(typeof health.checks?.database === "string");
      assert.ok(typeof health.checks?.uploads === "string");
    },
  },
  {
    path: "/api/health/ready",
    assertResponse: (response) => assert.equal(response.status, 200),
  },
];

if (expectProtectedRouteAuth) {
  endpointExpectations.push({
    path: "/generate",
    assertResponse: (response) => {
      assert.notEqual(response.status, 200);
    },
  });
}

async function checkEndpoint({ path, assertResponse }: EndpointExpectation) {
  const response = await fetch(`${baseUrl}${path}`);
  const body = await response.text();
  await assertResponse(response, body);
  console.log(`[ok] ${path} -> ${response.status}`);
}

async function main() {
  for (const expectation of endpointExpectations) {
    try {
      await checkEndpoint(expectation);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${expectation.path}: ${message}`);
      console.error(`[fail] ${expectation.path} -> ${message}`);
    }
  }

  if (expectationsRequireAuth() && !isProductionAuthFailureExpected()) {
    failures.push(
      "SMOKE_REQUIRE_AUTH is enabled, but the app is not returning auth-like failures for protected routes."
    );
  }

  if (failures.length > 0) {
    console.error(`Smoke check failed (${failures.length} check(s))`);
    process.exitCode = 1;
  } else {
    console.log("Smoke check passed.");
  }
}

function isProductionAuthFailureExpected() {
  return expectProtectedRouteAuth;
}

function expectationsRequireAuth() {
  return endpointExpectations.some(({ path }) => path === "/generate");
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Smoke check failed unexpectedly"
  );
  process.exitCode = 1;
});

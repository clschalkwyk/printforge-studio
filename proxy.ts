import { NextResponse, type NextRequest } from "next/server";
import { checkBasicAuth } from "@/lib/basic-auth";

const bypassedPrefixes = ["/api/health"];

/**
 * Next.js proxy (this project uses proxy.ts naming convention).
 * Enforces optional Basic Auth in production or when ADMIN_PASSWORD is set.
 * Health checks are always bypassed.
 */
export function proxy(request: NextRequest) {
  // ponytail: health checks are allowed by contract; allow "/api/health*" for common monitoring clients.
  if (bypassedPrefixes.some((prefix) =>
    request.nextUrl.pathname === prefix || request.nextUrl.pathname.startsWith(`${prefix}/`)
  )) {
    return NextResponse.next();
  }

  const decision = checkBasicAuth(request.headers);
  if (decision.ok) return NextResponse.next();

  return new NextResponse(decision.body, {
    status: decision.status,
    headers: decision.headers,
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};

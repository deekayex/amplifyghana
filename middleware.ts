import { NextRequest, NextResponse } from "next/server";

// TEMPORARY DIAGNOSTIC - headers() inside a Server Component always reports
// user-agent as "Google" in production, which breaks bot detection for
// article-page metadata. Checking whether middleware sees the real header
// instead, since it runs closer to the raw incoming request.
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set("x-debug-real-ua", request.headers.get("user-agent") || "<none>");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

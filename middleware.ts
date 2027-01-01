import { NextRequest, NextResponse } from "next/server";

// TEMPORARY DIAGNOSTIC - headers() inside a Server Component always reports
// user-agent as "Google" in production, and a custom response header set
// here doesn't survive either. Checking whether middleware's own read of the
// incoming request UA is trustworthy, by round-tripping it through a query
// param instead (query strings have to survive correctly or routing breaks).
export function middleware(request: NextRequest) {
  const ua = request.headers.get("user-agent") || "<none>";
  const url = request.nextUrl.clone();
  url.searchParams.set("__debug_mw_ua", ua);
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/:category/:articleId"],
};

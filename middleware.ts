import { NextRequest, NextResponse } from "next/server";
import { CANONICAL_SITE_URL } from "./lib/site-url";

const CANONICAL_HOST = new URL(CANONICAL_SITE_URL).hostname;

export function middleware(request: NextRequest) {
  if (process.env.VERCEL_ENV !== "production" || request.nextUrl.hostname === CANONICAL_HOST) {
    return NextResponse.next();
  }

  const canonicalUrl = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, CANONICAL_SITE_URL);
  return NextResponse.redirect(canonicalUrl, 308);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

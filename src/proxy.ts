import { auth } from "@/auth";
import { NextResponse } from "next/server";

const authProxy = auth((req) => {
  const { pathname } = req.nextUrl;
  const isAuthenticated = !!req.auth;

  if (pathname === "/signin") {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    return NextResponse.redirect(new URL("/signin", req.url));
  }

  return NextResponse.next();
});

export default authProxy;

export const config = {
  matcher: [
    "/((?!api/auth|api/v1/bot|api/v1/telemetry|api/v1/cron|_next/static|_next/image|favicon.ico|images).*)",
  ],
};

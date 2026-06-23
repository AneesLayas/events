import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const AUTH_SECRET = process.env.AUTH_SECRET;

// Routes that require authentication
const protectedRoutes = ["/dashboard", "/scan"];
// API routes that require authentication
const protectedApiRoutes = ["/api/checkin"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Webhook and health endpoints are public
  if (
    pathname.startsWith("/api/webhooks") ||
    pathname.startsWith("/api/health")
  ) {
    return NextResponse.next();
  }

  const needsAuth =
    protectedRoutes.some((route) => pathname.startsWith(route)) ||
    protectedApiRoutes.some((route) => pathname.startsWith(route));

  // Read the JWT from the cookie directly — no database call needed
  const token = await getToken({
    req: request,
    secret: AUTH_SECRET,
    salt: "__Secure-authjs.session-token",
    cookieName: "__Secure-authjs.session-token",
  });

  if (needsAuth) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Redirect logged-in users away from login
  if (pathname === "/login" && token) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

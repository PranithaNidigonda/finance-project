
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/jwt";

const PUBLIC_PAGES = ["/login", "/register"];

// Only these API routes are accessible without a valid session.
const PUBLIC_API = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
];

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const claims = token ? await verifySessionToken(token) : null;

  if (pathname.startsWith("/api/")) {
    if (PUBLIC_API.includes(pathname) || claims) {
      return NextResponse.next();
    }

    return NextResponse.json(
      { error: { message: "Log in to continue." } },
      { status: 401 }
    );
  }

  if (PUBLIC_PAGES.includes(pathname)) {
    return NextResponse.next();
  }

  if (!claims) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

// Runs before page requests (Next.js 16 "proxy", formerly middleware).
// Sends logged-out visitors to /login and keeps each role inside its own area.
// This is only a convenience redirect: every API route checks the role again.
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifyToken } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const user = await verifyToken(req.cookies.get(COOKIE)?.value);
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url));

  if (pathname === "/" || pathname === "/login") {
    if (user) return go(`/${user.role}`);
    return pathname === "/" ? go("/login") : NextResponse.next();
  }

  if (!user) return go("/login");
  const area = pathname.split("/")[1]; // admin | instructor | student
  if (area !== user.role) return go(`/${user.role}`);
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/admin/:path*", "/instructor/:path*", "/student/:path*"],
};

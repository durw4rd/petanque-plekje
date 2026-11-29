import { NextResponse, type NextRequest } from "next/server";

/**
 * Gives every visitor a stable anonymous key (`pk_anon`), so LaunchDarkly targeting and
 * percentage rollouts stay consistent for people who haven't signed in.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has("pk_anon")) return NextResponse.next();
  const id = crypto.randomUUID();
  // Make the cookie visible to this request's flag evaluation as well.
  request.cookies.set("pk_anon", id);
  const response = NextResponse.next({ request });
  response.cookies.set("pk_anon", id, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export const config = {
  // Pages only: skip API routes, Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|vendor|icons|brand|__dev|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|opengraph-image|.*\\.(?:png|jpg|svg|webp|mjs)$).*)"],
};

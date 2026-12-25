import { NextResponse, type NextRequest } from "next/server";
import { isBlocked } from "@/features/legal";

export function proxy(request: NextRequest) {
  const country = request.headers.get("x-vercel-ip-country");
  const region = request.headers.get("x-vercel-ip-country-region");
  if (!isBlocked(country, region)) {
    return NextResponse.next();
  }
  return NextResponse.rewrite(new URL("/unavailable", request.url), { status: 451 });
}

export const config = {
  matcher: ["/desk", "/desk/:path*"],
};

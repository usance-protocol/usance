import type { MetadataRoute } from "next";
import { serverEnv } from "@/config/env";

export default function robots(): MetadataRoute.Robots {
  const site = serverEnv().USANCE_SITE_URL;
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/accounts/", "/desk"] },
    sitemap: new URL("/sitemap.xml", site).toString(),
  };
}

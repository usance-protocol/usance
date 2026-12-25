import type { MetadataRoute } from "next";
import { serverEnv } from "@/config/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const site = serverEnv().USANCE_SITE_URL;
  return ["/", "/how-it-works", "/whitepaper", "/status", "/terms", "/privacy"].map((path) => ({
    url: new URL(path, site).toString(),
  }));
}

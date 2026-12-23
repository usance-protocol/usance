import type { MetadataRoute } from "next";
import { serverEnv } from "@/config/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const site = serverEnv().USANCE_SITE_URL;
  return [{ url: new URL("/status", site).toString() }];
}

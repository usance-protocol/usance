import type { MetadataRoute } from "next";
import { serverEnv } from "@/config/env";
import { TESTNET } from "@/config/testnet";
import { auctionIds } from "@/features/record/server";

const PAGES = [
  "/",
  "/how-it-works",
  "/institutions",
  "/auctions",
  "/rates",
  "/liquidations",
  "/security",
  "/live",
  "/brand",
  "/whitepaper",
  "/terms",
  "/privacy",
  "/legal/risks",
];

async function auctionPaths(): Promise<string[]> {
  try {
    return (await auctionIds()).map((id) => `/auctions/${id}`);
  } catch (error) {
    console.error("the sitemap could not list auctions from the history API", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = serverEnv().USANCE_SITE_URL;
  const paths = [
    ...PAGES,
    ...TESTNET.terms.map((termDays) => `/rates/${termDays}`),
    ...(await auctionPaths()),
  ];
  return paths.map((path) => ({ url: new URL(path, site).toString() }));
}

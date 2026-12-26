import type { Metadata } from "next";
import { serverEnv } from "@/config/env";
import { BrandHero, Logos, Palette, Rules } from "@/features/brand";
import { PageJsonLd } from "@/features/landing";

export const metadata: Metadata = {
  title: "Brand kit",
  description:
    "The Usance mark, lockup and wordmark as SVG in six colourways, the colours and typefaces, and the rules for using them.",
  alternates: { canonical: "/brand" },
};

export default function BrandPage() {
  return (
    <>
      <PageJsonLd site={serverEnv().USANCE_SITE_URL} path="/brand" name="Brand kit" />
      <BrandHero />
      <Logos />
      <Palette />
      <Rules />
    </>
  );
}

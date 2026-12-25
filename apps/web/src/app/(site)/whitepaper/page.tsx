import type { Metadata } from "next";
import { Whitepaper, whitepaperPage } from "@/features/docs";

export function generateMetadata(): Metadata {
  const page = whitepaperPage();
  return {
    title: "Whitepaper",
    description: page.data.description,
    alternates: { canonical: "/whitepaper" },
  };
}

export default function WhitepaperPage() {
  return <Whitepaper />;
}

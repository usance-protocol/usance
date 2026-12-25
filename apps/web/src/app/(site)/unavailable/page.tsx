import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Not available in your region",
  robots: { index: false },
};

export default function UnavailablePage() {
  return (
    <Container className="flex flex-col gap-6 pt-20 pb-28 md:pt-28">
      <h1 className="stretch-118 max-w-3xl text-display">Not available in your region.</h1>
      <p className="max-w-2xl text-[1.1875rem] text-ink-2">
        The app is not offered where your connection appears to be, because that region is under
        comprehensive sanctions. The rest of this site stays open to read.
      </p>
      <Link className="w-fit text-link underline-offset-4 hover:underline" href="/terms">
        Read the Terms of Use
      </Link>
    </Container>
  );
}

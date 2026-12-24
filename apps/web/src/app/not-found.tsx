import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Mark } from "@/components/ui/Mark";

export default function NotFound() {
  return (
    <main id="main">
      <Container className="flex flex-col items-start gap-8 py-32">
        <Mark className="size-16 text-ink" />
        <h1 className="stretch-118 text-display">
          Not found. <span className="text-ink-2">No term here.</span>
        </h1>
        <Link
          href="/status"
          className="inline-flex h-11 items-center bg-accent px-5 text-small font-semibold text-on-accent"
        >
          Go to status
        </Link>
      </Container>
    </main>
  );
}

import { Container } from "@/components/ui/Container";
import { Mark } from "@/components/ui/Mark";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main id="main">
      <Container className="flex flex-col items-start gap-8 py-32">
        <Mark className="size-16 text-ink" />
        <h1 className="stretch-118 text-display">
          Not found. <span className="text-ink-2">No term here.</span>
        </h1>
        <ButtonLink href="/live" size="md" arrow>
          See what is live
        </ButtonLink>
      </Container>
    </main>
  );
}

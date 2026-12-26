import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { LEGAL_UPDATED, type LegalDocument } from "./content";

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <Container className="flex flex-col gap-14 pt-20 pb-28 md:pt-28">
      <header className="flex max-w-3xl flex-col gap-6">
        <p className="mono-87 inline-flex w-fit items-center border border-rule px-3 py-1.5 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
          Draft, not yet reviewed by counsel
        </p>
        <h1 className="stretch-118 text-display">{document.title}</h1>
        <p className="max-w-2xl text-[1.1875rem] text-ink-2">{document.intro}</p>
        <p className="text-small text-ink-2">Last updated {LEGAL_UPDATED}</p>
      </header>
      <div className="flex max-w-3xl flex-col gap-12">
        {document.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-4 border-t border-rule pt-8">
            <h2 className="stretch-108 text-h3">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="leading-[1.7] text-ink-2">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
      <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2 text-small">
        <Link className="text-link underline-offset-4 hover:underline" href="/terms">
          Terms of Use
        </Link>
        <Link className="text-link underline-offset-4 hover:underline" href="/privacy">
          Privacy Notice
        </Link>
        <Link className="text-link underline-offset-4 hover:underline" href="/legal/risks">
          Risk Statement
        </Link>
      </nav>
    </Container>
  );
}

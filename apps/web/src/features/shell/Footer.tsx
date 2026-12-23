import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Lockup } from "@/components/ui/Lockup";

const FILMS = [
  { href: "https://youtu.be/qqXx-rpBMJA", label: "How Usance works" },
  { href: "https://youtu.be/YUA5L8NwBkI", label: "Usance under the hood" },
] as const;

const COLUMNS = [
  {
    title: "Protocol",
    links: [{ href: "/status", label: "Contracts and status", external: false }],
  },
  { title: "Films", links: FILMS.map((film) => ({ ...film, external: true })) },
  {
    title: "Code",
    links: [{ href: "https://github.com/usance-protocol/usance", label: "GitHub", external: true }],
  },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto bg-band text-band-ink">
      <Container className="grid gap-16 py-20 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          <Lockup className="h-10 w-auto self-start text-band-ink" />
          <p className="stretch-108 text-h3 font-semibold tracking-[-0.01em]">
            Fixed rate. <span className="text-band-ink-2">Fixed term.</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {COLUMNS.map((column) => (
            <div key={column.title} className="flex flex-col gap-4">
              <p className="mono-87 font-mono text-label tracking-[0.08em] text-band-ink-2 uppercase">
                {column.title}
              </p>
              <ul className="flex flex-col gap-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        rel="noreferrer"
                        target="_blank"
                        className="text-small hover:text-band-link"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className="text-small hover:text-band-link">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
      <div className="border-t border-band-raised">
        <Container className="flex flex-col gap-3 py-6 text-small text-band-ink-2 md:flex-row md:justify-between">
          <p>
            Usance runs on Stellar Testnet. It is not audited, and nothing on Testnet uses real
            funds.
          </p>
          <p>Open source under Apache 2.0.</p>
        </Container>
      </div>
    </footer>
  );
}

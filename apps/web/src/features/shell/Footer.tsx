import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BrandIcon, type Brand } from "@/components/ui/BrandIcon";
import { Container } from "@/components/ui/Container";
import { Lockup } from "@/components/ui/Lockup";
import { NAV_WITH_INSTITUTIONS } from "./nav";

const SOCIAL: { brand: Brand; href: string; label: string }[] = [
  { brand: "github", href: "https://github.com/usance-protocol/usance", label: "GitHub" },
  { brand: "youtube", href: "https://youtu.be/YZh8cNmQJ3A", label: "YouTube" },
];

export function Footer() {
  return (
    <footer className="relative mt-auto overflow-hidden bg-[#0d0e13] text-stone">
      <Container className="grid grid-cols-1 gap-16 pt-24 pb-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-8">
          <Lockup className="h-9 w-auto self-start text-stone" />
          <p className="max-w-[22rem] text-stone/60">
            Fixed-rate repo auctions on Stellar. One rate for everyone matched, fixed until
            maturity.
          </p>
          <div className="flex items-center gap-2">
            {SOCIAL.map((item) => (
              <a
                key={item.brand}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                aria-label={item.label}
                className="grid size-11 place-items-center border border-white/12 text-stone/70 transition-colors hover:border-white/40 hover:text-stone"
              >
                <BrandIcon brand={item.brand} className="size-[18px]" />
              </a>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
          {NAV_WITH_INSTITUTIONS.map((group) => (
            <div key={group.label} className="flex flex-col gap-5">
              <p className="mono-87 font-mono text-label tracking-[0.1em] text-stone/45 uppercase">
                {group.label}
              </p>
              <ul className="flex flex-col gap-3.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      target={link.external ? "_blank" : undefined}
                      rel={link.external ? "noreferrer" : undefined}
                      className="group inline-flex items-center gap-1.5 text-[0.9375rem] text-stone/80 transition-colors hover:text-white"
                    >
                      {link.label}
                      {link.external ? (
                        <ArrowUpRight
                          className="size-3.5 opacity-50 group-hover:opacity-100"
                          strokeLinecap="square"
                          strokeLinejoin="miter"
                        />
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
      <Container className="flex flex-col gap-3 border-t border-white/10 py-6 text-small text-stone/45 md:flex-row md:justify-between">
        <p>
          Usance runs on Stellar Testnet. It is not audited, and nothing on Testnet uses real funds.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            href="/terms"
            className="inline-flex min-h-11 items-center transition-colors hover:text-stone"
          >
            Terms of Use (draft)
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center transition-colors hover:text-stone"
          >
            Privacy Notice (draft)
          </Link>
          <Link
            href="/legal/risks"
            className="inline-flex min-h-11 items-center transition-colors hover:text-stone"
          >
            Risk Statement (draft)
          </Link>
          <p>Open source under Apache 2.0</p>
        </div>
      </Container>
      <div
        aria-hidden="true"
        className="pointer-events-none select-none px-[1vw] pb-[1vw] leading-none"
      >
        <Lockup className="h-auto w-full text-white/[0.06]" title="" />
      </div>
    </footer>
  );
}

"use client";

import { ArrowRight } from "lucide-react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Lockup } from "@/components/ui/Lockup";
import { MobileNav } from "./MobileNav";
import { DesktopNav } from "./DesktopNav";
import { ThemeToggle } from "./ThemeToggle";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-ground">
      <Container className="flex h-[72px] items-center gap-6">
        <Link href="/" aria-label="Usance home" className="shrink-0 text-ink">
          <Lockup className="h-[26px] w-auto" />
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center gap-2.5">
          <a
            href="https://github.com/usance-protocol/usance"
            target="_blank"
            rel="noreferrer"
            aria-label="Usance on GitHub"
            className="hidden size-10 place-items-center border border-rule-strong/60 text-ink-2 transition-colors hover:text-ink md:grid"
          >
            <BrandIcon brand="github" className="size-4" />
          </a>
          <span className="hidden md:block">
            <ThemeToggle />
          </span>
          <Link
            href="/desk"
            className="group hidden h-10 items-center gap-2 bg-ink pr-3 pl-4 text-[0.875rem] font-semibold text-ground sm:inline-flex"
          >
            Launch app
            <ArrowRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              {...icon}
            />
          </Link>
          <MobileNav />
        </div>
      </Container>
    </header>
  );
}

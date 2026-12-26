"use client";

import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Lockup } from "@/components/ui/Lockup";
import { MobileNav } from "./MobileNav";
import { DesktopNav } from "./DesktopNav";
import { ThemeToggle } from "./ThemeToggle";
import { ButtonLink } from "@/components/ui/Button";

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-ground">
      <Container className="flex h-[72px] items-center gap-6">
        <Link href="/" aria-label="Usance home" className="shrink-0 text-ink">
          <Lockup className="h-[26px] w-auto" />
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center gap-2.5">
          <span className="hidden md:block">
            <ThemeToggle />
          </span>
          <ButtonLink href="/desk" tone="ink" size="sm" arrow className="max-sm:hidden">
            Launch app
          </ButtonLink>
          <MobileNav />
        </div>
      </Container>
    </header>
  );
}

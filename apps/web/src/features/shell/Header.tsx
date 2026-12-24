"use client";

import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { Lockup } from "@/components/ui/Lockup";
import { MobileNav } from "./MobileNav";
import { NAV } from "./nav";
import { NavFeatureCard } from "./NavFeatureCard";
import { NavGlyph } from "./NavGlyph";
import { ThemeToggle } from "./ThemeToggle";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

function Menu({ group }: { group: (typeof NAV)[number] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (
        event instanceof PointerEvent &&
        event.target instanceof Node &&
        root.current?.contains(event.target)
      )
        return;
      setOpen(false);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("pointerdown", close);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={`flex h-10 items-center gap-1.5 px-3 text-[0.9375rem] font-medium transition-colors text-ink hover:text-link`}
      >
        {group.label}
        <ChevronDown
          className={`size-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          {...icon}
        />
      </button>
      <div
        id={id}
        className={`absolute top-full left-0 pt-3 transition-[opacity,transform] duration-200 ${open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"}`}
      >
        <div className="grid w-[40rem] grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2 border border-rule bg-raised p-2 shadow-[0_32px_64px_-32px_rgb(0_0_0/0.4)]">
          <ul className="flex flex-col">
            {group.links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noreferrer" : undefined}
                  onClick={() => setOpen(false)}
                  className="group flex items-start gap-3.5 p-3 transition-colors hover:bg-sunken"
                >
                  <span className="grid size-9 shrink-0 place-items-center border border-rule text-ink-2 transition-colors group-hover:border-cobalt group-hover:bg-cobalt group-hover:text-white">
                    <NavGlyph icon={link.icon} className="size-4" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 font-semibold text-ink">
                      {link.label}
                      {link.external ? (
                        <ArrowUpRight className="size-3.5 text-ink-3" {...icon} />
                      ) : null}
                    </span>
                    <span className="text-small text-ink-2">{link.note}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <NavFeatureCard feature={group.feature} onNavigate={() => setOpen(false)} />
        </div>
      </div>
    </div>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-ground">
      <Container className="flex h-[72px] items-center gap-6">
        <Link href="/" aria-label="Usance home" className="shrink-0 text-ink">
          <Lockup className="h-[26px] w-auto" />
        </Link>
        <nav aria-label="Main" className="ml-6 hidden items-center lg:flex">
          {NAV.map((group) => (
            <Menu key={group.label} group={group} />
          ))}
        </nav>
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

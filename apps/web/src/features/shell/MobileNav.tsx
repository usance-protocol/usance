"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { NAV } from "./nav";
import { NavGlyph } from "./NavGlyph";
import { ThemeToggle } from "./ThemeToggle";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(72);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => {
          setTop(document.querySelector("header")?.getBoundingClientRect().bottom ?? 72);
          setOpen((value) => !value);
        }}
        className="grid size-10 place-items-center border border-rule-strong/60 text-ink"
      >
        {open ? <X className="size-4" {...icon} /> : <Menu className="size-4" {...icon} />}
      </button>
      {open ? (
        <div
          id={panelId}
          style={{ top }}
          data-lenis-prevent
          className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain bg-ground px-5 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-ink"
        >
          <nav aria-label="Main" className="flex flex-col gap-8">
            {NAV.map((group) => (
              <div key={group.label} className="flex flex-col">
                <p className="mono-87 mb-2 font-mono text-label tracking-[0.1em] text-ink-2 uppercase">
                  {group.label}
                </p>
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noreferrer" : undefined}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between border-b border-rule py-4"
                  >
                    <span className="flex items-center gap-3">
                      <NavGlyph icon={link.icon} className="size-4 text-ink-2" />
                      <span className="text-[1.25rem] font-semibold tracking-[-0.01em]">
                        {link.label}
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 text-ink-3" {...icon} />
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <Link
            href="/desk"
            onClick={() => setOpen(false)}
            className="mt-8 flex h-13 items-center justify-center bg-cobalt font-semibold text-white"
          >
            Launch app
          </Link>
          <div className="mt-8 flex items-center justify-between">
            <ThemeToggle />
            <span className="text-small text-ink-2">Stellar Testnet · not audited</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

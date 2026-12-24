"use client";

import { ArrowRight, ArrowUpRight, Menu, X } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { NAV } from "./nav";
import { NavGlyph } from "./NavGlyph";
import { ThemeToggle } from "./ThemeToggle";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };
const EASE = [0.22, 1, 0.36, 1] as const;

function useMobileMenu() {
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(72);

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

  function toggle() {
    setTop(document.querySelector("header")?.getBoundingClientRect().bottom ?? 72);
    setOpen((value) => !value);
  }

  return { open, top, toggle, close: () => setOpen(false) };
}

function rise(order: number) {
  return {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, ease: EASE, delay: 0.04 + order * 0.035 },
  };
}

const ORDER = NAV.map((group, index) =>
  NAV.slice(0, index).reduce((total, previous) => total + previous.links.length + 1, 0)
);
const LAST = NAV.reduce((total, group) => total + group.links.length + 1, 0);

export function MobileNav() {
  const { open, top, toggle, close } = useMobileMenu();
  const panelId = useId();

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={toggle}
        className="grid size-10 place-items-center border border-rule-strong/60 text-ink"
      >
        {open ? <X className="size-4" {...icon} /> : <Menu className="size-4" {...icon} />}
      </button>
      {open ? (
        <MotionConfig reducedMotion="user">
          <motion.div
            id={panelId}
            style={{ top }}
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain bg-ground text-ink"
          >
            <div className="mx-auto flex min-h-full max-w-[40rem] flex-col px-5 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8">
              <nav aria-label="Main" className="flex flex-col gap-7">
                {NAV.map((group, groupIndex) => (
                  <div key={group.label} className="flex flex-col">
                    <motion.p
                      {...rise(ORDER[groupIndex] ?? 0)}
                      className="mono-87 mb-1 font-mono text-[11px] tracking-[0.12em] text-ink-3 uppercase"
                    >
                      {group.label}
                    </motion.p>
                    <ul className="flex flex-col">
                      {group.links.map((link, linkIndex) => (
                        <motion.li
                          key={link.href}
                          {...rise((ORDER[groupIndex] ?? 0) + linkIndex + 1)}
                        >
                          <Link
                            href={link.href}
                            target={link.external ? "_blank" : undefined}
                            rel={link.external ? "noreferrer" : undefined}
                            onClick={close}
                            className="group flex items-center gap-4 border-b border-rule py-3.5 active:bg-sunken"
                          >
                            <span className="grid size-10 shrink-0 place-items-center border border-rule bg-raised text-ink-2 transition-colors group-active:border-cobalt group-active:bg-cobalt group-active:text-white">
                              <NavGlyph icon={link.icon} className="size-[1.125rem]" />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className="text-[1.0625rem] font-semibold">{link.label}</span>
                              <span className="truncate text-small text-ink-2">{link.note}</span>
                            </span>
                            {link.external ? (
                              <ArrowUpRight className="size-4 shrink-0 text-ink-3" {...icon} />
                            ) : (
                              <ArrowRight className="size-4 shrink-0 text-ink-3" {...icon} />
                            )}
                          </Link>
                        </motion.li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
              <motion.div {...rise(LAST)} className="mt-auto flex flex-col gap-5 pt-9">
                <Link
                  href="/desk"
                  onClick={close}
                  className="flex h-13 items-center justify-center gap-2 bg-cobalt font-semibold text-white"
                >
                  Launch app
                  <ArrowRight className="size-4" {...icon} />
                </Link>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <ThemeToggle />
                  <span className="flex items-center gap-2 text-small text-ink-2">
                    <span aria-hidden="true" className="size-1.5 bg-cobalt" />
                    Stellar Testnet · not audited
                  </span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </MotionConfig>
      ) : null}
    </div>
  );
}

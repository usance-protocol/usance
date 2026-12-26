"use client";

import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useId, useState } from "react";
import { INSTITUTIONS, NAV, type NavGroup } from "./nav";
import { NavFeatureCard } from "./NavFeatureCard";
import { NavGlyph } from "./NavGlyph";
import { useHeight, useNavMenu } from "./useNavMenu";

const PANEL_WIDTH = 720;
const EASE = [0.22, 1, 0.36, 1] as const;
const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

const slide = {
  enter: (direction: number) => ({ x: direction * 48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction * -48, opacity: 0 }),
};

function GroupPanel({ group, onNavigate }: { group: NavGroup; onNavigate: () => void }) {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-[minmax(0,1fr)_15.5rem] gap-2 p-2">
        <ul className="flex flex-col" onPointerLeave={() => setHovered(null)}>
          {group.links.map((link, index) => (
            <li key={link.href}>
              <Link
                href={link.href}
                target={link.external ? "_blank" : undefined}
                rel={link.external ? "noreferrer" : undefined}
                onClick={onNavigate}
                onPointerEnter={() => setHovered(index)}
                onFocus={() => setHovered(index)}
                className="group relative flex items-center gap-4 px-3.5 py-3 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
              >
                {hovered === index ? (
                  <motion.span
                    layoutId={`nav-row-${group.label}`}
                    aria-hidden="true"
                    className="absolute inset-0 bg-sunken"
                    transition={{ duration: 0.28, ease: EASE }}
                  />
                ) : null}
                <span className="relative grid size-10 shrink-0 place-items-center border border-rule bg-ground text-ink-2 transition-colors duration-200 group-hover:border-cobalt group-hover:bg-cobalt group-hover:text-white group-focus-visible:border-cobalt group-focus-visible:bg-cobalt group-focus-visible:text-white">
                  <NavGlyph icon={link.icon} className="size-[1.125rem]" />
                </span>
                <span className="relative flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 text-[0.9375rem] font-semibold text-ink">
                    {link.label}
                    {link.external ? (
                      <ArrowUpRight className="size-3.5 text-ink-3" {...icon} />
                    ) : null}
                  </span>
                  <span className="text-small leading-snug text-ink-2">{link.note}</span>
                </span>
                {link.external ? null : (
                  <ArrowRight
                    aria-hidden="true"
                    className="relative size-4 shrink-0 -translate-x-1.5 text-cobalt opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                    {...icon}
                  />
                )}
              </Link>
            </li>
          ))}
        </ul>
        <NavFeatureCard feature={group.feature} onNavigate={onNavigate} />
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-rule px-5 py-3.5 text-small">
        <span className="flex items-center gap-2.5 text-ink-2">
          <span aria-hidden="true" className="relative flex size-1.5">
            <span className="absolute inset-0 animate-ping bg-cobalt opacity-60 motion-reduce:hidden" />
            <span className="relative size-1.5 bg-cobalt" />
          </span>
          {group.footer.text}
        </span>
        <Link
          href={group.footer.href}
          onClick={onNavigate}
          className="group flex items-center gap-1.5 font-semibold text-ink transition-colors hover:text-link"
        >
          {group.footer.label}
          <ArrowRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
            {...icon}
          />
        </Link>
      </div>
    </div>
  );
}

export function DesktopNav() {
  const {
    active,
    direction,
    attachRoot,
    attachTrigger,
    hover,
    toggle,
    close,
    leave,
    stay,
    enterFirstLink,
    blur,
  } = useNavMenu();
  const { ref: measureRef, height } = useHeight();
  const base = useId();
  const panelId = `${base}-panel`;
  const group = active === null ? null : NAV[active];

  return (
    <MotionConfig reducedMotion="user">
      <nav
        ref={attachRoot}
        aria-label="Main"
        onPointerEnter={stay}
        onPointerLeave={leave}
        onBlur={blur}
        className="relative ml-6 hidden md:block"
      >
        <ul className="flex items-center">
          {NAV.map((item, index) => {
            const open = active === index;
            return (
              <li key={item.label} className="relative">
                <button
                  ref={(node) => attachTrigger(index, node)}
                  type="button"
                  aria-expanded={open}
                  aria-controls={open ? panelId : undefined}
                  onPointerEnter={() => hover(index)}
                  onClick={() => toggle(index)}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowDown") return;
                    event.preventDefault();
                    enterFirstLink(index, panelId);
                  }}
                  className={`flex h-10 items-center gap-1.5 px-3 text-[0.9375rem] font-medium transition-colors ${open ? "text-link" : "text-ink hover:text-link"}`}
                >
                  {item.label}
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
                    {...icon}
                  />
                </button>
                {open ? (
                  <motion.span
                    layoutId="nav-indicator"
                    aria-hidden="true"
                    className="absolute inset-x-3 -bottom-[17px] h-0.5 bg-cobalt"
                    transition={{ duration: 0.35, ease: EASE }}
                  />
                ) : null}
              </li>
            );
          })}
          <li className="relative">
            <Suspense fallback={<InstitutionsLink here={false} onEnter={close} />}>
              <InstitutionsHere onEnter={close} />
            </Suspense>
          </li>
        </ul>
        <AnimatePresence>
          {group ? (
            <motion.div
              key="panel"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.16 } }}
              transition={{ duration: 0.32, ease: EASE }}
              className="absolute top-full left-0 pt-[17px]"
              style={{ width: PANEL_WIDTH }}
            >
              <motion.div
                id={panelId}
                role="region"
                aria-label={group.label}
                animate={{ height: height }}
                transition={{ duration: 0.32, ease: EASE }}
                className="relative overflow-hidden border border-rule bg-raised shadow-[0_1px_0_rgb(0_0_0/0.02),0_24px_48px_-24px_rgb(0_0_0/0.28),0_48px_96px_-48px_rgb(0_0_0/0.22)]"
              >
                <div ref={measureRef}>
                  <AnimatePresence initial={false} mode="popLayout" custom={direction}>
                    <motion.div
                      key={group.label}
                      custom={direction}
                      variants={slide}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.3, ease: EASE }}
                    >
                      <GroupPanel group={group} onNavigate={close} />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </nav>
    </MotionConfig>
  );
}

function InstitutionsLink({ here, onEnter }: { here: boolean; onEnter: () => void }) {
  return (
    <>
      <Link
        href={INSTITUTIONS.href}
        aria-current={here ? "page" : undefined}
        onPointerEnter={onEnter}
        className={`flex h-10 items-center px-3 text-[0.9375rem] font-medium transition-colors ${here ? "text-link" : "text-ink hover:text-link"}`}
      >
        {INSTITUTIONS.label}
      </Link>
      {here ? (
        <span aria-hidden="true" className="absolute inset-x-3 -bottom-[17px] h-0.5 bg-cobalt" />
      ) : null}
    </>
  );
}

function InstitutionsHere({ onEnter }: { onEnter: () => void }) {
  return <InstitutionsLink here={usePathname() === INSTITUTIONS.href} onEnter={onEnter} />;
}

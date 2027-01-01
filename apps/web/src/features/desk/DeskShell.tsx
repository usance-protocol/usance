"use client";

import {
  Activity,
  ArrowLeftRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Compass,
  Droplet,
  Gavel,
  HandCoins,
  Landmark,
  LayoutDashboard,
  LineChart,
  Menu,
  RadioTower,
  TrendingDown,
  Vault,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import { Lockup } from "@/components/ui/Lockup";
import { ThemeToggle } from "@/features/shell";
import { shortAddress } from "@/lib/format";
import { useResume } from "./tx/useResume";
import { ICON } from "./ui";
import { useDeskTour } from "./useDeskTour";
import { useDeskNotifications } from "./notify/useDeskNotifications";
import { useWallet } from "./wallet/useWallet";
import { WalletControl } from "./WalletControl";

interface NavLinkItem {
  href: string;
  label: string;
  Icon: typeof Activity;
  tour?: string;
  soon?: boolean;
}

const SECTIONS: { label: string; links: NavLinkItem[] }[] = [
  {
    label: "Overview",
    links: [
      { href: "/desk", label: "Positions", Icon: LayoutDashboard, tour: "nav-positions" },
      { href: "/desk/activity", label: "Activity", Icon: Activity },
    ],
  },
  {
    label: "Lend",
    links: [
      { href: "/desk/lend", label: "Lend USDC", Icon: HandCoins, tour: "nav-lend" },
      { href: "/desk/vault", label: "Lend vault", Icon: Vault, tour: "nav-vault" },
      { href: "/desk/bridge", label: "Bring USDC", Icon: ArrowLeftRight, soon: true },
    ],
  },
  {
    label: "Borrow",
    links: [{ href: "/desk/borrow", label: "Borrow USDC", Icon: Landmark, tour: "nav-borrow" }],
  },
  {
    label: "Market",
    links: [
      { href: "/desk/schedule", label: "Schedule", Icon: CalendarDays },
      { href: "/desk/market", label: "Market activity", Icon: RadioTower },
      { href: "/desk/history", label: "Auction history", Icon: Gavel },
      { href: "/desk/rates", label: "Term rates", Icon: LineChart },
      { href: "/desk/liquidations", label: "Liquidations", Icon: TrendingDown },
    ],
  },
];

const TITLES: [string, string][] = [
  ["/desk/lend/", "Lend in an auction"],
  ["/desk/lend", "Lend USDC"],
  ["/desk/borrow/", "Borrow in an auction"],
  ["/desk/borrow", "Borrow USDC"],
  ["/desk/schedule", "Schedule"],
  ["/desk/market", "Market activity"],
  ["/desk/history/", "Auction"],
  ["/desk/history", "Auction history"],
  ["/desk/rates", "Term rates"],
  ["/desk/liquidations", "Liquidations"],
  ["/desk/vault", "Lend vault"],
  ["/desk/bridge", "Bring USDC"],
  ["/desk/activity", "Activity"],
  ["/desk/loans/", "Manage a loan"],
  ["/desk/sales/", "Buy collateral"],
  ["/desk/testnet", "Testnet guide"],
  ["/desk", "Positions"],
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/desk") return pathname === "/desk" || pathname.startsWith("/desk/loans");
  if (href === "/desk/liquidations" && pathname.startsWith("/desk/sales/")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function titleOf(pathname: string): string {
  return TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "Desk";
}

const ROW =
  "flex h-10 items-center gap-3 px-3 text-[0.9375rem] text-ink-2 transition-colors hover:bg-raised hover:text-ink";

function NavItems({ pathname, onNavigate }: { pathname: string; onNavigate: () => void }) {
  return SECTIONS.map((section) => (
    <div key={section.label} className="flex flex-col gap-1">
      <p className="mono-87 px-3 pb-1 font-mono text-[10px] tracking-[0.16em] text-ink-2 uppercase">
        {section.label}
      </p>
      {section.links.map(({ href, label, Icon, tour, soon }) => {
        const on = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            data-tour={tour}
            aria-current={on ? "page" : undefined}
            className={`relative flex h-10 items-center gap-3 border px-3 text-[0.9375rem] transition-colors ${
              on
                ? "border-rule-strong bg-raised font-semibold text-ink"
                : "border-transparent text-ink-2 hover:bg-raised hover:text-ink"
            }`}
          >
            {on ? (
              <span
                aria-hidden="true"
                className="absolute inset-y-[-1px] left-[-1px] w-0.5 bg-cobalt"
              />
            ) : null}
            <Icon className={`size-4 ${on ? "text-link" : ""}`} {...ICON} />
            {label}
            {soon ? (
              <span className="mono-87 ml-auto border border-rule-strong px-1.5 py-px font-mono text-[10px] tracking-[0.08em] text-ink-2 uppercase">
                Soon
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  ));
}

function LiveNav({ onNavigate }: { onNavigate: () => void }) {
  return <NavItems pathname={usePathname()} onNavigate={onNavigate} />;
}

function LiveTitle() {
  return <>{titleOf(usePathname())}</>;
}

function TourLink({ onNavigate }: { onNavigate: () => void }) {
  const tour = useDeskTour();
  return (
    <button
      type="button"
      onClick={() => {
        onNavigate();
        tour.replay();
      }}
      className={`${ROW} w-full`}
    >
      <Compass className="size-4" {...ICON} /> Take the tour
    </button>
  );
}

function StartCard({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="relative mb-2 flex flex-col gap-2 border border-rule-strong bg-raised p-4">
      <span aria-hidden="true" className="absolute inset-x-[-1px] top-[-1px] h-0.5 bg-cobalt" />
      <span className="mono-87 font-mono text-[10px] tracking-[0.14em] text-ink-2 uppercase">
        Stellar Testnet
      </span>
      <p className="text-[0.9375rem] leading-snug font-semibold">New here? Get test funds first.</p>
      <p className="text-small leading-[1.5] text-ink-2">
        Free test XLM, USDC and the trustlines the Desk needs, in a few steps.
      </p>
      <Link
        href="/desk/testnet"
        onClick={onNavigate}
        className="mt-1 inline-flex h-9 items-center justify-center gap-2 bg-ink text-[0.875rem] font-medium text-ground transition-colors hover:bg-ink/85"
      >
        <Droplet className="size-4" {...ICON} /> Open the Testnet guide
      </Link>
    </div>
  );
}

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const wallet = useWallet();
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/45 lg:hidden"
        />
      ) : null}
      <aside
        aria-label="Desk menu"
        className={`fixed top-0 left-0 z-50 flex h-dvh w-[17rem] shrink-0 flex-col border-r border-rule bg-sunken transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:sticky lg:z-auto lg:translate-x-0 lg:border-r-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-rule px-5 lg:h-[72px]">
          <Link
            href="/desk"
            onClick={onClose}
            aria-label="Usance Desk home"
            className="flex items-center gap-2.5 text-ink"
          >
            <Lockup className="h-[20px] w-auto" />
            <span className="mono-87 border border-rule-strong px-1.5 py-0.5 font-mono text-[10px] tracking-[0.1em] text-ink-2 uppercase">
              Desk
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center border border-rule-strong text-ink-2 hover:text-ink lg:hidden"
          >
            <ArrowLeft className="size-4" {...ICON} />
            <span className="sr-only">Close menu</span>
          </button>
        </div>
        <nav
          aria-label="Desk"
          className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 pt-5 pb-4 [scrollbar-width:none]"
        >
          <Suspense fallback={<NavItems pathname="" onNavigate={onClose} />}>
            <LiveNav onNavigate={onClose} />
          </Suspense>
        </nav>
        <div className="flex shrink-0 flex-col gap-0.5 border-t border-rule p-3">
          {wallet.address === null ? <StartCard onNavigate={onClose} /> : null}
          <Link href="/desk/testnet" onClick={onClose} data-tour="nav-testnet" className={ROW}>
            <Droplet className="size-4" {...ICON} /> Testnet guide
          </Link>
          <Suspense fallback={null}>
            <TourLink onNavigate={onClose} />
          </Suspense>
          <Link href="/docs" onClick={onClose} className={ROW}>
            <BookOpen className="size-4" {...ICON} /> Documentation
            <ArrowUpRight aria-hidden="true" className="ml-auto size-3.5 opacity-60" {...ICON} />
          </Link>
          <Link href="/" onClick={onClose} className={ROW}>
            <ArrowLeft className="size-4" {...ICON} /> Back to the website
          </Link>
        </div>
      </aside>
    </>
  );
}

function Topbar({ menuOpen, onMenu }: { menuOpen: boolean; onMenu: () => void }) {
  const wallet = useWallet();
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-rule bg-ground/92 px-4 backdrop-blur-md sm:px-6 lg:h-[72px] lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-expanded={menuOpen}
          onClick={onMenu}
          className="grid size-10 shrink-0 place-items-center border border-rule-strong text-ink lg:hidden"
        >
          {menuOpen ? <X className="size-5" {...ICON} /> : <Menu className="size-5" {...ICON} />}
          <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        </button>
        <div className="flex min-w-0 flex-col">
          <p className="truncate text-[1rem] font-semibold tracking-[-0.01em]">
            <Suspense fallback="Desk">
              <LiveTitle />
            </Suspense>
          </p>
          {wallet.address !== null ? (
            <span className="hidden items-center gap-2 sm:flex">
              <span
                aria-hidden="true"
                className={`size-1.5 ${wallet.network === "other" ? "bg-warn" : "bg-gain"}`}
              />
              <span className="mono-87 font-mono text-[11px] text-ink-2">
                {shortAddress(wallet.address, 8, 6)}
              </span>
              <CopyButton value={wallet.address} label="your address" size="sm" />
            </span>
          ) : (
            <span className="hidden text-[12px] text-ink-2 sm:block">No wallet connected</span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="hidden md:block">
          <ThemeToggle />
        </span>
        <WalletControl />
      </div>
    </header>
  );
}

export function DeskShell({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  useResume(wallet.address);
  useDeskNotifications(wallet.address);
  return (
    <div className="flex min-h-dvh bg-ground">
      <div className="lg:w-[17rem] lg:shrink-0 lg:border-r lg:border-rule lg:bg-sunken">
        <Sidebar open={open} onClose={() => setOpen(false)} />
      </div>
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <Topbar menuOpen={open} onMenu={() => setOpen(!open)} />
        <div className="flex items-center justify-center gap-2 border-b border-rule bg-sunken px-4 py-2 text-center text-[12.5px] text-ink-2">
          <span aria-hidden="true" className="size-1.5 shrink-0 bg-gain" />
          <span>Stellar Testnet. Every amount is a test token; nothing here uses real money.</span>
        </div>
        <main
          id="main"
          className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10"
        >
          {children}
        </main>
        <footer className="border-t border-rule">
          <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-small text-ink-2 sm:px-6 lg:px-8">
            <span>Usance Desk · Stellar Testnet</span>
            <span className="flex items-center gap-4">
              <Link href="/legal/risks" className="hover:text-ink">
                Risk Statement
              </Link>
              <Link href="/terms" className="hover:text-ink">
                Terms
              </Link>
              <span className="md:hidden">
                <ThemeToggle />
              </span>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

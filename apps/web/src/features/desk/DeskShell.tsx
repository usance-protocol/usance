"use client";

import { ArrowLeft, Compass, Droplet, LayoutGrid, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Lockup } from "@/components/ui/Lockup";
import { ThemeToggle } from "@/features/shell";
import { ConnectDialog } from "./ConnectDialog";
import { useDeskTour } from "./useDeskTour";
import { useDialog } from "./useDialog";
import { Button } from "@/components/ui/Button";

const icon = {
  strokeLinecap: "square" as const,
  strokeLinejoin: "miter" as const,
  strokeWidth: 1.75,
};

const PAGES = [
  { href: "/desk", label: "Markets", Icon: LayoutGrid },
  { href: "/desk/testnet", label: "Testnet guide", Icon: Droplet },
];

export function DeskShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const connect = useDialog();
  const tour = useDeskTour();
  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-rule bg-raised lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex h-16 items-center justify-between px-5 lg:h-[72px]">
          <Link href="/desk" aria-label="Usance Desk" className="text-ink">
            <Lockup className="h-[22px] w-auto" />
          </Link>
          <span className="mono-87 bg-cobalt px-1.5 py-1 font-mono text-[9px] tracking-[0.1em] text-white uppercase lg:hidden">
            Testnet
          </span>
        </div>
        <nav aria-label="Desk" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
          {PAGES.map(({ href, label, Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 shrink-0 items-center gap-3 px-3 text-[0.9375rem] font-medium transition-colors ${active ? "bg-ink text-ground" : "text-ink-2 hover:bg-sunken hover:text-ink"}`}
              >
                <Icon className="size-4" {...icon} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden flex-col gap-4 border-t border-rule p-5 lg:flex">
          <span className="w-fit">
            <ThemeToggle />
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-small text-ink-2 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" {...icon} /> Back to the website
          </Link>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-rule bg-ground/90 px-5 backdrop-blur-md lg:h-[72px] lg:px-8">
          <span className="hidden items-center gap-2 text-small text-ink-2 lg:inline-flex">
            <span className="size-2 bg-gain" /> Stellar Testnet
          </span>
          <Button tone="outline" size="md" onClick={tour.replay} className="ml-auto px-4">
            <Compass className="size-4" {...icon} /> Take a tour
          </Button>
          <Button size="md" data-tour="connect" onClick={connect.open} className="px-4">
            <Wallet className="size-4" {...icon} /> Connect wallet
          </Button>
        </header>
        <main id="main" className="flex-1 px-5 py-8 lg:px-8 lg:py-10">
          {children}
        </main>
      </div>
      <ConnectDialog dialogRef={connect.ref} onClose={connect.close} />
    </div>
  );
}

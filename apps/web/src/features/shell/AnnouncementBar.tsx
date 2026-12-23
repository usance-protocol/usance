import { ArrowRight } from "lucide-react";
import Link from "next/link";

export function AnnouncementBar() {
  return (
    <div className="bg-cobalt text-white">
      <Link
        href="/#anatomy"
        className="group mx-auto flex h-10 max-w-[1440px] items-center justify-center gap-2 px-5 text-[0.8125rem] font-medium whitespace-nowrap"
      >
        <span className="mono-87 hidden font-mono text-[10px] tracking-[0.12em] uppercase opacity-80 sm:inline">
          Stellar Testnet
        </span>
        <span className="hidden opacity-50 sm:inline">/</span>
        <span className="truncate">
          <span className="sm:hidden">Live on Testnet · See how a rate is set</span>
          <span className="max-sm:hidden">
            Usance auctions are live on Testnet. See how a rate is set
          </span>
        </span>
        <ArrowRight
          className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </Link>
    </div>
  );
}

"use client";

import { ArrowUpRight, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type RefObject } from "react";
import { Mark } from "@/components/ui/Mark";
import { ConnectShowcase } from "./ConnectShowcase";
import { WALLETS, type WalletOption } from "./wallets";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

export function ConnectDialog({
  dialogRef,
  onClose,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<WalletOption | null>(null);
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="connect-title"
      onClose={() => setChosen(null)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(64rem,calc(100vw-2rem))] max-w-none bg-transparent p-0 backdrop:bg-[#0d0e13]/70 backdrop:backdrop-blur-sm"
    >
      <div className="grid grid-cols-1 min-h-[36rem] border border-rule bg-raised text-ink md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <ConnectShowcase />
        <div className="relative flex flex-col p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 grid size-9 place-items-center text-ink-2 hover:text-ink"
          >
            <X className="size-4" {...icon} />
          </button>
          <Mark className="size-12 text-ink" />
          <h2 id="connect-title" className="mt-6 text-[1.5rem] font-semibold tracking-[-0.02em]">
            Connect a wallet
          </h2>
          <p className="mt-2 text-small text-ink-2">
            Usance runs on Stellar Testnet. Your wallet signs every action; the protocol never holds
            your keys.
          </p>

          <ul className="mt-7 flex flex-col gap-px border border-rule bg-rule">
            {WALLETS.map((wallet) => (
              <li key={wallet.id} className="bg-raised">
                <button
                  type="button"
                  onClick={() => setChosen(wallet)}
                  aria-pressed={chosen?.id === wallet.id}
                  className="group flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-sunken aria-pressed:bg-sunken"
                >
                  <Image
                    src={wallet.icon}
                    alt=""
                    width={32}
                    height={32}
                    className="size-8"
                    unoptimized
                  />
                  <span className="flex flex-col">
                    <span className="font-semibold">{wallet.name}</span>
                    <span className="text-small text-ink-2">{wallet.kind}</span>
                  </span>
                  <ChevronRight
                    className="ml-auto size-4 text-ink-3 transition-transform group-hover:translate-x-0.5"
                    {...icon}
                  />
                </button>
              </li>
            ))}
          </ul>

          {chosen ? (
            <div role="status" className="mt-5 border-l-2 border-cobalt bg-sunken p-4 text-small">
              <p className="font-semibold">{chosen.name} sign-in is not switched on yet.</p>
              <p className="mt-1 text-ink-2">
                Wallet sign-in is being added. Everything on the Desk is readable without a wallet
                in the meantime.
              </p>
              <a
                href={chosen.url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 font-semibold text-link"
              >
                Get {chosen.name} <ArrowUpRight className="size-3.5" {...icon} />
              </a>
            </div>
          ) : null}

          <p className="mt-auto pt-8 text-small text-ink-2">
            New to Stellar wallets?{" "}
            <Link href="/desk/testnet" onClick={onClose} className="font-semibold text-link">
              The Testnet guide
            </Link>{" "}
            walks through setup and free test funds.
          </p>
        </div>
      </div>
    </dialog>
  );
}

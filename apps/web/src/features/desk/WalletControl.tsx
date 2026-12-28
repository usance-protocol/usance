"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ExternalLink, LogOut, Wallet } from "lucide-react";
import Link from "next/link";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { AddAsset } from "./AddAsset";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { notify } from "@/components/ui/Toaster";
import { TESTNET } from "@/config/testnet";
import { AssetMark } from "@/features/market";
import { NotifySetting } from "./notify/NotifyControls";
import { useWallet } from "./wallet/useWallet";
import { fixedPoint, shortAddress } from "@/lib/format";
import { deskKeys, readBalances, type Holding } from "./data";
import { ICON, Skeleton, Tag } from "./ui";
import { useDismiss } from "./useDismiss";

function amount(holding: Holding | undefined, places = 2) {
  if (holding === undefined) return "…";
  if (holding === "no-trustline") return "No trustline";
  return fixedPoint(holding, 7, places);
}

export function useConnect() {
  const wallet = useWallet();
  return async () => {
    try {
      await wallet.connect();
    } catch (error) {
      console.info("the wallet was not connected", error);
      notify({
        tag: "Wallet",
        title: "No wallet connected",
        body: "The wallet window was closed or the wallet refused. Nothing changed. Try again whenever you are ready.",
      });
    }
  };
}

export function WalletControl() {
  const wallet = useWallet();
  const connect = useConnect();
  const { open: menuOpen, setOpen: setMenuOpen, root: menuRoot } = useDismiss<HTMLDivElement>();
  const address = wallet.address;
  const balances = useQuery({
    queryKey: deskKeys.balances(address ?? "none"),
    queryFn: () => readBalances(address ?? ""),
    enabled: address !== null,
    refetchInterval: 30_000,
  });

  if (wallet.status === "checking") return <Skeleton className="h-11 w-36" />;
  if (wallet.status === "disconnected" || address === null) {
    return (
      <Button size="md" onClick={connect} data-tour="connect" className="px-4">
        <Wallet className="size-4" {...ICON} /> <span>Connect wallet</span>
      </Button>
    );
  }
  const wrong = wallet.network === "other";
  return (
    <div ref={menuRoot} className="relative" data-tour="connect">
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        onClick={() => setMenuOpen(!menuOpen)}
        className={`flex h-11 items-center gap-2.5 border px-3 transition-colors hover:bg-sunken ${wrong ? "border-warn" : "border-rule-strong"}`}
      >
        <span className={`size-2 ${wrong ? "bg-warn" : "bg-gain"}`} aria-hidden="true" />
        <span className="mono-87 font-mono text-[13px]">{shortAddress(address, 4, 4)}</span>
        <span className="sr-only">
          {wrong ? ", wallet on another network" : ", connected to Testnet"}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 text-ink-2" {...ICON} />
      </button>
      {menuOpen ? (
        <div
          role="dialog"
          aria-label="Your wallet"
          className="absolute right-0 z-50 mt-2 flex w-[min(22rem,calc(100vw-2.5rem))] flex-col border border-rule-strong bg-raised shadow-[0_24px_48px_-24px_rgb(0_0_0/0.35)]"
        >
          <div className="flex flex-col gap-3 border-b border-rule p-4">
            <div className="flex items-center justify-between gap-3">
              <Tag tone={wrong ? "warn" : "good"}>
                {wrong ? "Wrong network" : "Stellar Testnet"}
              </Tag>
              <span className="text-small text-ink-2">{wallet.walletId}</span>
            </div>
            <p className="mono-87 font-mono text-[12px] break-all">{address}</p>
            <div className="flex items-center gap-2">
              <CopyButton value={address} label="your address" />
              <a
                href={`${TESTNET.explorer}/account/${address}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 border border-rule-strong px-2 text-small hover:bg-sunken"
              >
                Explorer <ExternalLink aria-hidden="true" className="size-3.5" {...ICON} />
              </a>
            </div>
            {wrong ? (
              <p className="text-small text-warn">
                Your wallet is set to another network. Switch it to Stellar Testnet, then reopen
                this menu.
              </p>
            ) : null}
          </div>
          <dl className="flex flex-col px-4 py-2">
            {[
              { code: "XLM", issuer: null, value: amount(balances.data?.xlm) },
              { code: "USDC", issuer: TESTNET.usdcIssuer, value: amount(balances.data?.usdc) },
              ...TESTNET.collaterals.map((item) => ({
                code: item.code,
                issuer: item.issuer,
                value: amount(balances.data?.collateral[item.id]),
              })),
            ].map((row) => (
              <div key={row.code} className="flex items-center justify-between gap-3 py-1.5">
                <dt className="flex items-center gap-2 text-small">
                  {row.code === "XLM" ? (
                    <span className="grid size-5 place-items-center bg-ink text-ground">
                      <BrandIcon brand="stellar" className="size-3.5" />
                    </span>
                  ) : (
                    <AssetMark code={row.code} size={20} />
                  )}
                  {row.code}
                </dt>
                <dd className="tabular text-small font-semibold">
                  {balances.isError ? (
                    "Not read"
                  ) : row.value === "No trustline" && row.issuer !== null ? (
                    <AddAsset address={address} code={row.code} issuer={row.issuer} size="sm" />
                  ) : (
                    row.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <NotifySetting address={address} />
          <div className="flex flex-col gap-1 border-t border-rule p-2">
            <Link
              href="/desk/testnet"
              onClick={() => setMenuOpen(false)}
              className="flex h-10 items-center px-2 text-small hover:bg-sunken"
            >
              Get Testnet funds and trustlines
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void wallet.disconnect();
              }}
              className="flex h-10 items-center gap-2 px-2 text-left text-small text-loss hover:bg-sunken"
            >
              <LogOut aria-hidden="true" className="size-4" {...ICON} /> Disconnect
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

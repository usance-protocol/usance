"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  CalendarClock,
  CircleDollarSign,
  Coins,
  EyeOff,
  HandCoins,
  Landmark,
  Lock,
  type LucideIcon,
  Scale,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { TESTNET } from "@/config/testnet";
import { AssetMark } from "@/features/market";
import { fixedPoint } from "@/lib/format";
import { deskKeys, held, type Holding, readBalances, readOpenAuctions } from "./data";
import { AddAsset } from "./AddAsset";
import { ICON } from "./ui";
import { useWallet } from "./wallet/useWallet";

type Side = "lend" | "borrow";

const STEPS: Record<Side, { Icon: LucideIcon; title: string; body: string }[]> = {
  lend: [
    {
      Icon: EyeOff,
      title: "Seal the lowest rate you accept",
      body: "Your USDC and rate go in sealed. Nobody sees your rate until the reveal.",
    },
    {
      Icon: Scale,
      title: "Everyone clears at one rate",
      body: "Offers at or below the clearing rate are matched, and all of them earn that rate.",
    },
    {
      Icon: BadgeCheck,
      title: "Claims repay at face value",
      body: "You hold claims on the loan. Once the 24-hour repayment window after the due date closes, each redeems for principal plus interest.",
    },
  ],
  borrow: [
    {
      Icon: Lock,
      title: "Lock collateral, seal your top rate",
      body: "Tokenised bills or bonds back the loan. Your highest rate stays sealed until the reveal.",
    },
    {
      Icon: CircleDollarSign,
      title: "Receive USDC at the clearing rate",
      body: "If your rate is at or above where the auction clears, USDC lands in your wallet.",
    },
    {
      Icon: CalendarClock,
      title: "Repay on time",
      body: "Repay the fixed amount by 24 hours after the due date and your collateral comes back. Keep it above the maintenance level.",
    },
  ],
};

function amount(holding: Holding | undefined, places = 2) {
  if (holding === undefined) return "…";
  if (holding === "no-trustline") return "No trustline";
  return fixedPoint(held(holding), 7, places);
}

function Steps({ side }: { side: Side }) {
  return (
    <ol className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
      {STEPS[side].map(({ Icon, title, body }, at) => (
        <li key={title} className="flex gap-4 bg-raised p-5">
          <span className="grid size-10 shrink-0 place-items-center border border-rule-strong text-ink">
            <Icon className="size-[1.125rem]" {...ICON} />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="mono-87 font-mono text-[10px] tracking-[0.14em] text-ink-2 uppercase">
              Step {at + 1}
            </span>
            <span className="font-semibold">{title}</span>
            <span className="text-small text-ink-2">{body}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Figure({
  Icon,
  label,
  value,
  detail,
}: {
  Icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 bg-raised p-5">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-2" {...ICON} />
      <div className="flex min-w-0 flex-col gap-1">
        <dt className="mono-87 font-mono text-[10px] tracking-[0.14em] text-ink-2 uppercase">
          {label}
        </dt>
        <dd className="tabular text-[1.375rem] leading-tight font-semibold break-words">{value}</dd>
        <dd className="text-small text-ink-2">{detail}</dd>
      </div>
    </div>
  );
}

function Wallet({ side, address }: { side: Side; address: string }) {
  const balances = useQuery({
    queryKey: deskKeys.balances(address),
    queryFn: () => readBalances(address),
    refetchInterval: 30_000,
  });
  const auctions = useQuery({
    queryKey: deskKeys.auctions(),
    queryFn: readOpenAuctions,
    refetchInterval: 30_000,
  });
  const open = auctions.data ? String(auctions.data.auctions.length) : "…";
  if (side === "lend") {
    return (
      <dl className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
        <Figure
          Icon={Coins}
          label="USDC to lend"
          value={`${amount(balances.data?.usdc)} USDC`}
          detail="In your wallet now"
        />
        <Figure Icon={HandCoins} label="Open auctions" value={open} detail="Taking sealed offers" />
        <Figure
          Icon={Landmark}
          label="Or use the vault"
          value="Blend"
          detail="Idle USDC earns until an offer is matched"
        />
      </dl>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-px border border-rule bg-rule lg:grid-cols-4">
      {TESTNET.collaterals.map((item) => (
        <div key={item.id} className="flex min-w-0 items-center gap-3 bg-raised p-5">
          <AssetMark code={item.code} size={32} />
          <div className="flex min-w-0 flex-col">
            <dt className="text-small text-ink-2">{item.code}</dt>
            <dd className="tabular truncate font-semibold">
              {balances.data?.collateral[item.id] === "no-trustline" ? (
                <AddAsset address={address} code={item.code} issuer={item.issuer} size="sm" />
              ) : (
                amount(balances.data?.collateral[item.id])
              )}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

export function SideOverview({ side }: { side: Side }) {
  const wallet = useWallet();
  return (
    <div className="flex flex-col gap-4">
      <Steps side={side} />
      {wallet.address !== null ? (
        <section aria-label={side === "lend" ? "What you can lend" : "Collateral you hold"}>
          <Wallet side={side} address={wallet.address} />
        </section>
      ) : null}
      {side === "lend" ? (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-small text-ink-2">
          Prefer to queue offers and earn while you wait?
          <ButtonLink href="/desk/vault" size="sm" tone="outline" arrow>
            Open the lend vault
          </ButtonLink>
        </p>
      ) : null}
    </div>
  );
}

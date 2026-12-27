"use client";

import { useState } from "react";
import { BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { fixedPoint } from "@/lib/format";
import { ActionSheet } from "./ActionSheet";
import { build } from "./actions";
import { TxPanel } from "./tx/TxPanel";
import { useTransaction } from "./tx/useTransaction";
import { ICON, Row } from "./ui";
import { useWallet } from "./wallet/useWallet";

function Sheet({
  seriesId,
  balance,
  onClose,
}: {
  seriesId: number;
  balance: bigint;
  onClose: () => void;
}) {
  const wallet = useWallet();
  const amount = `${fixedPoint(balance, 7, 2)} USDC`;
  const tx = useTransaction(wallet.address, {
    label: `Redeem ${amount} of claims on auction ${seriesId}`,
    ...build.redeem(seriesId, balance),
    invalidate: [["desk", wallet.address ?? "none"]],
  });
  return (
    <ActionSheet
      open
      onClose={onClose}
      title="Redeem your claims"
      lead="Claims repay at face value once the loan has ended and its debts are resolved. If a collateral sale fell short, every claim takes the same share of the shortfall."
    >
      <dl className="flex flex-col border border-rule bg-raised px-4">
        <Row term="Auction">{seriesId}</Row>
        <Row term="Claims" strong>
          {amount}
        </Row>
      </dl>
      <TxPanel
        state={tx.state}
        fee={tx.fee}
        blocker={wallet.network === "other" ? "Switch your wallet to Testnet" : null}
        idleLabel="Review redemption"
        review={
          <dl className="flex flex-col">
            <Row term="You receive, at most" strong>
              {amount}
            </Row>
          </dl>
        }
        onStart={tx.start}
        onConfirm={tx.confirm}
        onReset={tx.reset}
        doneAction={
          <Button size="lg" full tone="outline" onClick={onClose}>
            Close
          </Button>
        }
      />
    </ActionSheet>
  );
}

export function RedeemAction({
  seriesId,
  balance,
  ready,
}: {
  seriesId: number;
  balance: bigint;
  ready: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!ready) return null;
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <BadgeCheck className="size-4" {...ICON} /> Redeem
      </Button>
      {open ? <Sheet seriesId={seriesId} balance={balance} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

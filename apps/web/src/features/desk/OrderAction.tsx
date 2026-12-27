"use client";

import type { AuctionSummary, Order } from "@usance/api-schema";
import { useState } from "react";
import { Eye, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Countdown } from "@/features/market";
import { fixedPoint } from "@/lib/format";
import type { Phase } from "@/lib/phase";
import { ActionSheet } from "./ActionSheet";
import { build } from "./actions";
import type { OrderSecret } from "./secrets";
import { TxPanel } from "./tx/TxPanel";
import { useTransaction } from "./tx/useTransaction";
import { ICON, Row, Tag } from "./ui";
import { useWallet } from "./wallet/useWallet";

type Kind = "cancel" | "reveal";

function Sheet({
  kind,
  order,
  auction,
  secret,
  onClose,
}: {
  kind: Kind;
  order: Order;
  auction: AuctionSummary;
  secret: OrderSecret | null;
  onClose: () => void;
}) {
  const wallet = useWallet();
  const amount = `${fixedPoint(BigInt(order.amount), 7, 2)} USDC`;
  const label =
    kind === "cancel"
      ? `Cancel a ${amount} order in auction ${auction.id}`
      : `Reveal a ${amount} order in auction ${auction.id}`;
  const action =
    kind === "cancel"
      ? build.cancel(auction.id, order.commitment)
      : build.reveal(auction.id, order.commitment, secret?.rateTick ?? 0, secret?.salt ?? "");
  const tx = useTransaction(wallet.address, {
    label,
    ...action,
    invalidate: [["desk", wallet.address ?? "none"]],
  });
  return (
    <ActionSheet
      open
      onClose={onClose}
      title={kind === "cancel" ? "Cancel this order" : "Reveal this order"}
      lead={
        kind === "cancel"
          ? "Orders can be withdrawn while the auction takes orders. Everything you locked comes back, bond included."
          : "Opening your sealed rate lets it count in the clearing. An order not revealed before reveals close loses its bond."
      }
    >
      <dl className="flex flex-col border border-rule bg-raised px-4">
        <Row term="Auction">{auction.id}</Row>
        <Row term="Side">{order.side === "Offer" ? "Lend" : "Borrow"}</Row>
        <Row term="Amount" strong>
          {amount}
        </Row>
        {kind === "reveal" ? (
          <Row term="Your rate">{((secret?.rateTick ?? 0) / 100).toFixed(2)}%</Row>
        ) : null}
        <Row term={kind === "cancel" ? "Orders close in" : "Reveals close in"}>
          <Countdown
            opensAt={kind === "cancel" ? Number(auction.commitEnd) : Number(auction.revealEnd)}
            done="Closed"
          />
        </Row>
      </dl>
      <TxPanel
        state={tx.state}
        fee={tx.fee}
        blocker={wallet.network === "other" ? "Switch your wallet to Testnet" : null}
        idleLabel={kind === "cancel" ? "Review cancellation" : "Review reveal"}
        review={
          <dl className="flex flex-col">
            <Row term={kind === "cancel" ? "You get back" : "Bond returned after clearing"} strong>
              {kind === "cancel" ? `${amount} and the bond` : "Yes, once settled"}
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

export function OrderAction({
  order,
  auction,
  phase,
  secret,
}: {
  order: Order;
  auction: AuctionSummary;
  phase: Phase;
  secret: OrderSecret | null;
}) {
  const [open, setOpen] = useState<Kind | null>(null);
  const sheet =
    open === null ? null : (
      <Sheet
        kind={open}
        order={order}
        auction={auction}
        secret={secret}
        onClose={() => setOpen(null)}
      />
    );
  if (order.status === "Committed" && phase === "Commit") {
    return (
      <>
        <Button size="sm" tone="outline" onClick={() => setOpen("cancel")}>
          <X className="size-4" {...ICON} /> Cancel
        </Button>
        {sheet}
      </>
    );
  }
  if (order.status === "Committed" && phase === "Reveal") {
    if (secret?.automatic) return <Tag tone="accent">Keeper reveals</Tag>;
    if (secret === null) return <Tag tone="warn">Secret not in this browser</Tag>;
    return (
      <>
        <Button size="sm" onClick={() => setOpen("reveal")}>
          <Eye className="size-4" {...ICON} /> Reveal now
        </Button>
        {sheet}
      </>
    );
  }
  if (order.status === "Revealed")
    return <span className="text-small text-ink-2">Waiting for clearing</span>;
  return null;
}

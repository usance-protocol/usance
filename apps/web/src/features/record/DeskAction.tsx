"use client";

import { Button } from "@/components/ui/Button";
import { notify } from "@/components/ui/Toaster";

const NEXT: Record<"lend" | "borrow" | "buy", string> = {
  lend: "Lending",
  borrow: "Borrowing",
  buy: "Buying collateral",
};

export function DeskAction({
  kind,
  label,
  tone = "primary",
}: {
  kind: "lend" | "borrow" | "buy";
  label: string;
  tone?: "primary" | "outline";
}) {
  return (
    <Button
      size="md"
      tone={tone}
      arrow
      onClick={() =>
        notify({
          tag: "Desk · coming next",
          title: `${NEXT[kind]} on the Desk is being built`,
          body: "The order screens are the next part of the Desk. Nothing was sent and no wallet was asked to sign. Until then, you can get Testnet funds ready.",
          link: { href: "/desk/testnet", label: "Get Testnet funds" },
        })
      }
    >
      {label}
    </Button>
  );
}

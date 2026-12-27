import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderScreen } from "@/features/desk";

export const metadata: Metadata = { title: "Borrow USDC" };

type Props = { params: Promise<{ id: string }> };

async function Screen({ params }: Props) {
  const raw = (await params).id;
  if (!/^(0|[1-9]\d{0,9})$/.test(raw) || Number(raw) > 0xffff_ffff) notFound();
  return <OrderScreen id={Number(raw)} side="borrow" />;
}

export default function DeskBorrowOrder(props: Props) {
  return (
    <Suspense
      fallback={
        <div className="h-96 bg-sunken" aria-busy="true" aria-label="Loading the order screen" />
      }
    >
      <Screen {...props} />
    </Suspense>
  );
}

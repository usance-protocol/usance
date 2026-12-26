import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SaleScreen } from "@/features/desk";

export const metadata: Metadata = { title: "Buy collateral" };

type Props = { params: Promise<{ series: string; sale: string }> };

const ID = /^(0|[1-9]\d{0,9})$/;

async function Screen({ params }: Props) {
  const { series, sale } = await params;
  if (
    !ID.test(series) ||
    !ID.test(sale) ||
    Number(series) > 0xffff_ffff ||
    Number(sale) > 0xffff_ffff
  )
    notFound();
  return <SaleScreen seriesId={Number(series)} saleId={Number(sale)} />;
}

export default function DeskSale(props: Props) {
  return (
    <Suspense
      fallback={<div className="h-96 bg-sunken" aria-busy="true" aria-label="Loading the sale" />}
    >
      <Screen {...props} />
    </Suspense>
  );
}

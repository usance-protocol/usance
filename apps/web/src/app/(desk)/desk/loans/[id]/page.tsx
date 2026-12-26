import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoanScreen } from "@/features/desk";

export const metadata: Metadata = { title: "Manage a loan" };

type Props = { params: Promise<{ id: string }> };

const ID = /^(0|[1-9]\d{0,9})$/;

async function Screen({ params }: Props) {
  const raw = (await params).id;
  if (!ID.test(raw) || Number(raw) > 0xffff_ffff) notFound();
  return <LoanScreen id={Number(raw)} />;
}

export default function DeskLoan(props: Props) {
  return (
    <Suspense
      fallback={<div className="h-96 bg-sunken" aria-busy="true" aria-label="Loading the loan" />}
    >
      <Screen {...props} />
    </Suspense>
  );
}

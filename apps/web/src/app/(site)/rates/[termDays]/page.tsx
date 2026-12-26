import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { serverEnv } from "@/config/env";
import { TESTNET } from "@/config/testnet";
import { PageJsonLd } from "@/features/landing";
import { listedTerm, rateDataset, RecordHero, TenorSkeleton, TenorView } from "@/features/record";

type Props = { params: Promise<{ termDays: string }> };

export function generateStaticParams() {
  return TESTNET.terms.map((termDays) => ({ termDays: String(termDays) }));
}

async function term(params: Props["params"]): Promise<number> {
  const value = listedTerm((await params).termDays, TESTNET.terms);
  if (value === null) notFound();
  return value;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const termDays = await term(params);
  return {
    title: `${termDays}-day term rate`,
    description: `The ${termDays}-day term rate on Usance and every ${termDays}-day auction's clearing rate, read live from Stellar Testnet, with CSV and JSON downloads.`,
    alternates: { canonical: `/rates/${termDays}` },
  };
}

async function Tenor({ params }: Props) {
  const termDays = await term(params);
  const site = serverEnv().USANCE_SITE_URL;
  return (
    <>
      <PageJsonLd
        site={site}
        path={`/rates/${termDays}`}
        name={`${termDays}-day term rate`}
        extra={[rateDataset(site, termDays)]}
      />
      <RecordHero
        id="tenor-heading"
        kicker={
          <Link href="/rates" className="underline-offset-4 hover:underline">
            Rates
          </Link>
        }
        title={`The ${termDays}-day rate.`}
        lead={`Every ${termDays}-day auction that has cleared, the rate it set, and the term rate published from them. Read live from Stellar Testnet.`}
      />
      <Container className="pb-24">
        <Suspense fallback={<TenorSkeleton />}>
          <TenorView termDays={termDays} />
        </Suspense>
      </Container>
    </>
  );
}

export default function TenorPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <Container className="py-24">
          <TenorSkeleton />
        </Container>
      }
    >
      <Tenor params={params} />
    </Suspense>
  );
}

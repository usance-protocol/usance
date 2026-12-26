import { address as stellarAddress } from "@usance/api-schema/requests";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { AccountSkeleton, AccountView, RecordHero } from "@/features/record";
import { shortAddress } from "@/lib/format";

type Props = { params: Promise<{ address: string }> };

async function addressOf(params: Props["params"]): Promise<string> {
  const parsed = stellarAddress.safeParse((await params).address);
  if (!parsed.success) notFound();
  return parsed.data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const address = await addressOf(params);
  return {
    title: `Account ${shortAddress(address)}`,
    description: `Orders, loans and claims of ${shortAddress(address)} on Usance, Stellar Testnet.`,
    robots: { index: false, follow: false },
  };
}

async function Account({ params }: Props) {
  const address = await addressOf(params);
  return (
    <>
      <RecordHero
        id="account-heading"
        kicker="Account"
        title={`Account ${shortAddress(address)}`}
        lead={
          <>
            Everything this address has done on Usance, from the history API.{" "}
            <span className="mono-87 font-mono text-[0.8125rem] break-all">{address}</span>
          </>
        }
      />
      <Container className="pb-24">
        <Suspense fallback={<AccountSkeleton />}>
          <AccountView address={address} />
        </Suspense>
      </Container>
    </>
  );
}

export default function AccountPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <Container className="py-24">
          <AccountSkeleton />
        </Container>
      }
    >
      <Account params={params} />
    </Suspense>
  );
}

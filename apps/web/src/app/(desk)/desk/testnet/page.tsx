import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CopyButton } from "@/components/ui/CopyButton";
import { FundForm } from "@/features/desk";

export const metadata: Metadata = { title: "Testnet guide" };

const ASSETS = [
  {
    code: "USDC",
    what: "Testnet USDC, from Blend's test issuer",
    issuer: "GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56",
  },
  {
    code: "CETES",
    what: "Test government bonds, used as security",
    issuer: "GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4",
  },
];

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-1 gap-5 border-t border-rule py-8 md:grid-cols-[3.5rem_minmax(0,1fr)]">
      <span className="grid size-10 place-items-center bg-ink text-[0.9375rem] font-semibold text-ground">
        {n}
      </span>
      <div className="flex flex-col gap-4">
        <h2 className="text-[1.375rem] font-semibold tracking-[-0.01em]">{title}</h2>
        {children}
      </div>
    </li>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-link"
    >
      {children} <ArrowUpRight className="size-3.5" {...icon} />
    </a>
  );
}

export default function TestnetGuide() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-3">
        <h1 className="text-[2rem] font-[480] tracking-[-0.03em] [font-stretch:112%]">
          Testnet guide
        </h1>
        <p className="text-[1.0625rem] text-ink-2">
          Usance runs on Stellar Testnet, a practice network where every token is free and has no
          value. Follow these steps to get test funds and try a full loan, start to finish. It takes
          about five minutes.
        </p>
      </div>
      <ol>
        <Step n={1} title="Install a Stellar wallet and switch it to Testnet">
          <p className="text-ink-2">
            Any of these works. In the wallet&apos;s settings, choose the Testnet network.
          </p>
          <div className="flex flex-wrap gap-3">
            {[
              {
                name: "Freighter",
                icon: "/wallets/freighter.svg",
                url: "https://www.freighter.app",
              },
              { name: "LOBSTR", icon: "/wallets/lobstr.svg", url: "https://lobstr.co" },
              { name: "Albedo", icon: "/wallets/albedo.png", url: "https://albedo.link" },
            ].map((wallet) => (
              <a
                key={wallet.name}
                href={wallet.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 border border-rule bg-raised px-4 py-3 font-semibold hover:border-ink/40"
              >
                <Image
                  src={wallet.icon}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6"
                  unoptimized
                />
                {wallet.name}
              </a>
            ))}
          </div>
        </Step>
        <Step n={2} title="Get free test XLM">
          <p className="text-ink-2">
            XLM pays the network fee for every action. Paste your wallet address and Friendbot,
            Stellar&apos;s Testnet faucet, sends 10,000 test XLM to a new account.
          </p>
          <FundForm />
        </Step>
        <Step n={3} title="Add the two test assets to your wallet">
          <p className="text-ink-2">
            Your wallet only holds an asset after you add it. In the wallet, add each asset by its
            code and issuer.
          </p>
          <ul className="flex flex-col gap-px border border-rule bg-rule">
            {ASSETS.map((asset) => (
              <li key={asset.code} className="flex flex-col gap-2 bg-raised p-4">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{asset.code}</span>
                  <span className="text-small text-ink-2">{asset.what}</span>
                </span>
                <span className="flex items-center gap-2">
                  <code className="mono-87 min-w-0 flex-1 truncate font-mono text-[12px] text-ink-2">
                    {asset.issuer}
                  </code>
                  <CopyButton value={asset.issuer} label={`Copy the ${asset.code} issuer`} />
                </span>
              </li>
            ))}
          </ul>
        </Step>
        <Step n={4} title="Get test USDC and test CETES">
          <p className="text-ink-2">
            <strong className="text-ink">USDC:</strong> Usance on Testnet lends the same test USDC
            as Blend&apos;s Testnet pool. Connect your wallet on Blend&apos;s Testnet site and use
            its faucet banner: it adds the asset to your wallet and sends 1,000 test USDC.{" "}
            <Out href="https://testnet.blend.capital">Open Blend&apos;s Testnet faucet</Out>
          </p>
          <p className="text-ink-2">
            <strong className="text-ink">CETES:</strong> swap some of your test XLM on
            Stellar&apos;s Testnet exchange, from a wallet that supports swaps or from Stellar Lab.{" "}
            <Out href="https://lab.stellar.org">Open Stellar Lab</Out>
          </p>
        </Step>
        <Step n={5} title="Try a loan">
          <p className="text-ink-2">
            Lenders bid USDC; borrowers put up CETES and bid for USDC. Watch the next auction on the{" "}
            <Link href="/desk" className="font-semibold text-link">
              Markets page
            </Link>
            . To see what happens at each step, read{" "}
            <Link href="/how-it-works" className="font-semibold text-link">
              How it works
            </Link>
            .
          </p>
        </Step>
        <Step n={6} title="Reviewing Usance?">
          <p className="text-ink-2">
            Every contract address is on the{" "}
            <Link href="/status" className="font-semibold text-link">
              Contracts and status
            </Link>{" "}
            page, and the source is on{" "}
            <Out href="https://github.com/usance-protocol/usance">GitHub</Out>. The technical
            walkthrough video covers the architecture with sources.
          </p>
        </Step>
      </ol>
    </div>
  );
}

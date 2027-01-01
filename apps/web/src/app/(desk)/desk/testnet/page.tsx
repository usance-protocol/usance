import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CopyButton } from "@/components/ui/CopyButton";
import { CetesQuote, CollateralFaucet, FundForm } from "@/features/desk";

export const metadata: Metadata = { title: "Testnet guide" };

const ASSETS = [
  {
    code: "USDC",
    what: "Blend's test USDC, the asset Usance lends",
    issuer: "GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56",
  },
  {
    code: "tUSDY",
    what: "Stand-in for Ondo's USDY, used as collateral",
    issuer: "GBOZ4IV3MH22HBRTFLK4WHSYNNKEXSWXNRZDS5FMF7VU2NP3HTLBRJOH",
  },
  {
    code: "tBENJI",
    what: "Stand-in for Franklin Templeton's BENJI",
    issuer: "GA4YCJ5DXQX67NCUY4UYCHUHC267CVUVCWYH7MUEK2NGSKTIREZU66SN",
  },
  {
    code: "tUSDM1",
    what: "Stand-in for the Marshall Islands' USDM1",
    issuer: "GDBQGDRVAGAJJNRNWK5EL7HHTCPJZW3YCPC46CEP2I6AHI5456WFU4BK",
  },
  {
    code: "CETES",
    what: "Etherfuse's test CETES, used as collateral",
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
            The Desk connects xBull, LOBSTR, Albedo, Hana, Varial, Ledger and MetaMask; Freighter
            connects through the Varial option. In the wallet&apos;s settings, choose the Testnet
            network.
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
        <Step n={3} title="Add the test assets to your wallet">
          <p className="text-ink-2">
            Your wallet only holds an asset after you add it, and two assets can share a code. In
            the wallet, add each one by its code and this exact issuer; the Desk reads no other.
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
                  <CopyButton value={asset.issuer} label={`the ${asset.code} issuer`} />
                </span>
              </li>
            ))}
          </ul>
        </Step>
        <Step n={4} title="Get test USDC and collateral">
          <p className="text-ink-2">
            <strong className="text-ink">USDC:</strong> Usance on Testnet lends the same test USDC
            as Blend&apos;s Testnet pool. Connect your wallet on Blend&apos;s Testnet site and use
            its faucet banner: it adds the asset and sends 1,000 test USDC.{" "}
            <Out href="https://testnet.blend.capital">Open Blend&apos;s Testnet faucet</Out>
          </p>
          <p className="text-ink-2">
            Circle&apos;s Testnet USDC, from issuer{" "}
            <code className="mono-87 font-mono text-[12px]">GBBD…LLA5</code>, is a different asset
            with the same code. The Desk does not count it.
          </p>
          <p className="text-ink-2">
            <strong className="text-ink">Collateral:</strong> tUSDY, tBENJI and tUSDM1 are
            Usance&apos;s own Testnet stand-ins. Get 1,000 of each below: if your wallet does not
            hold them yet, it adds them first, then Usance&apos;s faucet sends them and approves
            your tBENJI holding.
          </p>
          <CollateralFaucet />
          <p className="text-ink-2">
            <strong className="text-ink">CETES:</strong> Usance also accepts test CETES. Etherfuse
            issues it, not Usance, so the faucet cannot send it. It trades against XLM on the
            Stellar DEX, the order book built into the Stellar network, but on Testnet that market
            has almost no sellers. <CetesQuote /> To borrow, use tUSDY, tBENJI or tUSDM1 from the
            faucet: each has its own 7, 28 and 91-day markets. Developers can get test CETES from
            Etherfuse&apos;s sandbox on-ramp, which needs a sandbox business account and its API.{" "}
            <Out href="https://docs.etherfuse.com/guides/testing-onramps">
              Read Etherfuse&apos;s guide
            </Out>
          </p>
        </Step>
        <Step n={5} title="Try a loan">
          <p className="text-ink-2">
            Lenders offer USDC on the{" "}
            <Link href="/desk/lend" className="font-semibold text-link">
              Lend
            </Link>{" "}
            page; borrowers lock collateral and bid for USDC on the{" "}
            <Link href="/desk/borrow" className="font-semibold text-link">
              Borrow
            </Link>{" "}
            page. 7-day auctions take orders every day from 18:00 UTC, and 28- and 91-day auctions
            every Friday; the{" "}
            <Link href="/desk/schedule" className="font-semibold text-link">
              Schedule
            </Link>{" "}
            shows when each opens, in your time zone. To see what happens at each step, read{" "}
            <Link href="/how-it-works" className="font-semibold text-link">
              How it works
            </Link>
            .
          </p>
        </Step>
        <Step n={6} title="Reviewing Usance?">
          <p className="text-ink-2">
            Every contract and token, with its address, is in the docs under{" "}
            <Link href="/docs/testnet/contracts" className="font-semibold text-link">
              Contracts
            </Link>{" "}
            and{" "}
            <Link href="/docs/testnet/tokens" className="font-semibold text-link">
              Tokens
            </Link>
            ; what runs today is on{" "}
            <Link href="/live" className="font-semibold text-link">
              What is live
            </Link>
            , and the source is on{" "}
            <Out href="https://github.com/usance-protocol/usance">GitHub</Out>. The technical
            walkthrough video covers the architecture with sources.
          </p>
        </Step>
      </ol>
    </div>
  );
}

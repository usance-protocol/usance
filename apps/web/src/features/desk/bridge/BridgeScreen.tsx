"use client";

import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  LoaderCircle,
  Lock,
  Unplug,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { TESTNET } from "@/config/testnet";
import { fixedPoint, shortAddress } from "@/lib/format";
import { unitsText } from "@usance/sdk";
import { AddAsset } from "../AddAsset";
import { Field, MaxButton } from "../fields";
import { TxPanel } from "../tx/TxPanel";
import { useTransaction } from "../tx/useTransaction";
import { Empty, ICON, Panel, Row, Skeleton, Tag } from "../ui";
import { useClock } from "../useClock";
import { useConnect } from "../WalletControl";
import { useWallet } from "../wallet/useWallet";
import {
  CCTP_DECIMALS,
  CIRCLE,
  DEFAULT_SOURCE,
  SOURCE_CHAINS,
  logoOf,
  type SourceChain,
} from "./config";
import { stellarUnits } from "./encode";
import { readTransfer } from "./message";
import { mintSpec } from "./mint";
import { useBridge, type Bridge } from "./useBridge";

function problem(error: unknown): string {
  if (error instanceof Error) {
    const short: unknown = Reflect.get(error, "shortMessage");
    return typeof short === "string" ? short : error.message;
  }
  return "Something went wrong. Nothing was moved.";
}

function explorerTx(source: SourceChain, hash: string): string | null {
  const base = source.chain.blockExplorers?.default.url;
  return base === undefined ? null : `${base}/tx/${hash}`;
}

function Step({
  n,
  id,
  title,
  done,
  children,
}: {
  n: number;
  id: string;
  title: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <Panel
      id={id}
      title={`${n}. ${title}`}
      action={
        done ? (
          <Tag tone="good">
            <Check className="size-3" {...ICON} /> Done
          </Tag>
        ) : null
      }
    >
      <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">{children}</div>
    </Panel>
  );
}

function ComingSoon() {
  return (
    <section
      aria-labelledby="bridge-soon"
      className="flex flex-col gap-3 border border-rule-strong bg-sunken px-4 py-4 sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Tag tone="warn">
          <Clock className="size-3" {...ICON} /> Coming soon
        </Tag>
        <h2 id="bridge-soon" className="text-[1.0625rem] font-semibold">
          Why the last step is not open on Testnet yet
        </h2>
      </div>
      <p className="text-[0.9375rem] leading-[1.6] text-ink-2">
        Usance&apos;s Testnet markets lend Blend&apos;s test USDC. The Lend vault keeps waiting USDC
        earning in Blend&apos;s Testnet pool, and that pool only takes Blend&apos;s test token. CCTP
        delivers Circle&apos;s own test USDC, which is a different token on Testnet, so USDC moved
        here could not be lent on Usance yet.
      </p>
      <p className="text-[0.9375rem] leading-[1.6] text-ink-2">
        On the live network, Blend and CCTP use the same USDC from Circle, and this page opens in
        full. Until then you can connect your wallet, see your balance and Circle&apos;s fee, and
        prepare your Stellar wallet.
      </p>
    </section>
  );
}

function EvmWalletStep({ bridge }: { bridge: Bridge }) {
  const { evm } = bridge;
  const [error, setError] = useState<string | null>(null);
  if (evm.wallet !== null && evm.address !== null) {
    return (
      <Step n={1} id="bridge-evm" title="Connect your Ethereum wallet" done>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {evm.wallet.info.icon !== "" ? (
              <Image
                src={evm.wallet.info.icon}
                alt=""
                width={32}
                height={32}
                unoptimized
                className="size-8 shrink-0"
              />
            ) : (
              <Wallet aria-hidden="true" className="size-8 shrink-0 text-ink-2" {...ICON} />
            )}
            <div className="flex min-w-0 flex-col">
              <span className="font-semibold">{evm.wallet.info.name}</span>
              <span className="tabular font-mono text-small text-ink-2">
                {shortAddress(evm.address)}
              </span>
            </div>
          </div>
          <Button size="sm" tone="outline" onClick={evm.disconnect}>
            <Unplug className="size-4" {...ICON} /> Disconnect
          </Button>
        </div>
      </Step>
    );
  }
  return (
    <Step n={1} id="bridge-evm" title="Connect your Ethereum wallet" done={false}>
      {evm.wallets.length === 0 ? (
        <p className="text-[0.9375rem] text-ink-2">
          No Ethereum wallet was found in this browser. Install one, such as MetaMask, Rabby or
          Coinbase Wallet, then reload this page.
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {evm.wallets.map((wallet) => (
            <li key={wallet.info.uuid}>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  evm.connect(wallet).catch((reason: unknown) => setError(problem(reason)));
                }}
                className="flex h-12 w-full items-center gap-3 border border-rule-strong bg-ground px-3 text-left font-semibold transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {wallet.info.icon !== "" ? (
                  <Image
                    src={wallet.info.icon}
                    alt=""
                    width={24}
                    height={24}
                    unoptimized
                    className="size-6 shrink-0"
                  />
                ) : (
                  <Wallet aria-hidden="true" className="size-6 shrink-0 text-ink-2" {...ICON} />
                )}
                {wallet.info.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error !== null ? (
        <p role="alert" className="text-small text-loss">
          {error}
        </p>
      ) : null}
    </Step>
  );
}

function AmountStep({ bridge }: { bridge: Bridge }) {
  const { evm, source, onChain, balance, amount, feeBps, maxFee } = bridge;
  const connected = evm.wallet !== null;
  const held = balance.data ?? null;
  const tooMuch = amount !== null && held !== null && amount > held;
  const invalid = (bridge.text !== "" && amount === null) || tooMuch;
  const arrives =
    amount !== null && maxFee !== null && amount > maxFee ? stellarUnits(amount - maxFee) : null;
  const hint = tooMuch
    ? `You hold ${unitsText(held ?? BigInt(0), CCTP_DECIMALS)} USDC on ${source.name}.`
    : bridge.text !== "" && amount === null
      ? "Enter an amount with at most 6 decimals."
      : connected && onChain && held !== null
        ? `You hold ${unitsText(held, CCTP_DECIMALS)} USDC on ${source.name}.`
        : `Circle's USDC on ${source.name}.`;
  return (
    <Step n={2} id="bridge-amount" title="Choose the chain and amount" done={false}>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[0.9375rem] font-semibold">From</legend>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {SOURCE_CHAINS.map((item) => (
            <label
              key={item.key}
              className={`flex h-12 cursor-pointer items-center gap-3 border px-3 py-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${item.key === source.key ? "border-accent bg-raised" : "border-rule-strong bg-ground"}`}
            >
              <input
                type="radio"
                name="bridge-chain"
                checked={item.key === source.key}
                onChange={() => bridge.chooseChain(item.key)}
                className="size-4 shrink-0 accent-[var(--color-accent)]"
              />
              <Image src={logoOf(item)} alt="" width={24} height={24} className="size-6 shrink-0" />
              <span
                className={`min-w-0 text-[0.9375rem] ${item.key === source.key ? "font-semibold" : ""}`}
              >
                {item.name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {connected && !onChain ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-rule bg-sunken px-3 py-2.5">
          <p className="text-small text-ink-2">Your wallet is on another network.</p>
          <Button
            size="sm"
            tone="outline"
            disabled={bridge.switchChain.isPending}
            onClick={() => bridge.switchChain.mutate()}
          >
            {bridge.switchChain.isPending ? (
              <LoaderCircle className="size-4 animate-spin" {...ICON} />
            ) : null}
            Switch to {source.name}
          </Button>
        </div>
      ) : null}
      {bridge.switchChain.isError ? (
        <p role="alert" className="text-small text-loss">
          {problem(bridge.switchChain.error)}
        </p>
      ) : null}
      <Field
        id="bridge-amount-input"
        label="Amount"
        hint={hint}
        suffix="USDC"
        value={bridge.text}
        onChange={bridge.setText}
        invalid={invalid}
        action={
          held !== null && held > BigInt(0) ? (
            <MaxButton onClick={() => bridge.setText(unitsText(held, CCTP_DECIMALS))}>
              Max
            </MaxButton>
          ) : null
        }
      />
      <dl className="flex flex-col border border-rule bg-raised px-4">
        <Row term="Circle's fee">
          {feeBps.isPending ? (
            <Skeleton className="h-4 w-16" />
          ) : feeBps.isError ? (
            <span className="text-loss">Not available</span>
          ) : maxFee === null ? (
            `${feeBps.data / 100}% of the amount`
          ) : (
            `${unitsText(maxFee, CCTP_DECIMALS)} USDC`
          )}
        </Row>
        <Row term="Arrives on Stellar" strong>
          {arrives === null ? "—" : `${fixedPoint(arrives, TESTNET.usdcDecimals, 2)} USDC`}
        </Row>
        <Row term="Usually takes">{source.minutes}</Row>
      </dl>
    </Step>
  );
}

function StellarStep({ bridge, address }: { bridge: Bridge; address: string }) {
  const wallet = useWallet();
  const { trustline } = bridge;
  const ready = trustline.data !== undefined && trustline.data !== "no-trustline";
  return (
    <Step n={3} id="bridge-stellar" title="Prepare your Stellar wallet" done={ready}>
      <div className="flex flex-col gap-1.5">
        <span className="text-small text-ink-2">The USDC arrives at your Stellar address</span>
        <div className="flex items-center gap-2">
          <code className="min-w-0 font-mono text-small break-all">{address}</code>
          <CopyButton value={address} label="your Stellar address" size="sm" />
        </div>
      </div>
      {wallet.network === "other" ? (
        <p role="alert" className="text-small text-loss">
          Switch your Stellar wallet to Testnet before moving USDC.
        </p>
      ) : null}
      {trustline.isPending ? (
        <Skeleton className="h-9 w-56" />
      ) : trustline.isError ? (
        <p role="alert" className="text-small text-loss">
          Your Stellar wallet could not be read. Try again in a moment.
        </p>
      ) : ready ? (
        <p className="text-[0.9375rem] text-ink-2">
          Circle&apos;s USDC is in your wallet, so the transfer can be delivered.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-[34rem] text-[0.9375rem] text-ink-2">
            Add Circle&apos;s USDC to your Stellar wallet first. Without it, Stellar cannot deliver
            the USDC. On Testnet it sits next to Blend&apos;s test USDC as a second line.
          </p>
          <AddAsset address={address} code={CIRCLE.usdc.code} issuer={CIRCLE.usdc.issuer} />
        </div>
      )}
    </Step>
  );
}

function MoveStep({ bridge, address }: { bridge: Bridge; address: string }) {
  const wallet = useWallet();
  const { evm, amount, enabled, burn, burnStep, source, trustline } = bridge;
  const blocker = !enabled
    ? "Coming soon on Testnet"
    : evm.wallet === null
      ? "Connect an Ethereum wallet"
      : !bridge.onChain
        ? `Switch to ${source.name}`
        : amount === null || amount <= BigInt(0)
          ? "Enter an amount"
          : trustline.data === "no-trustline" || trustline.data === undefined
            ? "Prepare your Stellar wallet"
            : wallet.network === "other"
              ? "Switch your Stellar wallet to Testnet"
              : null;
  return (
    <Step n={4} id="bridge-move" title="Move the USDC" done={false}>
      <p className="text-[0.9375rem] text-ink-2">
        Your Ethereum wallet asks you to approve the USDC, then to send it to Circle, which burns it
        on {source.name}. You pay {source.name}&apos;s network fee. When Circle confirms the burn,
        you sign once more on Stellar to receive the USDC at{" "}
        <span className="font-mono">{shortAddress(address)}</span>, and pay that small XLM fee.
      </p>
      <Button
        size="lg"
        full
        disabled={blocker !== null || burn.isPending}
        onClick={() => burn.mutate()}
      >
        {!enabled ? <Lock className="size-4" {...ICON} /> : null}
        {burn.isPending ? <LoaderCircle className="size-4 animate-spin" {...ICON} /> : null}
        {burnStep === "approving"
          ? "Approve in your wallet"
          : burnStep === "burning"
            ? "Confirm the transfer in your wallet"
            : (blocker ?? `Move ${unitsText(amount ?? BigInt(0), CCTP_DECIMALS)} USDC to Stellar`)}
      </Button>
      {burn.isError ? (
        <p role="alert" className="text-small text-loss">
          {problem(burn.error)}
        </p>
      ) : null}
    </Step>
  );
}

function MintStep({
  address,
  message,
  attestation,
  onDone,
}: {
  address: string;
  message: string;
  attestation: string;
  onDone: () => void;
}) {
  const wallet = useWallet();
  const [done, setDone] = useState(false);
  let transfer: ReturnType<typeof readTransfer> | null = null;
  let refused: string | null = null;
  try {
    transfer = readTransfer(message);
  } catch (error) {
    refused = problem(error);
  }
  const arriving =
    transfer === null
      ? ""
      : `${fixedPoint(stellarUnits(transfer.amount - transfer.fee), 7, 2)} USDC`;
  const tx = useTransaction(address, {
    label: `Receive ${arriving} on Stellar`,
    ...mintSpec(message, attestation),
    invalidate: [
      ["desk", address],
      ["bridge", "trustline", address],
    ],
    onConfirmed: () => setDone(true),
  });
  if (transfer === null) {
    return (
      <p role="alert" className="text-small text-loss">
        {refused}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col border border-rule bg-raised px-4">
        <Row term="Recipient">
          <span className="font-mono">{shortAddress(transfer.recipient)}</span>
        </Row>
        <Row term="Arrives" strong>
          {arriving}
        </Row>
      </dl>
      {transfer.recipient !== address ? (
        <p className="text-small text-ink-2">
          This transfer is for another Stellar address. Anyone may deliver it; the USDC still goes
          to that address.
        </p>
      ) : null}
      <TxPanel
        state={tx.state}
        fee={tx.fee}
        blocker={wallet.network === "other" ? "Switch your wallet to Testnet" : null}
        idleLabel="Receive the USDC on Stellar"
        review={
          <dl className="flex flex-col">
            <Row term="You receive" strong>
              {arriving}
            </Row>
          </dl>
        }
        onStart={tx.start}
        onConfirm={tx.confirm}
        onReset={tx.reset}
        doneAction={
          done ? (
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/desk/lend" size="lg" arrow>
                Lend USDC
              </ButtonLink>
              <Button size="lg" tone="outline" onClick={onDone}>
                Move more
              </Button>
            </div>
          ) : undefined
        }
      />
    </div>
  );
}

function ArriveStep({ bridge, address }: { bridge: Bridge; address: string }) {
  const now = useClock();
  const { pending, pendingSource, attestation } = bridge;
  if (pending === null || pendingSource === null) return null;
  const elapsed = Math.max(0, now - Math.floor(pending.at / 1000));
  const link = explorerTx(pendingSource, pending.burnHash);
  const ready = attestation.data?.state === "ready" ? attestation.data : null;
  return (
    <Step n={5} id="bridge-arrive" title="Receive it on Stellar" done={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 text-small">
        <span className="text-ink-2">
          Burned on {pendingSource.name}
          {link !== null ? (
            <>
              {" "}
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-link underline-offset-4 hover:underline"
              >
                {shortAddress(pending.burnHash, 8, 6)}
                <ExternalLink className="size-3" {...ICON} />
                <span className="sr-only"> (opens the explorer)</span>
              </a>
            </>
          ) : null}
        </span>
      </div>
      {ready === null ? (
        <div className="flex items-center gap-3" role="status" aria-live="polite">
          <LoaderCircle className="size-5 animate-spin text-link" {...ICON} />
          <p className="text-[0.9375rem]">
            Waiting for Circle to confirm the burn.{" "}
            <span className="tabular text-ink-2">
              {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} so far,{" "}
              {pendingSource.minutes} in total.
            </span>{" "}
            You can close this page and come back.
          </p>
        </div>
      ) : (
        <MintStep
          address={address}
          message={ready.message}
          attestation={ready.attestation}
          onDone={bridge.finish}
        />
      )}
      {attestation.isError ? (
        <p role="alert" className="text-small text-loss">
          Circle could not be reached. The page keeps trying.
        </p>
      ) : null}
    </Step>
  );
}

function FinishTransfer({ bridge }: { bridge: Bridge }) {
  const [chain, setChain] = useState(DEFAULT_SOURCE.key);
  const [hash, setHash] = useState("");
  const valid = /^0x[0-9a-fA-F]{64}$/.test(hash.trim());
  return (
    <details className="border border-rule bg-raised">
      <summary className="cursor-pointer px-4 py-3.5 text-[0.9375rem] font-semibold sm:px-5">
        Finish a transfer started elsewhere
      </summary>
      <form
        className="flex flex-col gap-3 border-t border-rule px-4 py-4 sm:px-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) bridge.follow(chain, hash.trim());
        }}
      >
        <p className="text-small text-ink-2">
          Paste the hash of a burn sent to Stellar through Circle&apos;s forwarder. The Desk waits
          for Circle&apos;s confirmation and lets you deliver it.
        </p>
        <label className="flex flex-col gap-1.5 text-small font-semibold">
          Chain
          <select
            value={chain}
            onChange={(event) => setChain(event.target.value)}
            className="h-11 border border-rule-strong bg-ground px-3 font-normal"
          >
            {SOURCE_CHAINS.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-small font-semibold">
          Burn transaction hash
          <input
            value={hash}
            onChange={(event) => setHash(event.target.value)}
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={hash !== "" && !valid}
            className="h-11 border border-rule-strong bg-ground px-3 font-mono font-normal"
          />
        </label>
        <Button size="md" tone="outline" disabled={!valid} type="submit" className="self-start">
          Follow this transfer <ArrowRight className="size-4" {...ICON} />
        </Button>
      </form>
    </details>
  );
}

function HowItWorks() {
  return (
    <Panel id="bridge-how" title="How it works">
      <ol className="flex list-decimal flex-col gap-2.5 py-4 pr-4 pl-9 text-[0.9375rem] leading-[1.55] text-ink-2 sm:pr-5">
        <li>Circle burns your USDC on the chain you pick. Nothing is wrapped.</li>
        <li>Circle signs the burn once the chain has finished it, from seconds to minutes.</li>
        <li>
          Circle&apos;s Stellar forwarder mints the same amount and sends it to your Stellar
          address.
        </li>
        <li>You pay each chain&apos;s network fee. Usance never holds the USDC.</li>
      </ol>
    </Panel>
  );
}

function Aside({ children }: { children: ReactNode }) {
  return (
    <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:order-2">{children}</aside>
  );
}

const LAYOUT = "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,25rem)] lg:gap-6";

function BridgeFlow({ address }: { address: string }) {
  const bridge = useBridge(address);
  return (
    <div className={LAYOUT}>
      <Aside>
        {!bridge.enabled ? <ComingSoon /> : null}
        <HowItWorks />
        {bridge.pending === null ? <FinishTransfer bridge={bridge} /> : null}
      </Aside>
      <div className="flex min-w-0 flex-col gap-4 lg:order-1">
        {bridge.pending !== null ? <ArriveStep bridge={bridge} address={address} /> : null}
        <EvmWalletStep bridge={bridge} />
        <AmountStep bridge={bridge} />
        <StellarStep bridge={bridge} address={address} />
        <MoveStep bridge={bridge} address={address} />
      </div>
    </div>
  );
}

export function BridgeScreen() {
  const wallet = useWallet();
  const connect = useConnect();
  if (wallet.status === "checking") return <Skeleton className="h-64" />;
  if (wallet.address === null) {
    return (
      <div className={LAYOUT}>
        <Aside>
          <ComingSoon />
          <HowItWorks />
        </Aside>
        <div className="flex min-w-0 flex-col gap-4 lg:order-1">
          <Empty
            title="Connect your Stellar wallet"
            icon={Wallet}
            action={
              <Button size="md" onClick={connect}>
                <Wallet className="size-4" {...ICON} /> Connect wallet
              </Button>
            }
          >
            The USDC you move arrives at the Stellar address you connect.
          </Empty>
        </div>
      </div>
    );
  }
  return <BridgeFlow key={wallet.address} address={wallet.address} />;
}

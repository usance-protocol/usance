"use client";

import { useQuery } from "@tanstack/react-query";
import type { Calendar } from "@usance/api-schema";
import {
  commitment as commitmentOf,
  lendVault as vaultContract,
  newSalt,
  sealRate,
  parseRate,
  parseUnits,
  unitsText,
} from "@usance/sdk";
import { useState } from "react";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark } from "@/features/market";
import { fixedPoint, utcTime } from "@/lib/format";
import { ActionSheet } from "./ActionSheet";
import { build, refusalOf } from "./actions";
import {
  deskKeys,
  held,
  readBalances,
  readCalendars,
  readHistory,
  readVaultEmissions,
  readVaultValue,
} from "./data";
import { saveSecret, toHex } from "./secrets";
import { TxPanel } from "./tx/TxPanel";
import { useTransaction } from "./tx/useTransaction";
import { days, ICON, Change, Empty, Panel, Row, Skeleton, Stat, Stats, Tag } from "./ui";
import { nextSlot, type Slot } from "./slots";
import { useClock } from "./useClock";
import { useConnect } from "./WalletControl";
import { useWallet } from "./wallet/useWallet";

const usdc = (value: bigint, places = 2) => `${fixedPoint(value, 7, places)} USDC`;

type Mode = "deposit" | "withdraw";

function MoveMoney({ address, value, shares }: { address: string; value: bigint; shares: bigint }) {
  const wallet = useWallet();
  const [mode, setMode] = useState<Mode>("deposit");
  const [text, setText] = useState("");
  const balances = useQuery({
    queryKey: deskKeys.balances(address),
    queryFn: () => readBalances(address),
    refetchInterval: 30_000,
  });
  const amount = parseUnits(text, 7);
  const wallet_usdc = balances.data?.usdc;
  const bTokens =
    mode === "withdraw" && amount !== null && value > BigInt(0)
      ? amount >= value
        ? shares
        : (amount * shares) / value
      : BigInt(0);
  const blocker = (() => {
    if (wallet.network === "other") return "Switch your wallet to Testnet";
    if (amount === null || amount === BigInt(0)) return "Enter an amount";
    if (mode === "deposit" && (wallet_usdc === "no-trustline" || held(wallet_usdc) < amount))
      return "Not enough USDC in your wallet";
    if (mode === "withdraw" && amount > value) return "That is more than you hold in the vault";
    return null;
  })();
  const label =
    mode === "deposit"
      ? `Deposit ${usdc(amount ?? BigInt(0))} into the lend vault`
      : `Withdraw ${usdc(amount ?? BigInt(0))} from the lend vault`;
  const tx = useTransaction(address, {
    label,
    ...(mode === "deposit" ? build.deposit(amount ?? BigInt(0)) : build.withdraw(bTokens)),
    invalidate: [["desk", address]],
  });
  const editable = tx.state.status === "idle";
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
      <section
        aria-labelledby="move-heading"
        className="flex flex-col gap-6 border border-rule bg-raised p-4 sm:p-6"
      >
        <h2 id="move-heading" className="sr-only">
          Deposit or withdraw
        </h2>
        <div
          role="tablist"
          aria-label="Deposit or withdraw"
          className="grid grid-cols-2 border border-rule-strong"
        >
          {(["deposit", "withdraw"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={mode === item}
              disabled={!editable}
              onClick={() => {
                setMode(item);
                setText("");
              }}
              className={`h-12 font-semibold transition-colors ${mode === item ? "bg-ink text-ground" : "text-ink-2 hover:bg-sunken"}`}
            >
              {item === "deposit" ? "Deposit" : "Withdraw"}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <label htmlFor="vault-amount" className="font-semibold">
              {mode === "deposit" ? "Amount to deposit" : "Amount to withdraw"}
            </label>
            <button
              type="button"
              disabled={!editable}
              onClick={() => setText(unitsText(mode === "deposit" ? held(wallet_usdc) : value, 7))}
              className="text-small font-semibold text-link hover:underline"
            >
              {mode === "deposit" ? "Use all" : "Withdraw all"}
            </button>
          </div>
          <div className="flex h-14 items-center border border-rule-strong bg-ground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
            <input
              id="vault-amount"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              disabled={!editable}
              onChange={(event) => setText(event.target.value)}
              placeholder="0"
              className="tabular h-full min-w-0 flex-1 bg-transparent px-4 text-[1.375rem] font-semibold outline-none placeholder:text-ink-3"
            />
            <span className="mono-87 px-4 font-mono text-[12px] tracking-[0.08em] text-ink-2 uppercase">
              USDC
            </span>
          </div>
          <p className="text-small text-ink-2">
            {mode === "deposit"
              ? `You hold ${wallet_usdc === "no-trustline" ? "no USDC trustline" : usdc(held(wallet_usdc))}. Deposits earn in Blend until an offer is matched.`
              : "Withdrawals are never paused. If Blend's pool is fully lent, the withdrawal waits until it has cash."}
          </p>
        </div>
        <dl className="flex flex-col border-t border-rule pt-2">
          <Row term="In the vault" strong>
            {amount === null ? (
              usdc(value)
            ) : (
              <Change
                before={usdc(value)}
                after={usdc(
                  mode === "deposit" ? value + amount : value > amount ? value - amount : BigInt(0)
                )}
              />
            )}
          </Row>
          {mode === "withdraw" ? (
            <Row term="Vault shares burnt">{fixedPoint(bTokens, 7, 4)}</Row>
          ) : null}
        </dl>
      </section>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <TxPanel
          state={tx.state}
          fee={tx.fee}
          blocker={blocker}
          idleLabel={mode === "deposit" ? "Review deposit" : "Review withdrawal"}
          review={
            <dl className="flex flex-col">
              <Row term="Action" strong>
                {label}
              </Row>
            </dl>
          }
          onStart={tx.start}
          onConfirm={tx.confirm}
          onReset={() => {
            tx.reset();
            setText("");
          }}
        />
      </div>
    </div>
  );
}

function QueueSheet({
  calendar,
  slot,
  address,
  value,
  onClose,
}: {
  calendar: Calendar;
  slot: Slot;
  address: string;
  value: bigint;
  onClose: () => void;
}) {
  const wallet = useWallet();
  const [text, setText] = useState("");
  const [rateText, setRateText] = useState("");
  const [salt] = useState<Uint8Array>(() => newSalt());
  const amount = parseUnits(text, 7);
  const rate = parseRate(rateText);
  const collateral = tokenOf(calendar.schedule.collateral_token);
  const key = { scheduleId: calendar.scheduleId, slot: slot.slot };
  const commitment = () =>
    commitmentOf({
      networkPassphrase: TESTNET.networkPassphrase,
      auction: TESTNET.contracts.auction,
      key,
      owner: TESTNET.contracts.lendVault,
      side: "Offer",
      rateTick: rate ?? 0,
      salt,
    });
  const blocker = (() => {
    if (wallet.network === "other") return "Switch your wallet to Testnet";
    if (amount === null || amount === BigInt(0)) return "Enter an amount";
    if (amount > value) return "More than you hold in the vault";
    if (rate === null || rate < 1) return "Enter a rate";
    return null;
  })();
  const label = `Queue a ${usdc(amount ?? BigInt(0))} offer for the ${collateral.code} ${calendar.schedule.term_days}-day auction`;
  const tx = useTransaction(address, {
    label,
    errors: vaultContract.Error,
    refusal: refusalOf,
    build: async (owner, at) => {
      const sealed = await sealRate({ rateTick: rate ?? 0, salt, commitEnd: slot.commitEnd });
      return build
        .queue(calendar.scheduleId, slot.slot, amount ?? BigInt(0), commitment(), sealed)
        .build(owner, at);
    },
    beforeSign: (owner, at) =>
      saveSecret(owner, {
        commitment: toHex(commitment()),
        auctionId: null,
        calendar: key,
        side: "Offer",
        rateTick: rate ?? 0,
        salt: toHex(salt),
        automatic: true,
        amount: (amount ?? BigInt(0)).toString(),
        at,
      }),
    invalidate: [["desk", address]],
  });
  return (
    <ActionSheet
      open
      onClose={onClose}
      title="Queue a sealed offer"
      lead="The vault commits this offer for you when the auction opens, and the keeper reveals it automatically. Until then your USDC keeps earning in Blend."
    >
      <dl className="flex flex-col border border-rule bg-raised px-4">
        <Row term="Market">
          {collateral.code}, {days(calendar.schedule.term_days)}
        </Row>
        <Row term="Auction opens">{utcTime(slot.commitStart)}</Row>
        <Row term="Orders close">{utcTime(slot.commitEnd)}</Row>
      </dl>
      <div className="flex flex-col gap-4">
        {[
          { id: "queue-amount", label: "Amount", value: text, set: setText, suffix: "USDC" },
          {
            id: "queue-rate",
            label: "Lowest rate you accept",
            value: rateText,
            set: setRateText,
            suffix: "% a year",
          },
        ].map((field) => (
          <div key={field.id} className="flex flex-col gap-2">
            <label htmlFor={field.id} className="font-semibold">
              {field.label}
            </label>
            <div className="flex h-12 items-center border border-rule-strong bg-ground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
              <input
                id={field.id}
                inputMode="decimal"
                autoComplete="off"
                value={field.value}
                disabled={tx.state.status !== "idle"}
                onChange={(event) => field.set(event.target.value)}
                placeholder="0"
                className="tabular h-full min-w-0 flex-1 bg-transparent px-4 text-[1.125rem] font-semibold outline-none placeholder:text-ink-3"
              />
              <span className="mono-87 px-4 font-mono text-[12px] tracking-[0.08em] text-ink-2 uppercase">
                {field.suffix}
              </span>
            </div>
          </div>
        ))}
      </div>
      <TxPanel
        state={tx.state}
        fee={tx.fee}
        blocker={blocker}
        idleLabel="Review queued offer"
        review={
          <dl className="flex flex-col">
            <Row term="Action" strong>
              {label}
            </Row>
            <Row term="Reveal">Automatic, by the keeper</Row>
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

function SimpleAction({
  address,
  label,
  title,
  lead,
  action,
  onClose,
}: {
  address: string;
  label: string;
  title: string;
  lead: string;
  action: ReturnType<typeof build.claimBlnd>;
  onClose: () => void;
}) {
  const wallet = useWallet();
  const tx = useTransaction(address, { label, ...action, invalidate: [["desk", address]] });
  return (
    <ActionSheet open onClose={onClose} title={title} lead={lead}>
      <TxPanel
        state={tx.state}
        fee={tx.fee}
        blocker={wallet.network === "other" ? "Switch your wallet to Testnet" : null}
        idleLabel="Review"
        review={
          <dl className="flex flex-col">
            <Row term="Action" strong>
              {label}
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

function Connected({ address }: { address: string }) {
  const now = useClock();
  const [sheet, setSheet] = useState<
    | { kind: "queue"; calendar: Calendar; slot: Slot }
    | { kind: "cancel"; scheduleId: number; slot: number }
    | { kind: "take"; seriesId: number }
    | { kind: "blnd" }
    | null
  >(null);
  const value = useQuery({
    queryKey: [...deskKeys.vault(address), "value"],
    queryFn: () => readVaultValue(address),
    refetchInterval: 30_000,
  });
  const emissions = useQuery({
    queryKey: [...deskKeys.vault(address), "emissions"],
    queryFn: readVaultEmissions,
    refetchInterval: 60_000,
  });
  const history = useQuery({
    queryKey: deskKeys.history(address),
    queryFn: () => readHistory(address),
    refetchInterval: 15_000,
  });
  const calendars = useQuery({
    queryKey: deskKeys.calendars(),
    queryFn: readCalendars,
    refetchInterval: 60_000,
  });
  if (value.isPending || history.isPending) return <Skeleton className="h-96" />;
  if (value.isError || history.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 border border-loss/50 bg-raised p-6"
      >
        <Tag tone="bad">Not read</Tag>
        <p className="font-semibold">The vault could not be read just now.</p>
        <Button
          size="sm"
          tone="outline"
          onClick={() => void Promise.all([value.refetch(), history.refetch()])}
        >
          Try again
        </Button>
      </div>
    );
  }
  const vault = history.data.vault;
  const shares = vault === null ? BigInt(0) : BigInt(vault.bTokens);
  const queued = vault?.queued ?? [];
  const claims = vault?.claims ?? [];
  const calendarById = new Map((calendars.data ?? []).map((item) => [item.scheduleId, item]));
  return (
    <div className="flex flex-col gap-8">
      <Stats>
        <Stat
          label="In the vault"
          value={usdc(value.data)}
          detail="Earning in Blend while it waits"
        />
        <Stat
          label="Vault shares"
          value={fixedPoint(shares, 7, 2)}
          detail="Blend b-tokens held for you"
        />
        <Stat
          label="Queued offers"
          value={queued.length}
          detail="Committed for you when each auction opens"
        />
        <Stat
          label="BLND paid"
          value={fixedPoint(vault === null ? BigInt(0) : BigInt(vault.blndPaid), 7, 2)}
          emphasis
          detail={
            emissions.data?.claimed === BigInt(0) ? (
              "Blend has paid the vault no BLND so far"
            ) : (
              <button
                type="button"
                onClick={() => setSheet({ kind: "blnd" })}
                className="font-semibold text-ground underline underline-offset-4"
              >
                Claim BLND
              </button>
            )
          }
        />
      </Stats>
      <MoveMoney address={address} value={value.data} shares={shares} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel
          id="queue-heading"
          title="Queue an offer"
          note="Pick a market; the offer goes into its next auction"
        >
          {calendars.isPending ? (
            <div className="p-5">
              <Skeleton className="h-40" />
            </div>
          ) : (calendars.data ?? []).length === 0 ? (
            <Empty title="No calendar is running.">
              Calendars open auctions on a schedule; none is active right now.
            </Empty>
          ) : (
            <ul className="flex flex-col">
              {(calendars.data ?? []).map((calendar) => {
                const slot = nextSlot(calendar, now);
                const code = tokenOf(calendar.schedule.collateral_token).code;
                return (
                  <li
                    key={calendar.scheduleId}
                    className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 last:border-b-0 sm:px-5"
                  >
                    <span className="flex items-center gap-3">
                      <AssetMark code={code} size={28} />
                      <span className="flex flex-col">
                        <span className="font-semibold">
                          {code} · {days(calendar.schedule.term_days)}
                        </span>
                        <span className="text-small text-ink-2">
                          {slot === null
                            ? "No more auctions on this calendar"
                            : `Next opens ${utcTime(slot.commitStart)}`}
                        </span>
                      </span>
                    </span>
                    <Button
                      size="sm"
                      tone="outline"
                      disabled={slot === null || value.data === BigInt(0)}
                      onClick={() => slot !== null && setSheet({ kind: "queue", calendar, slot })}
                    >
                      Queue
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <div className="flex flex-col gap-6">
          <Panel id="queued-heading" title="Your queued offers">
            {queued.length === 0 ? (
              <Empty title="Nothing queued.">
                Queue an offer and it waits here until its auction opens.
              </Empty>
            ) : (
              <ul className="flex flex-col">
                {queued.map((item) => {
                  const calendar = calendarById.get(item.scheduleId);
                  return (
                    <li
                      key={`${item.scheduleId}-${item.slot}`}
                      className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 last:border-b-0 sm:px-5"
                    >
                      <span className="flex flex-col">
                        <span className="tabular font-semibold">{usdc(BigInt(item.amount))}</span>
                        <span className="text-small text-ink-2">
                          {calendar === undefined
                            ? `Calendar ${item.scheduleId}`
                            : `${tokenOf(calendar.schedule.collateral_token).code} ${calendar.schedule.term_days}-day`}
                          , auction {item.slot + 1} on its calendar
                        </span>
                      </span>
                      <Button
                        size="sm"
                        tone="outline"
                        onClick={() =>
                          setSheet({ kind: "cancel", scheduleId: item.scheduleId, slot: item.slot })
                        }
                      >
                        Cancel
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <Panel
            id="claims-heading"
            title="Claims held by the vault"
            note="Matured claims are redeemed back into the vault automatically"
          >
            {claims.length === 0 ? (
              <Empty title="No claims.">
                When a vault offer is matched, its claims are held here until the loan ends.
              </Empty>
            ) : (
              <ul className="flex flex-col">
                {claims.map((item) => (
                  <li
                    key={item.seriesId}
                    className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 last:border-b-0 sm:px-5"
                  >
                    <span className="flex flex-col">
                      <span className="tabular font-semibold">{usdc(BigInt(item.claims))}</span>
                      <span className="text-small text-ink-2">Auction {item.seriesId}</span>
                    </span>
                    <Button
                      size="sm"
                      tone="outline"
                      onClick={() => setSheet({ kind: "take", seriesId: item.seriesId })}
                    >
                      Take out
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      {sheet?.kind === "queue" ? (
        <QueueSheet
          calendar={sheet.calendar}
          slot={sheet.slot}
          address={address}
          value={value.data}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet?.kind === "cancel" ? (
        <SimpleAction
          address={address}
          onClose={() => setSheet(null)}
          title="Cancel this queued offer"
          lead="The amount stays in the vault, earning in Blend."
          label={`Cancel the queued offer for calendar ${sheet.scheduleId}, auction ${sheet.slot + 1}`}
          action={build.cancelQueued(sheet.scheduleId, sheet.slot)}
        />
      ) : null}
      {sheet?.kind === "take" ? (
        <SimpleAction
          address={address}
          onClose={() => setSheet(null)}
          title="Take your claims out"
          lead="The claim tokens move to your wallet, where you can redeem them yourself after maturity or hold them."
          label={`Take claims on auction ${sheet.seriesId} out of the vault`}
          action={build.takeClaims(sheet.seriesId)}
        />
      ) : null}
      {sheet?.kind === "blnd" ? (
        <SimpleAction
          address={address}
          onClose={() => setSheet(null)}
          title="Claim BLND"
          lead="BLND that Blend paid on your vault deposits, passed through in full."
          label="Claim BLND from the lend vault"
          action={build.claimBlnd()}
        />
      ) : null}
    </div>
  );
}

export function VaultScreen() {
  const wallet = useWallet();
  const connect = useConnect();
  if (wallet.status === "checking") return <Skeleton className="h-96" />;
  if (wallet.address === null) {
    return (
      <div className="flex flex-col items-start gap-4 border border-rule bg-raised p-6 sm:p-8">
        <p className="text-[1.25rem] font-semibold">Connect a wallet to use the lend vault.</p>
        <p className="max-w-[36rem] text-ink-2">
          Deposit USDC once; it earns in Blend until you queue an offer and it is matched in an
          auction. Withdrawals are never paused.
        </p>
        <Button size="lg" onClick={connect}>
          <Wallet className="size-4" {...ICON} /> Connect wallet
        </Button>
      </div>
    );
  }
  return <Connected address={wallet.address} />;
}

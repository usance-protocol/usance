"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Circle, Coins, LoaderCircle, Wallet, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { TESTNET } from "@/config/testnet";
import { AssetMark } from "@/features/market";
import { fixedPoint } from "@/lib/format";
import { deskKeys, readBalances } from "./data";
import { missingStandIns, requestStandIns, STAND_INS } from "./faucet";
import { explain } from "./tx/errors";
import { waitConfirmed } from "./tx/network";
import { ICON } from "./ui";
import { useConnect } from "./WalletControl";
import { signTransaction } from "./wallet/session";
import { addTrustlines } from "./wallet/trustline";
import { useWallet } from "./wallet/useWallet";

type Stage = "trust" | "send" | "confirm";
type Progress = { stage: Stage | "done"; failed: Stage | null; hash: string | null };

const STAGES: { id: Stage; label: string }[] = [
  { id: "trust", label: "Add the assets to your wallet" },
  { id: "send", label: "The faucet sends 1,000 of each" },
  { id: "confirm", label: "Confirmed on Testnet" },
];

const ORDER: Stage[] = ["trust", "send", "confirm"];

function StageRow({ id, label, progress }: { id: Stage; label: string; progress: Progress }) {
  const at = progress.stage === "done" ? ORDER.length : ORDER.indexOf(progress.stage);
  const mine = ORDER.indexOf(id);
  const state =
    progress.failed === id ? "failed" : mine < at ? "done" : mine === at ? "active" : "waiting";
  return (
    <li className="flex items-center gap-3 text-small">
      <span
        className={`grid size-6 shrink-0 place-items-center border ${state === "done" ? "border-gain bg-gain text-ground" : state === "failed" ? "border-loss text-loss" : state === "active" ? "border-accent text-link" : "border-rule-strong text-ink-2"}`}
      >
        {state === "done" ? (
          <Check className="size-3.5" {...ICON} />
        ) : state === "failed" ? (
          <X className="size-3.5" {...ICON} />
        ) : state === "active" ? (
          <LoaderCircle className="size-3.5 motion-safe:animate-spin" {...ICON} />
        ) : (
          <Circle className="size-2" {...ICON} />
        )}
      </span>
      <span className={state === "waiting" ? "text-ink-2" : "font-semibold"}>{label}</span>
    </li>
  );
}

export function CollateralFaucet() {
  const wallet = useWallet();
  const connect = useConnect();
  const queries = useQueryClient();
  const address = wallet.address;
  const [progress, setProgress] = useState<Progress | null>(null);
  const balances = useQuery({
    queryKey: deskKeys.balances(address ?? "none"),
    queryFn: () => readBalances(address ?? ""),
    enabled: address !== null,
  });
  const run = useMutation({
    mutationFn: async (owner: string) => {
      const current = await readBalances(owner);
      const missing = missingStandIns(current);
      setProgress({ stage: "trust", failed: null, hash: null });
      if (missing.length > 0) {
        await addTrustlines(owner, missing, (xdr) => signTransaction(xdr, owner));
      }
      setProgress({ stage: "send", failed: null, hash: null });
      const grant = await requestStandIns(owner);
      setProgress({ stage: "confirm", failed: null, hash: grant.hash });
      await waitConfirmed(grant.hash);
      setProgress({ stage: "done", failed: null, hash: grant.hash });
      await queries.invalidateQueries({ queryKey: ["desk", owner] });
    },
    onSuccess: () => toast.success("1,000 tUSDY, tBENJI and tUSDM1 are in your wallet"),
    onError: (error) => {
      console.error("the collateral faucet failed", error);
      setProgress((last) =>
        last === null || last.stage === "done" ? last : { ...last, failed: last.stage }
      );
      toast.error("No collateral was sent", { description: explain(error, null) });
    },
  });

  if (address === null) {
    return (
      <div className="flex flex-col gap-3 border border-rule bg-raised p-5">
        <p className="text-small text-ink-2">
          Connect the wallet you will test with. The faucet sends to that address.
        </p>
        <Button size="md" onClick={connect} className="w-fit">
          <Wallet className="size-4" {...ICON} /> Connect wallet
        </Button>
      </div>
    );
  }

  const blocker = wallet.network === "other" ? "Switch your wallet to Testnet" : null;
  const missing = balances.data === undefined ? [] : missingStandIns(balances.data);
  return (
    <div className="flex flex-col gap-5 border border-rule bg-raised p-5">
      <ul className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
        {STAND_INS.map((item) => {
          const holding = balances.data?.collateral[item.id];
          return (
            <li key={item.id} className="flex items-center gap-3 bg-ground p-3">
              <AssetMark code={item.code} size={28} />
              <span className="flex min-w-0 flex-col">
                <span className="text-small font-semibold">{item.code}</span>
                <span className="tabular truncate text-small text-ink-2">
                  {holding === undefined
                    ? "…"
                    : holding === "no-trustline"
                      ? "Not in your wallet yet"
                      : fixedPoint(holding, item.decimals, 2)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {progress !== null ? (
        <ol className="flex flex-col gap-2.5" aria-live="polite">
          {STAGES.map((stage) => (
            <StageRow key={stage.id} id={stage.id} label={stage.label} progress={progress} />
          ))}
        </ol>
      ) : null}
      {progress?.hash ? (
        <a
          href={`${TESTNET.explorer}/tx/${progress.hash}`}
          target="_blank"
          rel="noreferrer"
          className="w-fit text-small text-link underline-offset-4 hover:underline"
        >
          See the faucet&apos;s transaction in the explorer
        </a>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="md"
          disabled={blocker !== null || run.isPending}
          onClick={() => run.mutate(address)}
        >
          {run.isPending ? (
            <LoaderCircle className="size-4 motion-safe:animate-spin" {...ICON} />
          ) : (
            <Coins className="size-4" {...ICON} />
          )}
          {blocker ?? (run.isPending ? "Working…" : "Get test collateral")}
        </Button>
        <span className="text-small text-ink-2">
          {missing.length > 0
            ? `Your wallet adds ${missing.map((item) => item.code).join(", ")} first: one signature.`
            : "Once every 24 hours per address and per IP address."}
        </span>
      </div>
    </div>
  );
}

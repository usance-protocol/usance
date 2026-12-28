"use client";

import { RotateCcw, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { TESTNET } from "@/config/testnet";
import { fixedPoint, shortAddress } from "@/lib/format";
import { ICON, Tag } from "../ui";
import { STEP_DOING, type TxState } from "./steps";
import { TxSteps } from "./TxProgress";

export function TxPanel({
  state,
  fee,
  blocker,
  confirmBlocker = null,
  idleLabel,
  review,
  onStart,
  onConfirm,
  onReset,
  doneAction,
}: {
  state: TxState;
  fee: bigint | null;
  blocker: string | null;
  confirmBlocker?: string | null;
  idleLabel: string;
  review: ReactNode;
  onStart: () => void;
  onConfirm: () => void;
  onReset: () => void;
  doneAction?: ReactNode;
}) {
  const reviewing = state.step === "review" && state.status === "waiting";
  const running = state.status === "working" || (state.status === "waiting" && !reviewing);
  return (
    <div className="flex flex-col gap-5 border border-rule bg-raised p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Transaction</h3>
        {state.status === "done" ? (
          <Tag tone="good">Done</Tag>
        ) : state.status === "failed" ? (
          <Tag tone="bad">Failed</Tag>
        ) : running ? (
          <Tag tone="accent">In progress</Tag>
        ) : reviewing ? (
          <Tag tone="plain">Review</Tag>
        ) : (
          <Tag>Not started</Tag>
        )}
      </div>
      <TxSteps state={state} />
      <p
        role="status"
        aria-live="polite"
        className={`min-h-[1.5rem] text-small ${state.status === "failed" ? "text-loss" : "text-ink-2"}`}
      >
        {state.status === "idle"
          ? "Nothing is sent until you confirm in your wallet."
          : state.status === "failed"
            ? state.error
            : state.status === "done"
              ? "Confirmed on Stellar Testnet and recorded. Your positions are up to date."
              : `${STEP_DOING[state.step]}…`}
      </p>
      {reviewing || state.status === "done" || running ? (
        <div className="flex flex-col gap-2 border-t border-rule pt-4">
          {review}
          {fee !== null ? (
            <div className="flex items-baseline justify-between gap-4 py-1.5 text-small">
              <span className="text-ink-2">Network fee, at most</span>
              <span className="tabular">{fixedPoint(fee, 7, 7)} XLM</span>
            </div>
          ) : null}
          {state.restore ? (
            <p className="text-small text-warn">
              Some contract storage has expired. Your wallet will first sign a short restore, then
              this transaction.
            </p>
          ) : null}
        </div>
      ) : null}
      {state.hash !== null ? (
        <a
          href={`${TESTNET.explorer}/tx/${state.hash}`}
          target="_blank"
          rel="noreferrer"
          className="mono-87 w-fit font-mono text-[12px] text-link underline-offset-4 hover:underline"
        >
          {shortAddress(state.hash, 10, 8)}
          <span className="sr-only">, this transaction in the block explorer</span>
        </a>
      ) : null}
      <div className="grid gap-2 sm:grid-flow-col sm:grid-cols-[minmax(0,1fr)] sm:auto-cols-max">
        {state.status === "idle" ? (
          <Button size="lg" full onClick={onStart} disabled={blocker !== null}>
            {blocker ?? idleLabel}
          </Button>
        ) : reviewing ? (
          <>
            <Button size="lg" full onClick={onConfirm} disabled={confirmBlocker !== null}>
              <Wallet className="size-4" {...ICON} /> {confirmBlocker ?? "Confirm in wallet"}
            </Button>
            <Button size="lg" tone="outline" onClick={onReset}>
              Edit
            </Button>
          </>
        ) : state.status === "failed" ? (
          <Button size="lg" full tone="outline" onClick={onReset}>
            <RotateCcw className="size-4" {...ICON} /> Start again
          </Button>
        ) : state.status === "done" ? (
          (doneAction ?? (
            <Button size="lg" full tone="outline" onClick={onReset}>
              Make another
            </Button>
          ))
        ) : (
          <Button size="lg" full disabled>
            {STEP_DOING[state.step]}…
          </Button>
        )}
      </div>
    </div>
  );
}

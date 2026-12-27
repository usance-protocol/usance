"use client";

import { X } from "lucide-react";
import { toast } from "sonner";
import { TESTNET } from "@/config/testnet";
import { shortAddress } from "@/lib/format";
import { STEP_DOING, type TxState } from "./steps";
import { TxBar } from "./TxProgress";

function TxToastCard({ id, label, state }: { id: string; label: string; state: TxState }) {
  const tag =
    state.status === "done"
      ? { text: "Done", tone: "border-gain text-gain" }
      : state.status === "failed"
        ? { text: "Failed", tone: "border-loss text-loss" }
        : state.step === "review" && state.status === "waiting"
          ? { text: "Your review", tone: "border-rule-strong text-ink-2" }
          : { text: "In progress", tone: "border-accent text-link" };
  const line =
    state.status === "done"
      ? "Confirmed on Stellar Testnet and recorded."
      : state.status === "failed"
        ? (state.error ?? "It did not go through.")
        : STEP_DOING[state.step];
  return (
    <div className="relative flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 border border-rule-strong bg-raised py-4 pr-12 pl-5 text-ink">
      <span aria-hidden="true" className="absolute inset-y-[-1px] left-[-1px] w-0.5 bg-accent" />
      <span
        className={`mono-87 inline-flex w-fit border px-2 py-0.5 font-mono text-label tracking-[0.08em] uppercase ${tag.tone}`}
      >
        {tag.text}
      </span>
      <p className="text-[0.9375rem] font-semibold tracking-[-0.005em]">{label}</p>
      <TxBar state={state} />
      <p
        className={`text-small leading-[1.5] ${state.status === "failed" ? "text-loss" : "text-ink-2"}`}
      >
        {line}
      </p>
      {state.hash !== null ? (
        <a
          href={`${TESTNET.explorer}/tx/${state.hash}`}
          target="_blank"
          rel="noreferrer"
          className="mono-87 w-fit font-mono text-[12px] text-link underline-offset-4 hover:underline"
        >
          {shortAddress(state.hash, 8, 6)}
          <span className="sr-only">, view this transaction in the block explorer</span>
        </a>
      ) : null}
      <button
        type="button"
        onClick={() => toast.dismiss(id)}
        className="absolute top-1 right-1 grid size-11 place-items-center text-ink-2 hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" strokeLinecap="square" strokeLinejoin="miter" />
        <span className="sr-only">Close</span>
      </button>
    </div>
  );
}

export function showTxToast(id: string, label: string, state: TxState) {
  const settled = state.status === "done";
  toast.custom(() => <TxToastCard id={id} label={label} state={state} />, {
    id,
    duration: settled ? 10_000 : Number.POSITIVE_INFINITY,
  });
}

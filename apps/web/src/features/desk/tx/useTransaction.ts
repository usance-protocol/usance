"use client";

import { rpc, type contract } from "@stellar/stellar-sdk";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useReducer, useRef, useState } from "react";
import { explain, type ErrorTable } from "./errors";
import { simulationText } from "./failure";
import { upsertLog } from "./log";
import { sendSigned, waitConfirmed, waitRecorded } from "./network";
import { IDLE, logged, reduce, toasted, type TxEvent, type TxState } from "./steps";
import { noticeIfHidden } from "../notify/browser";
import { showTxToast } from "./TxToast";

export interface TxSpec<T> {
  label: string;
  errors: ErrorTable | null;
  build: (address: string, at: number) => Promise<contract.AssembledTransaction<T>>;
  refusal?: (result: T) => string | null;
  invalidate: readonly QueryKey[];
  beforeSign?: (address: string, at: number) => void;
  onConfirmed?: (info: { hash: string; ledger: number; address: string }) => void;
  priceStep?: { started: number; step: number };
}

const STEP_MARGIN_SECONDS = 25;

export function waitForStep(priceStep: { started: number; step: number }, nowSeconds: number) {
  if (priceStep.step <= 0) return 0;
  const left = priceStep.step - (Math.max(0, nowSeconds - priceStep.started) % priceStep.step);
  return left < STEP_MARGIN_SECONDS ? (left + 2) * 1000 : 0;
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

function simulationProblem(
  simulation: rpc.Api.SimulateTransactionResponse | undefined
): string | null {
  if (simulation === undefined) return "the transaction could not be checked against Testnet";
  return rpc.Api.isSimulationError(simulation) ? simulationText(simulation) : null;
}

export async function recheck<T>(
  spec: TxSpec<T>,
  address: string,
  nowSeconds: number
): Promise<contract.AssembledTransaction<T>> {
  const tx = await spec.build(address, nowSeconds);
  await tx.simulate({ restore: false });
  const problem = simulationProblem(tx.simulation);
  if (problem !== null) throw new Error(problem);
  const refused = spec.refusal?.(tx.result) ?? null;
  if (refused !== null) throw new Error(refused);
  return tx;
}

export function useTransaction<T>(address: string | null, spec: TxSpec<T>) {
  const [state, dispatch] = useReducer(reduce, IDLE);
  const latest = useRef<TxState>(IDLE);
  const assembled = useRef<contract.AssembledTransaction<T> | null>(null);
  const run = useRef<{ id: string; at: number } | null>(null);
  const queries = useQueryClient();
  const [fee, setFee] = useState<bigint | null>(null);

  function go(event: TxEvent) {
    const next = reduce(latest.current, event);
    latest.current = next;
    dispatch(event);
    const current = run.current;
    if (current === null || address === null || !logged(next)) return;
    upsertLog(address, {
      id: current.id,
      label: spec.label,
      at: current.at,
      step: next.step,
      status: next.status,
      hash: next.hash,
      ledger: next.ledger,
      error: next.error,
    });
    if (toasted(next)) showTxToast(current.id, spec.label, next);
    if (event.type === "done" || event.type === "fail")
      noticeIfHidden(address, {
        key: `tx:${current.id}`,
        title: spec.label,
        body:
          event.type === "done"
            ? "Confirmed on Stellar Testnet and recorded."
            : "It did not go through. Open the Desk to see why.",
        href: "/desk/activity",
      });
  }

  function fail(error: unknown) {
    console.error(`${spec.label} failed`, error);
    go({ type: "fail", error: explain(error, spec.errors) });
  }

  const prepare = useMutation({
    mutationFn: async () => {
      if (address === null) throw new Error("Connect a wallet first.");
      run.current = { id: crypto.randomUUID(), at: Date.now() };
      go({ type: "start" });
      go({ type: "advance", step: "prepare" });
      const tx = await spec.build(address, Math.floor(run.current.at / 1000));
      assembled.current = tx;
      go({ type: "advance", step: "check" });
      await tx.simulate({ restore: false });
      if (tx.simulation !== undefined && rpc.Api.isSimulationRestore(tx.simulation)) {
        go({ type: "restore" });
      } else {
        const problem = simulationProblem(tx.simulation);
        if (problem !== null) throw new Error(problem);
        const refused = spec.refusal?.(tx.result) ?? null;
        if (refused !== null) throw new Error(refused);
      }
      setFee(tx.built === undefined ? null : BigInt(tx.built.fee));
      go({ type: "advance", step: "review" });
      go({ type: "await" });
    },
    onError: fail,
  });

  const submit = useMutation({
    mutationFn: async () => {
      let tx = assembled.current;
      if (tx === null || address === null) throw new Error("Prepare the transaction first.");
      go({ type: "advance", step: "sign" });
      spec.beforeSign?.(address, Math.floor((run.current?.at ?? 0) / 1000));
      if (
        latest.current.restore &&
        tx.simulation !== undefined &&
        rpc.Api.isSimulationRestore(tx.simulation)
      ) {
        await tx.restoreFootprint(tx.simulation.restorePreamble);
        await tx.simulate({ restore: false });
        const problem = simulationProblem(tx.simulation);
        if (problem !== null) throw new Error(problem);
      } else if (spec.priceStep !== undefined) {
        await pause(waitForStep(spec.priceStep, Math.floor(Date.now() / 1000)));
        tx = await recheck(spec, address, Math.floor(Date.now() / 1000));
        assembled.current = tx;
        setFee(tx.built === undefined ? null : BigInt(tx.built.fee));
      }
      await tx.sign();
      if (tx.signed === undefined) throw new Error("the wallet returned no signed transaction");
      go({ type: "advance", step: "send" });
      const hash = await sendSigned(tx.signed);
      go({ type: "sent", hash });
      go({ type: "advance", step: "confirm" });
      const ledger = await waitConfirmed(hash);
      go({ type: "confirmed", ledger });
      spec.onConfirmed?.({ hash, ledger, address });
      go({ type: "advance", step: "record" });
      await waitRecorded(ledger);
      await Promise.all(spec.invalidate.map((queryKey) => queries.invalidateQueries({ queryKey })));
      go({ type: "done" });
    },
    onError: fail,
  });

  return {
    state,
    fee,
    start: () => prepare.mutate(),
    confirm: () => submit.mutate(),
    reset: () => {
      assembled.current = null;
      run.current = null;
      latest.current = IDLE;
      setFee(null);
      dispatch({ type: "reset" });
    },
  };
}

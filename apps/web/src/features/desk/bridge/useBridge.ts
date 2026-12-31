"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { parseUnits } from "@usance/sdk";
import { readHolding } from "../data";
import { CCTP_DECIMALS, CIRCLE, DEFAULT_SOURCE, chainByKey, landsInMarketToken } from "./config";
import { maxFeeFor } from "./encode";
import {
  approveAndBurn,
  connect,
  disconnect,
  readUsdc,
  serverSnapshot,
  snapshot,
  subscribe,
  switchTo,
  type BurnStep,
} from "./evm";
import { readAttestation, readStandardFeeBps } from "./iris";
import { clearPending, readPending, savePending, type PendingTransfer } from "./pending";

export function useEvmWallet() {
  const session = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return { ...session, connect, disconnect };
}

export function useBridge(stellarAddress: string) {
  const evm = useEvmWallet();
  const [chainKey, setChainKey] = useState(DEFAULT_SOURCE.key);
  const source = chainByKey(chainKey) ?? DEFAULT_SOURCE;
  const [text, setText] = useState("");
  const amount = parseUnits(text, CCTP_DECIMALS);
  const onChain = evm.chainId === source.chain.id;
  const enabled = landsInMarketToken();
  const [pending, setPending] = useState<PendingTransfer | null>(() => readPending(stellarAddress));
  const [burnStep, setBurnStep] = useState<BurnStep | null>(null);

  const balance = useQuery({
    queryKey: ["bridge", "usdc", source.key, evm.address],
    queryFn: async () => {
      if (evm.wallet === null || evm.address === null) return null;
      return readUsdc(evm.wallet, source, evm.address);
    },
    enabled: evm.wallet !== null && onChain,
    refetchInterval: 30_000,
  });

  const feeBps = useQuery({
    queryKey: ["bridge", "fee", source.domain],
    queryFn: () => readStandardFeeBps(source.domain),
    staleTime: 60_000,
  });

  const trustline = useQuery({
    queryKey: ["bridge", "trustline", stellarAddress],
    queryFn: () => readHolding(CIRCLE.usdc.contract, stellarAddress),
  });

  const maxFee =
    amount !== null && feeBps.data !== undefined ? maxFeeFor(amount, feeBps.data) : null;

  const switchChain = useMutation({
    mutationFn: async () => {
      if (evm.wallet === null) throw new Error("Connect an Ethereum wallet first.");
      await switchTo(evm.wallet, source);
    },
  });

  const burn = useMutation({
    mutationFn: async () => {
      if (!enabled) throw new Error("Moving USDC is coming soon on Testnet.");
      if (evm.wallet === null || evm.address === null)
        throw new Error("Connect an Ethereum wallet first.");
      if (amount === null || amount <= BigInt(0) || maxFee === null)
        throw new Error("Enter an amount.");
      if (trustline.data === "no-trustline")
        throw new Error("Add Circle's USDC to your Stellar wallet first.");
      const hash = await approveAndBurn(evm.wallet, {
        source,
        owner: evm.address,
        amount,
        maxFee,
        stellarRecipient: stellarAddress,
        onStep: setBurnStep,
      });
      const saved = {
        chain: source.key,
        burnHash: hash,
        amount: amount.toString(),
        at: Date.now(),
      };
      savePending(stellarAddress, saved);
      setPending(saved);
    },
    onSettled: () => setBurnStep(null),
  });

  const pendingSource = pending === null ? null : (chainByKey(pending.chain) ?? null);
  const attestation = useQuery({
    queryKey: ["bridge", "attestation", pending?.burnHash],
    queryFn: () => {
      if (pending === null || pendingSource === null) throw new Error("No transfer to follow.");
      return readAttestation(pendingSource.domain, pending.burnHash);
    },
    enabled: pending !== null && pendingSource !== null,
    refetchInterval: (query) => (query.state.data?.state === "ready" ? false : 5_000),
  });

  function follow(chain: string, burnHash: string) {
    const saved = { chain, burnHash, amount: "0", at: Date.now() };
    savePending(stellarAddress, saved);
    setPending(saved);
  }

  function finish() {
    clearPending(stellarAddress);
    setPending(null);
    setText("");
  }

  return {
    evm,
    enabled,
    source,
    chooseChain: setChainKey,
    onChain,
    text,
    setText,
    amount,
    balance,
    feeBps,
    maxFee,
    trustline,
    switchChain,
    burn,
    burnStep,
    pending,
    pendingSource,
    attestation,
    follow,
    finish,
  };
}

export type Bridge = ReturnType<typeof useBridge>;

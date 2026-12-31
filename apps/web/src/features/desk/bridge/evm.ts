"use client";

import {
  createPublicClient,
  createWalletClient,
  custom,
  erc20Abi,
  type Account,
  type Chain,
  type EIP1193Provider,
  type Hash,
  type PublicClient,
  type Transport,
  type WalletClient,
} from "viem";
import { CIRCLE, STANDARD_FINALITY, STELLAR_DOMAIN, type SourceChain } from "./config";
import { forwarderHookData, toBytes32 } from "./encode";

export interface EvmWalletInfo {
  uuid: string;
  name: string;
  icon: string;
}

export interface EvmWallet {
  info: EvmWalletInfo;
  provider: EIP1193Provider;
}

export interface EvmSession {
  wallets: readonly EvmWallet[];
  wallet: EvmWallet | null;
  address: `0x${string}` | null;
  chainId: number | null;
}

const EMPTY: EvmSession = { wallets: [], wallet: null, address: null, chainId: null };
let session: EvmSession = EMPTY;
let discovering = false;
const listeners = new Set<() => void>();

function set(next: Partial<EvmSession>) {
  session = { ...session, ...next };
  for (const listener of listeners) listener();
}

function isWallet(value: unknown): value is EvmWallet {
  if (typeof value !== "object" || value === null) return false;
  const info: unknown = Reflect.get(value, "info");
  const provider: unknown = Reflect.get(value, "provider");
  return (
    typeof info === "object" &&
    info !== null &&
    typeof Reflect.get(info, "uuid") === "string" &&
    typeof Reflect.get(info, "name") === "string" &&
    typeof Reflect.get(info, "icon") === "string" &&
    typeof provider === "object" &&
    provider !== null &&
    typeof Reflect.get(provider, "request") === "function"
  );
}

export function iconOf(raw: string): string {
  const icon = raw.trim();
  return icon.startsWith("data:image/") ? icon : "";
}

function discover() {
  if (discovering || typeof window === "undefined") return;
  discovering = true;
  window.addEventListener("eip6963:announceProvider", (event) => {
    const detail: unknown = event instanceof CustomEvent ? event.detail : undefined;
    if (!isWallet(detail)) return;
    if (session.wallets.some((item) => item.info.uuid === detail.info.uuid)) return;
    const wallet = { ...detail, info: { ...detail.info, icon: iconOf(detail.info.icon) } };
    set({ wallets: [...session.wallets, wallet] });
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

export function subscribe(listener: () => void) {
  discover();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const snapshot = () => session;
export const serverSnapshot = () => EMPTY;

function isHexAddress(value: unknown): value is `0x${string}` {
  return typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value);
}

function toAddress(value: unknown): `0x${string}` | null {
  return isHexAddress(value) ? value : null;
}

function onAccounts(accounts: readonly string[]) {
  const address = toAddress(accounts[0]);
  if (address === null) set({ wallet: null, address: null, chainId: null });
  else set({ address });
}

function onChain(id: string) {
  set({ chainId: Number.parseInt(id, 16) });
}

export async function connect(wallet: EvmWallet) {
  const accounts = await wallet.provider.request({ method: "eth_requestAccounts" });
  const address = toAddress(accounts[0]);
  if (address === null) throw new Error("The wallet did not share an address.");
  const chainId = Number.parseInt(await wallet.provider.request({ method: "eth_chainId" }), 16);
  session.wallet?.provider.removeListener("accountsChanged", onAccounts);
  session.wallet?.provider.removeListener("chainChanged", onChain);
  wallet.provider.on("accountsChanged", onAccounts);
  wallet.provider.on("chainChanged", onChain);
  set({ wallet, address, chainId });
}

export function disconnect() {
  session.wallet?.provider.removeListener("accountsChanged", onAccounts);
  session.wallet?.provider.removeListener("chainChanged", onChain);
  set({ wallet: null, address: null, chainId: null });
}

const UNKNOWN_CHAIN = 4902;

function codeOf(error: unknown): unknown {
  if (typeof error !== "object" || error === null) return undefined;
  const cause: unknown = Reflect.get(error, "cause");
  return (
    Reflect.get(error, "code") ??
    (typeof cause === "object" && cause !== null ? Reflect.get(cause, "code") : undefined)
  );
}

export async function switchTo(wallet: EvmWallet, source: SourceChain) {
  const client = createWalletClient({ transport: custom(wallet.provider) });
  try {
    await client.switchChain({ id: source.chain.id });
  } catch (error) {
    if (codeOf(error) !== UNKNOWN_CHAIN) throw error;
    await client.addChain({ chain: source.chain });
  }
}

function readerFor(wallet: EvmWallet, source: SourceChain) {
  return createPublicClient({ chain: source.chain, transport: custom(wallet.provider) });
}

export async function readUsdc(wallet: EvmWallet, source: SourceChain, owner: `0x${string}`) {
  return readerFor(wallet, source).readContract({
    address: source.usdc,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [owner],
  });
}

const tokenMessengerAbi = [
  {
    type: "function",
    name: "depositForBurnWithHook",
    stateMutability: "nonpayable",
    inputs: [
      { name: "amount", type: "uint256" },
      { name: "destinationDomain", type: "uint32" },
      { name: "mintRecipient", type: "bytes32" },
      { name: "burnToken", type: "address" },
      { name: "destinationCaller", type: "bytes32" },
      { name: "maxFee", type: "uint256" },
      { name: "minFinalityThreshold", type: "uint32" },
      { name: "hookData", type: "bytes" },
    ],
    outputs: [],
  },
] as const;

export type BurnStep = "approving" | "burning";

export interface BurnClients {
  writer: WalletClient<Transport, Chain, Account>;
  reader: PublicClient;
}

export interface BurnOrder {
  source: SourceChain;
  owner: `0x${string}`;
  amount: bigint;
  maxFee: bigint;
  stellarRecipient: string;
  onStep: (step: BurnStep) => void;
}

async function confirmed(reader: PublicClient, hash: Hash) {
  const receipt = await reader.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error("The transaction failed on the other chain.");
}

export async function burnWith({ writer, reader }: BurnClients, order: BurnOrder): Promise<Hash> {
  const { source, owner, amount, maxFee, stellarRecipient, onStep } = order;
  const forwarder = toBytes32(CIRCLE.forwarder);
  const hookData = forwarderHookData(stellarRecipient);
  const allowance = await reader.readContract({
    address: source.usdc,
    abi: erc20Abi,
    functionName: "allowance",
    args: [owner, CIRCLE.messenger],
  });
  if (allowance < amount) {
    onStep("approving");
    const approval = await writer.writeContract({
      address: source.usdc,
      abi: erc20Abi,
      functionName: "approve",
      args: [CIRCLE.messenger, amount],
    });
    await confirmed(reader, approval);
  }
  onStep("burning");
  const burn = await writer.writeContract({
    address: CIRCLE.messenger,
    abi: tokenMessengerAbi,
    functionName: "depositForBurnWithHook",
    args: [
      amount,
      STELLAR_DOMAIN,
      forwarder,
      source.usdc,
      forwarder,
      maxFee,
      STANDARD_FINALITY,
      hookData,
    ],
  });
  await confirmed(reader, burn);
  return burn;
}

export async function approveAndBurn(wallet: EvmWallet, order: BurnOrder): Promise<Hash> {
  const chainId = Number.parseInt(await wallet.provider.request({ method: "eth_chainId" }), 16);
  if (chainId !== order.source.chain.id)
    throw new Error(`Switch your wallet to ${order.source.name} first.`);
  const writer = createWalletClient({
    account: order.owner,
    chain: order.source.chain,
    transport: custom(wallet.provider),
  });
  return burnWith({ writer, reader: readerFor(wallet, order.source) }, order);
}

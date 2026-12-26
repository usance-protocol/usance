import { TESTNET } from "@/config/testnet";
import { loadKit } from "./kit";

export type NetworkState = "testnet" | "other" | "unknown";

export interface Session {
  status: "checking" | "disconnected" | "connected";
  address: string | null;
  walletId: string | null;
  network: NetworkState;
}

const ACTIVE_ADDRESS = "@StellarWalletsKit/activeAddress";
const DISCONNECTED: Session = {
  status: "disconnected",
  address: null,
  walletId: null,
  network: "unknown",
};
const CHECKING: Session = { status: "checking", address: null, walletId: null, network: "unknown" };

let session: Session = CHECKING;
let started = false;
const listeners = new Set<() => void>();

function set(next: Session) {
  session = next;
  for (const listener of listeners) listener();
}

export function networkOf(passphrase: string | undefined): NetworkState {
  if (passphrase === undefined || passphrase === "") return "unknown";
  return passphrase === TESTNET.networkPassphrase ? "testnet" : "other";
}

async function readNetwork(): Promise<NetworkState> {
  const kit = await loadKit();
  try {
    return networkOf((await kit.getNetwork()).networkPassphrase);
  } catch (error) {
    console.info(
      "this wallet does not report its network; the transaction names Testnet instead",
      error
    );
    return "unknown";
  }
}

async function adopt(address: string) {
  const kit = await loadKit();
  set({
    status: "connected",
    address,
    walletId: kit.selectedModule.productId,
    network: await readNetwork(),
  });
}

async function restore() {
  if (globalThis.localStorage?.getItem(ACTIVE_ADDRESS) == null) {
    set(DISCONNECTED);
    return;
  }
  try {
    const kit = await loadKit();
    const { address } = await kit.getAddress();
    await adopt(address);
  } catch (error) {
    console.warn("the saved wallet connection could not be restored", error);
    set(DISCONNECTED);
  }
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    void restore();
  }
  return () => listeners.delete(listener);
}

export const snapshot = (): Session => session;
export const serverSnapshot = (): Session => CHECKING;

export async function connect(): Promise<void> {
  const kit = await loadKit();
  const { address } = await kit.authModal();
  await adopt(address);
}

export async function disconnect(): Promise<void> {
  const kit = await loadKit();
  await kit.disconnect();
  set(DISCONNECTED);
}

export async function recheckNetwork(): Promise<NetworkState> {
  const network = await readNetwork();
  if (session.status === "connected") set({ ...session, network });
  return network;
}

export async function signTransaction(xdr: string, address: string): Promise<string> {
  const kit = await loadKit();
  const { signedTxXdr } = await kit.signTransaction(xdr, {
    networkPassphrase: TESTNET.networkPassphrase,
    address,
  });
  return signedTxXdr;
}

export function walletSigner(address: string) {
  return async (xdr: string) => ({
    signedTxXdr: await signTransaction(xdr, address),
    signerAddress: address,
  });
}

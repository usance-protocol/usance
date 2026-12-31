import {
  rpc,
  StrKey,
  TransactionBuilder,
  type contract,
  type Transaction,
} from "@stellar/stellar-sdk";
import {
  auction,
  commitment,
  lendVault,
  locker,
  newSalt,
  sealRate,
  type AuctionKey,
} from "@usance/sdk";
import type { Api } from "./api.js";
import type { ContractName, Settings } from "./settings.js";

export interface Network {
  passphrase: string;
  rpcUrl: string;
  contracts: Record<ContractName, string>;
}

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");

export async function loadNetwork(api: Api, settings: Settings): Promise<Network> {
  const status = await api.status();
  if (status.network === null) throw new Error("Usance's API did not name its network.");
  const read = (name: ContractName): string => {
    const published = status.contracts[name];
    if (published === undefined || !StrKey.isValidContract(published)) {
      throw new Error(`Usance's API did not publish the ${name} contract.`);
    }
    const pinned = settings.pins[name];
    if (pinned !== undefined && pinned !== published) {
      throw new Error(`The ${name} contract the API names is not the one you pinned.`);
    }
    return published;
  };
  const contracts = {
    auction: read("auction"),
    locker: read("locker"),
    lendVault: read("lendVault"),
  };
  return { passphrase: status.network, rpcUrl: settings.rpcUrl, contracts };
}

export function isOwner(address: string): boolean {
  return StrKey.isValidEd25519PublicKey(address) || StrKey.isValidContract(address);
}

function options(network: Network, owner: string, contractId: string) {
  return {
    rpcUrl: network.rpcUrl,
    networkPassphrase: network.passphrase,
    contractId,
    publicKey: owner,
  };
}

type Outcome = { isErr(): boolean; unwrapErr(): unknown };

function isOutcome(value: unknown): value is Outcome {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "isErr") === "function" &&
    typeof Reflect.get(value, "unwrapErr") === "function"
  );
}

function refusal(result: unknown): string | null {
  if (!isOutcome(result) || !result.isErr()) return null;
  const error = result.unwrapErr();
  const name =
    typeof error === "object" && error !== null ? Reflect.get(error, "message") : undefined;
  return typeof name === "string" ? name : "the contract refused";
}

function ready<T>(tx: contract.AssembledTransaction<T>): string {
  const simulation = tx.simulation;
  if (simulation !== undefined && rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Testnet refused the transaction: ${simulation.error}`);
  }
  const refused = refusal(tx.result);
  if (refused !== null) throw new Error(`The contract refused: ${refused}`);
  return tx.toXDR();
}

export async function auctionKey(network: Network, auctionId: number): Promise<AuctionKey> {
  const client = new auction.Client({
    rpcUrl: network.rpcUrl,
    networkPassphrase: network.passphrase,
    contractId: network.contracts.auction,
  });
  const call = await client.auction({ auction_id: auctionId });
  const refused = refusal(call.result);
  if (refused !== null) throw new Error(`Auction ${auctionId}: ${refused}`);
  const { origin } = call.result.unwrap();
  return origin.tag === "Slot"
    ? { scheduleId: origin.values[0], slot: origin.values[1] }
    : { auctionId };
}

export interface LendOrder {
  owner: string;
  auctionId: number;
  amount: bigint;
  rateTick: number;
  commitEnd: bigint;
}

export interface PreparedLend {
  xdr: string;
  commitment: string;
  salt: string;
}

async function sealedOrder(network: Network, order: LendOrder) {
  const salt = newSalt();
  const key = commitment({
    networkPassphrase: network.passphrase,
    auction: network.contracts.auction,
    key: await auctionKey(network, order.auctionId),
    owner: order.owner,
    side: "Offer",
    rateTick: order.rateTick,
    salt,
  });
  const sealed = await sealRate({ rateTick: order.rateTick, salt, commitEnd: order.commitEnd });
  return {
    args: {
      auction_id: order.auctionId,
      lender: order.owner,
      amount: order.amount,
      commitment: Buffer.from(key),
      sealed: Buffer.from(sealed),
    },
    commitment: hex(key),
    salt: hex(salt),
  };
}

export async function prepareLend(network: Network, order: LendOrder): Promise<PreparedLend> {
  const sealed = await sealedOrder(network, order);
  const client = new auction.Client(options(network, order.owner, network.contracts.auction));
  const tx = await client.commit_offer(sealed.args);
  return { xdr: ready(tx), commitment: sealed.commitment, salt: sealed.salt };
}

export async function buildLendFor(
  network: Network,
  order: LendOrder,
  payer: string
): Promise<{ tx: Transaction; commitment: string; salt: string }> {
  const sealed = await sealedOrder(network, order);
  const client = new auction.Client(options(network, payer, network.contracts.auction));
  const assembled = await client.commit_offer(sealed.args, { simulate: false });
  return { tx: unsimulated(assembled), commitment: sealed.commitment, salt: sealed.salt };
}

export async function prepareCancel(
  network: Network,
  order: { owner: string; auctionId: number; commitment: string }
): Promise<string> {
  if (!/^[0-9a-f]{64}$/.test(order.commitment))
    throw new Error("A commitment is 64 hex characters.");
  const client = new auction.Client(options(network, order.owner, network.contracts.auction));
  const tx = await client.cancel_commit({
    auction_id: order.auctionId,
    key: { owner: order.owner, commitment: Buffer.from(order.commitment, "hex") },
  });
  return ready(tx);
}

export async function prepareRedeem(
  network: Network,
  claim: { owner: string; seriesId: number; amount: bigint }
): Promise<string> {
  const client = new locker.Client(options(network, claim.owner, network.contracts.locker));
  const tx = await client.redeem({
    series_id: claim.seriesId,
    holder: claim.owner,
    amount: claim.amount,
  });
  return ready(tx);
}

export async function prepareVaultDeposit(
  network: Network,
  deposit: { owner: string; amount: bigint }
): Promise<string> {
  const client = new lendVault.Client(options(network, deposit.owner, network.contracts.lendVault));
  const tx = await client.deposit({ lender: deposit.owner, amount: deposit.amount });
  return ready(tx);
}

export async function submitSigned(network: Network, signedXdr: string) {
  const tx = TransactionBuilder.fromXDR(signedXdr, network.passphrase);
  const server = new rpc.Server(network.rpcUrl);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`Testnet did not accept the transaction (${sent.status}).`);
  }
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`The transaction ${sent.hash} did not succeed (${result.status}).`);
  }
  return { hash: sent.hash, ledger: result.ledger };
}

function unsimulated<T>(assembled: contract.AssembledTransaction<T>): Transaction {
  const builder = assembled.raw;
  if (builder === undefined) throw new Error("The transaction could not be built.");
  return builder.build();
}

export async function buildCancelFor(
  network: Network,
  order: { owner: string; auctionId: number; commitment: string },
  payer: string
): Promise<Transaction> {
  if (!/^[0-9a-f]{64}$/.test(order.commitment))
    throw new Error("A commitment is 64 hex characters.");
  const client = new auction.Client(options(network, payer, network.contracts.auction));
  return unsimulated(
    await client.cancel_commit(
      {
        auction_id: order.auctionId,
        key: { owner: order.owner, commitment: Buffer.from(order.commitment, "hex") },
      },
      { simulate: false }
    )
  );
}

export async function buildRedeemFor(
  network: Network,
  claim: { owner: string; seriesId: number; amount: bigint },
  payer: string
): Promise<Transaction> {
  const client = new locker.Client(options(network, payer, network.contracts.locker));
  return unsimulated(
    await client.redeem(
      { series_id: claim.seriesId, holder: claim.owner, amount: claim.amount },
      { simulate: false }
    )
  );
}

export async function buildDepositFor(
  network: Network,
  deposit: { owner: string; amount: bigint },
  payer: string
): Promise<Transaction> {
  const client = new lendVault.Client(options(network, payer, network.contracts.lendVault));
  return unsimulated(
    await client.deposit({ lender: deposit.owner, amount: deposit.amount }, { simulate: false })
  );
}

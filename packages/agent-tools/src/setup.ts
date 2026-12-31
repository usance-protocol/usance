import {
  Address,
  BASE_FEE,
  Contract,
  nativeToScVal,
  Operation,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
  type Keypair,
} from "@stellar/stellar-sdk";
import { externalSigner, sendAsAccount, sendFromSource, type AgentAccount } from "./account.js";

export interface AgentDeployment {
  accountWasmHash: string;
  verifier: string;
  spendingLimitPolicy: string;
  recipientGuardPolicy: string;
}

export interface AgentScope {
  auction: string;
  locker: string;
  lendVault: string;
  usdc: string;
}

export interface Grant {
  agentPublicKey: Uint8Array;
  spendingLimit: bigint;
  periodLedgers: number;
  validUntilLedger: number;
}

export type RuleIds = Record<keyof AgentScope, number>;

type NetworkRef = { rpcUrl: string; passphrase: string };

const symbol = (name: string) => xdr.ScVal.scvSymbol(name);
const address = (id: string) => new Address(id).toScVal();

function struct(fields: Record<string, xdr.ScVal>): xdr.ScVal {
  return xdr.ScVal.scvMap(
    Object.keys(fields)
      .sort()
      .map(
        (name) =>
          new xdr.ScMapEntry({ key: symbol(name), val: fields[name] ?? xdr.ScVal.scvVoid() })
      )
  );
}

function sortedMap(entries: xdr.ScMapEntry[]): xdr.ScVal {
  return xdr.ScVal.scvMap(
    [...entries].sort((a, b) =>
      Buffer.compare(Buffer.from(a.key.toXdr()), Buffer.from(b.key.toXdr()))
    )
  );
}

export function ownerOf(account: string, owner: Keypair, verifier: string): AgentAccount {
  return { account, verifier, keypair: owner, rules: new Map([[account, 0]]) };
}

export async function createAgentAccount(
  network: NetworkRef,
  owner: Keypair,
  deployment: AgentDeployment
): Promise<{ account: string; hash: string }> {
  const sent = await sendFromSource(
    network,
    owner,
    Operation.createCustomContract({
      address: new Address(owner.publicKey()),
      wasmHash: Buffer.from(deployment.accountWasmHash, "hex"),
      constructorArgs: [
        xdr.ScVal.scvString("owner"),
        xdr.ScVal.scvVec([externalSigner(deployment.verifier, owner.rawPublicKey())]),
        xdr.ScVal.scvMap([]),
      ],
    })
  );
  if (sent.returnValue === undefined) {
    throw new Error("The account was created but its address was not returned.");
  }
  return { account: Address.fromScVal(sent.returnValue).toString(), hash: sent.hash };
}

export async function callAsAccount(
  network: NetworkRef,
  payer: Keypair,
  signer: AgentAccount,
  contractId: string,
  method: string,
  args: xdr.ScVal[]
) {
  const server = new rpc.Server(network.rpcUrl);
  const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), {
    fee: BASE_FEE,
    networkPassphrase: network.passphrase,
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(120)
    .build();
  return sendAsAccount(network, payer, tx, signer);
}

function ruleId(returned: xdr.ScVal | undefined): number {
  if (returned === undefined) throw new Error("add_context_rule returned nothing.");
  const rule: unknown = scValToNative(returned);
  const id = typeof rule === "object" && rule !== null ? Reflect.get(rule, "id") : undefined;
  if (typeof id !== "number") throw new Error("add_context_rule did not return a rule id.");
  return id;
}

export async function grantAgent(
  network: NetworkRef,
  owner: Keypair,
  account: string,
  deployment: AgentDeployment,
  scope: AgentScope,
  grant: Grant
): Promise<{ ids: RuleIds; hashes: string[] }> {
  const signer = ownerOf(account, owner, deployment.verifier);
  const agent = externalSigner(deployment.verifier, grant.agentPublicKey);
  const usdcPolicies = sortedMap([
    new xdr.ScMapEntry({
      key: address(deployment.spendingLimitPolicy),
      val: struct({
        period_ledgers: xdr.ScVal.scvU32(grant.periodLedgers),
        spending_limit: nativeToScVal(grant.spendingLimit, { type: "i128" }),
      }),
    }),
    new xdr.ScMapEntry({
      key: address(deployment.recipientGuardPolicy),
      val: struct({
        recipients: xdr.ScVal.scvVec([address(scope.auction), address(scope.lendVault)]),
      }),
    }),
  ]);
  const add = async (name: string, target: string, policies: xdr.ScVal) => {
    const sent = await callAsAccount(network, owner, signer, account, "add_context_rule", [
      xdr.ScVal.scvVec([symbol("CallContract"), address(target)]),
      xdr.ScVal.scvString(name),
      xdr.ScVal.scvU32(grant.validUntilLedger),
      xdr.ScVal.scvVec([agent]),
      policies,
    ]);
    return { id: ruleId(sent.returnValue), hash: sent.hash };
  };
  const auction = await add("agent-auction", scope.auction, xdr.ScVal.scvMap([]));
  const locker = await add("agent-locker", scope.locker, xdr.ScVal.scvMap([]));
  const lendVault = await add("agent-lend-vault", scope.lendVault, xdr.ScVal.scvMap([]));
  const usdc = await add("agent-usdc", scope.usdc, usdcPolicies);
  return {
    ids: { auction: auction.id, locker: locker.id, lendVault: lendVault.id, usdc: usdc.id },
    hashes: [auction.hash, locker.hash, lendVault.hash, usdc.hash],
  };
}

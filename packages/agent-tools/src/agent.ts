import { Contract, rpc, scValToNative, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import type { AgentAccount } from "./account.js";
import type { Network } from "./chain.js";
import type { AgentSettings } from "./settings.js";

const MAX_RULE_ID = 32;

export interface Agent extends AgentAccount {
  usdc: string;
}

function asRule(value: unknown): { contract: string; keys: string[] } | null {
  if (typeof value !== "object" || value === null) return null;
  const type: unknown = Reflect.get(value, "context_type");
  const signers: unknown = Reflect.get(value, "signers");
  if (!Array.isArray(type) || type[0] !== "CallContract" || typeof type[1] !== "string")
    return null;
  if (!Array.isArray(signers)) return null;
  const keys = signers
    .filter((signer): signer is unknown[] => Array.isArray(signer) && signer[0] === "External")
    .map((signer) => signer[2])
    .filter((key): key is Uint8Array => key instanceof Uint8Array)
    .map((key) => Buffer.from(key).toString("hex"));
  return { contract: type[1], keys };
}

export async function loadAgent(
  network: Network,
  settings: AgentSettings,
  usdc: string
): Promise<Agent> {
  const server = new rpc.Server(network.rpcUrl);
  const source = await server.getAccount(settings.keypair.publicKey());
  const wanted = new Set([
    network.contracts.auction,
    network.contracts.locker,
    network.contracts.lendVault,
    usdc,
  ]);
  const agentKey = Buffer.from(settings.keypair.rawPublicKey()).toString("hex");
  const rules = new Map<string, number>();
  for (let id = 1; id <= MAX_RULE_ID && rules.size < wanted.size; id += 1) {
    const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase: network.passphrase })
      .addOperation(new Contract(settings.account).call("get_context_rule", xdr.ScVal.scvU32(id)))
      .setTimeout(60)
      .build();
    const simulated = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(simulated) || simulated.result === undefined) continue;
    const rule = asRule(scValToNative(simulated.result.retval));
    if (rule === null || !wanted.has(rule.contract) || !rule.keys.includes(agentKey)) continue;
    if (!rules.has(rule.contract)) rules.set(rule.contract, id);
  }
  for (const contract of wanted) {
    if (!rules.has(contract)) {
      throw new Error(`The account ${settings.account} gives this agent no rule for ${contract}.`);
    }
  }
  return {
    account: settings.account,
    verifier: settings.verifier,
    keypair: settings.keypair,
    rules,
    usdc,
  };
}

export function isAgentAccount(agent: Agent | null, owner: string): agent is Agent {
  return agent !== null && agent.account === owner;
}

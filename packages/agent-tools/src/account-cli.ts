#!/usr/bin/env node
import { parseArgs } from "node:util";
import { Keypair, rpc, StrKey, xdr } from "@stellar/stellar-sdk";
import { parseUnits } from "@usance/sdk";
import { usanceApi } from "./api.js";
import { loadNetwork } from "./chain.js";
import { readSettings, USDC_DECIMALS } from "./settings.js";
import {
  callAsAccount,
  createAgentAccount,
  grantAgent,
  ownerOf,
  type AgentDeployment,
} from "./setup.js";

const LEDGERS_PER_DAY = 17_280;

const TESTNET_DEPLOYMENT: AgentDeployment = {
  accountWasmHash: "d22b66a35c616a3420455e0e3fd503a53dd5c3e4131684f4c0adc69ad203bec2",
  verifier: "CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB",
  spendingLimitPolicy: "CAFWDREHTSURLZYMMBTDNWWOQPDKZ24Y7ZA3A2M4SMRSLF25EISGJH3U",
  recipientGuardPolicy: "CBUMABMC4GUT66CJUSEVNLCFSSP23ZFQVEOBBZ72JXG5HUGTN5AISAAT",
};

const USAGE = `usance-agent-account <command>

  create                                   make an agent lender account owned by USANCE_OWNER_SECRET
  grant --account C... --agent G...        let an agent key lend through Usance from the account
        --limit <USDC> [--period-days 1] [--days 30]
  revoke --account C... --rule <id>        remove one of the account's rules

USANCE_OWNER_SECRET holds the owner's key, which also pays the fees.`;

function owner(): Keypair {
  const secret = process.env.USANCE_OWNER_SECRET;
  if (secret === undefined || !StrKey.isValidEd25519SecretSeed(secret)) {
    throw new Error("Set USANCE_OWNER_SECRET to the owner's secret key.");
  }
  return Keypair.fromSecret(secret);
}

function positive(text: string | undefined, name: string, fallback: number): number {
  if (text === undefined) return fallback;
  const value = Number(text);
  if (!Number.isInteger(value) || value <= 0)
    throw new Error(`--${name} must be a whole number above 0.`);
  return value;
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      account: { type: "string" },
      agent: { type: "string" },
      limit: { type: "string" },
      "period-days": { type: "string" },
      days: { type: "string" },
      rule: { type: "string" },
    },
  });
  const command = positionals[0];
  const settings = readSettings(process.env);
  const api = usanceApi(settings.apiUrl);
  const network = await loadNetwork(api, settings);

  if (command === "create") {
    const created = await createAgentAccount(network, owner(), TESTNET_DEPLOYMENT);
    console.log(`Agent lender account ${created.account} created in ${created.hash}.`);
    console.log("Fund it with USDC, then grant an agent key with `usance-agent-account grant`.");
    return;
  }

  if (command === "grant") {
    const account = values.account;
    const agent = values.agent;
    if (account === undefined || !StrKey.isValidContract(account))
      throw new Error("--account must be the account's C... address.");
    if (agent === undefined || !StrKey.isValidEd25519PublicKey(agent))
      throw new Error("--agent must be the agent's G... key.");
    const limit = values.limit === undefined ? null : parseUnits(values.limit, USDC_DECIMALS);
    if (limit === null || limit <= BigInt(0)) throw new Error("--limit must be an amount of USDC.");
    const markets = await api.markets();
    const usdc = markets[0]?.purchase;
    if (usdc === undefined || markets.some((market) => market.purchase !== usdc)) {
      throw new Error("Usance's markets do not share one USDC.");
    }
    const latest = await new rpc.Server(network.rpcUrl).getLatestLedger();
    const days = positive(values.days, "days", 30);
    const granted = await grantAgent(
      network,
      owner(),
      account,
      TESTNET_DEPLOYMENT,
      {
        auction: network.contracts.auction,
        locker: network.contracts.locker,
        lendVault: network.contracts.lendVault,
        usdc,
      },
      {
        agentPublicKey: StrKey.decodeEd25519PublicKey(agent),
        spendingLimit: limit,
        periodLedgers: positive(values["period-days"], "period-days", 1) * LEDGERS_PER_DAY,
        validUntilLedger: latest.sequence + days * LEDGERS_PER_DAY,
      }
    );
    console.log(`Agent ${agent} may lend through Usance from ${account} for about ${days} days.`);
    console.log(`Rules: ${JSON.stringify(granted.ids)}`);
    console.log(`Set USANCE_AGENT_ACCOUNT=${account} and USANCE_AGENT_SECRET for the agent tools.`);
    return;
  }

  if (command === "revoke") {
    const account = values.account;
    if (account === undefined || !StrKey.isValidContract(account))
      throw new Error("--account must be the account's C... address.");
    if (values.rule === undefined) throw new Error("--rule is required.");
    if (values.rule.trim() === "0") {
      throw new Error("Rule 0 is the owner's own rule; removing it would lock the account.");
    }
    const rule = positive(values.rule, "rule", 1);
    const key = owner();
    const sent = await callAsAccount(
      network,
      key,
      ownerOf(account, key, TESTNET_DEPLOYMENT.verifier),
      account,
      "remove_context_rule",
      [xdr.ScVal.scvU32(rule)]
    );
    console.log(`Rule ${rule} removed in ${sent.hash}.`);
    return;
  }

  console.log(USAGE);
  if (command !== undefined && command !== "help") process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

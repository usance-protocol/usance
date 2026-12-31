import {
  Address,
  Contract,
  Keypair,
  nativeToScVal,
  Networks,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { authDigest, sendFromSource, type AgentAccount } from "../src/account.js";
import { usanceApi } from "../src/api.js";
import { loadAgent } from "../src/agent.js";
import { loadNetwork, type Network } from "../src/chain.js";
import { readSettings } from "../src/settings.js";
import {
  callAsAccount,
  createAgentAccount,
  grantAgent,
  type AgentDeployment,
} from "../src/setup.js";
import { call, takingOrders, tools, type ToolContext } from "../src/tools.js";

const RUN = process.env.USANCE_AGENT_ACCOUNT_E2E === "1";
const BLEND_FAUCET = "https://ewqw4hx7oa.execute-api.us-east-1.amazonaws.com/getAssets";
const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const DEPLOYMENT: AgentDeployment = {
  accountWasmHash: "d22b66a35c616a3420455e0e3fd503a53dd5c3e4131684f4c0adc69ad203bec2",
  verifier: "CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB",
  spendingLimitPolicy: "CAFWDREHTSURLZYMMBTDNWWOQPDKZ24Y7ZA3A2M4SMRSLF25EISGJH3U",
  recipientGuardPolicy: "CBUMABMC4GUT66CJUSEVNLCFSSP23ZFQVEOBBZ72JXG5HUGTN5AISAAT",
};
const UNIT = BigInt(10_000_000);
const DAY_LEDGERS = 17_280;

async function friendbot(signer: Keypair) {
  const answer = await fetch(`https://friendbot.stellar.org?addr=${signer.publicKey()}`);
  if (!answer.ok) throw new Error("friendbot refused");
}

async function blendUsdc(signer: Keypair, server: rpc.Server) {
  const response = await fetch(`${BLEND_FAUCET}?userId=${signer.publicKey()}`);
  if (!response.ok) throw new Error(`the Blend faucet answered ${response.status}`);
  const tx = TransactionBuilder.fromXDR(await response.text(), Networks.TESTNET);
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS)
    throw new Error("the faucet transfer failed");
}

async function refusal(run: Promise<unknown>): Promise<string> {
  try {
    await run;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("the account allowed something it must refuse");
}

const amount = (units: bigint) => nativeToScVal(units, { type: "i128" });
const address = (id: string) => new Address(id).toScVal();

async function contractDigest(
  server: rpc.Server,
  network: Network,
  payer: Keypair,
  account: string
) {
  const payload = Buffer.alloc(32, 7);
  const preimage = xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("account"), val: address(account) }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("context_rule_ids"),
      val: xdr.ScVal.scvVec([xdr.ScVal.scvU32(1), xdr.ScVal.scvU32(4)]),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("signature_payload"),
      val: xdr.ScVal.scvBytes(payload),
    }),
  ]);
  const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), {
    fee: "100",
    networkPassphrase: network.passphrase,
  })
    .addOperation(new Contract(account).call("auth_digest", preimage))
    .setTimeout(60)
    .build();
  const simulated = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simulated) || simulated.result === undefined) {
    throw new Error("auth_digest could not be read");
  }
  const contract: unknown = scValToNative(simulated.result.retval);
  if (!(contract instanceof Uint8Array)) throw new Error("auth_digest did not return bytes");
  return {
    contract: Buffer.from(contract).toString("hex"),
    ours: Buffer.from(authDigest(account, payload, [1, 4])).toString("hex"),
  };
}

describe.skipIf(!RUN)("the agent lender account on Testnet", () => {
  it(
    "lets the agent lend within its limits and refuses everything else",
    async () => {
      const settings = readSettings({});
      const network = await loadNetwork(usanceApi(settings.apiUrl), settings);
      const server = new rpc.Server(network.rpcUrl);
      const owner = Keypair.random();
      const agentKey = Keypair.random();
      await friendbot(owner);
      await friendbot(agentKey);
      await blendUsdc(owner, server);
      const note = (line: string) => console.info(line);
      note(`owner ${owner.publicKey()}`);
      note(`agent key ${agentKey.publicKey()}`);

      const created = await createAgentAccount(network, owner, DEPLOYMENT);
      const account = created.account;
      note(`account ${account} created ${created.hash}`);

      const digest = await contractDigest(server, network, owner, account);
      expect(digest.ours).toBe(digest.contract);

      const funded = await sendFromSource(
        network,
        owner,
        new Contract(USDC).call(
          "transfer",
          address(owner.publicKey()),
          address(account),
          amount(BigInt(100) * UNIT)
        )
      );
      note(`owner funded the account with 100 USDC ${funded.hash}`);

      const latest = await server.getLatestLedger();
      const granted = await grantAgent(
        network,
        owner,
        account,
        DEPLOYMENT,
        {
          auction: network.contracts.auction,
          locker: network.contracts.locker,
          lendVault: network.contracts.lendVault,
          usdc: USDC,
        },
        {
          agentPublicKey: agentKey.rawPublicKey(),
          spendingLimit: BigInt(30) * UNIT,
          periodLedgers: DAY_LEDGERS,
          validUntilLedger: latest.sequence + 30 * DAY_LEDGERS,
        }
      );
      note(`rules ${JSON.stringify(granted.ids)} granted ${granted.hashes.join(" ")}`);
      const agent: AgentAccount = {
        account,
        verifier: DEPLOYMENT.verifier,
        keypair: agentKey,
        rules: new Map([
          [network.contracts.auction, granted.ids.auction],
          [network.contracts.locker, granted.ids.locker],
          [network.contracts.lendVault, granted.ids.lendVault],
          [USDC, granted.ids.usdc],
        ]),
      };

      const elsewhere = await refusal(
        callAsAccount(network, agentKey, agent, USDC, "transfer", [
          address(account),
          address(owner.publicKey()),
          amount(UNIT),
        ])
      );
      expect(elsewhere).toContain("#3245");
      note(`refused: send USDC outside the auction and vault (${elsewhere.slice(0, 120)})`);

      const overLimit = await refusal(
        callAsAccount(network, agentKey, agent, USDC, "transfer", [
          address(account),
          address(network.contracts.auction),
          amount(BigInt(31) * UNIT),
        ])
      );
      expect(overLimit).toContain("#3221");
      note(`refused: 31 USDC over the 30 USDC limit (${overLimit.slice(0, 120)})`);

      const rewire: AgentAccount = { ...agent, rules: new Map([[account, granted.ids.auction]]) };
      const ownRules = await refusal(
        callAsAccount(network, agentKey, rewire, account, "remove_context_rule", [
          xdr.ScVal.scvU32(granted.ids.usdc),
        ])
      );
      expect(ownRules).toContain("#3002");
      note(`refused: change the account's rules (${ownRules.slice(0, 120)})`);

      const xlmIn = await sendFromSource(
        network,
        owner,
        new Contract(XLM).call(
          "transfer",
          address(owner.publicKey()),
          address(account),
          amount(BigInt(5) * UNIT)
        )
      );
      note(`owner sent the account 5 XLM ${xlmIn.hash}`);
      const collateral: AgentAccount = { ...agent, rules: new Map([[XLM, granted.ids.usdc]]) };
      const moveCollateral = await refusal(
        callAsAccount(network, agentKey, collateral, XLM, "transfer", [
          address(account),
          address(network.contracts.auction),
          amount(UNIT),
        ])
      );
      expect(moveCollateral).toContain("#3002");
      note(`refused: move a token it has no rule for, here XLM (${moveCollateral.slice(0, 120)})`);

      const api = usanceApi(settings.apiUrl);
      const now = Math.floor(Date.now() / 1000);
      const open = (await api.auctions()).find((a) => takingOrders(a, now));
      if (open === undefined)
        throw new Error("no auction is taking orders, so the agent cannot lend now");
      const context: ToolContext = {
        api,
        settings,
        network: async () => network,
        agent: () =>
          loadAgent(network, { keypair: agentKey, account, verifier: DEPLOYMENT.verifier }, USDC),
        now: () => Math.floor(Date.now() / 1000),
      };
      const lend = tools.find((t) => t.name === "usance_prepare_lend_order");
      if (lend === undefined) throw new Error("no lend tool");
      const lent = await call(lend, context, {
        owner: account,
        auctionId: open.id,
        amount: "10",
        minRate: "4.75",
      });
      note(`agent lent through the tools: ${lent.summary}`);

      const beyond = await refusal(
        call(lend, context, { owner: account, auctionId: open.id, amount: "25", minRate: "4.75" })
      );
      expect(beyond).toContain("#3221");
      note(
        `refused through the tools: a second order past the daily limit (${beyond.slice(0, 120)})`
      );
    },
    20 * 60_000
  );
});

import { Keypair, Networks, TransactionBuilder } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { usanceApi } from "../src/api.js";
import { loadNetwork, type Network } from "../src/chain.js";
import { readSettings } from "../src/settings.js";
import { call, tools, type ToolContext } from "../src/tools.js";

const RUN = process.env.USANCE_AGENT_E2E === "1";
const BLEND_FAUCET = "https://ewqw4hx7oa.execute-api.us-east-1.amazonaws.com/getAssets";
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

function find(name: string) {
  const found = tools.find((t) => t.name === name);
  if (found === undefined) throw new Error(`no tool ${name}`);
  return found;
}

function field(data: unknown, key: string): unknown {
  return typeof data === "object" && data !== null ? Reflect.get(data, key) : undefined;
}

function text(data: unknown, key: string): string {
  const value = field(data, key);
  if (typeof value !== "string") throw new Error(`the tool did not return ${key}`);
  return value;
}

async function funded(): Promise<Keypair> {
  const signer = Keypair.random();
  const friendbot = await fetch(`https://friendbot.stellar.org?addr=${signer.publicKey()}`);
  if (!friendbot.ok) throw new Error("friendbot refused");
  const response = await fetch(`${BLEND_FAUCET}?userId=${signer.publicKey()}`);
  if (!response.ok) throw new Error(`the Blend faucet answered ${response.status}`);
  const tx = TransactionBuilder.fromXDR(await response.text(), Networks.TESTNET);
  tx.sign(signer);
  const settings = readSettings({});
  const context = await contextFor(settings);
  await call(find("usance_submit_signed"), context, { signedXdr: tx.toXDR() });
  return signer;
}

async function contextFor(settings = readSettings({})): Promise<ToolContext> {
  const api = usanceApi(settings.apiUrl);
  const network: Network = await loadNetwork(api, settings);
  return {
    api,
    settings,
    network: async () => network,
    agent: async () => null,
    now: () => Math.floor(Date.now() / 1000),
  };
}

function sign(xdr: string, signer: Keypair, passphrase: string): string {
  const tx = TransactionBuilder.fromXDR(xdr, passphrase);
  tx.sign(signer);
  return tx.toXDR();
}

async function orderStatus(context: ToolContext, owner: string, commitment: string) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const account = await call(find("usance_account"), context, { address: owner });
    const orders = field(account.data, "orders");
    const order = Array.isArray(orders)
      ? orders.find((o: unknown) => field(o, "commitment") === commitment)
      : undefined;
    const status = field(order, "status");
    if (typeof status === "string") return status;
    await pause(4_000);
  }
  return null;
}

describe.skipIf(!RUN)("an agent lends through the Usance agent tools on Testnet", () => {
  it(
    "finds an auction, commits a sealed order, sees it recorded, and cancels it",
    async () => {
      const context = await contextFor();
      const network = await context.network();
      const lender = await funded();
      const owner = lender.publicKey();

      const open = await call(find("usance_open_auctions"), context, {});
      expect(Array.isArray(open.data) && open.data.length > 0, "no auction is taking orders").toBe(
        true
      );
      const first: unknown = Array.isArray(open.data) ? open.data[0] : undefined;
      const auctionId = field(first, "auctionId");
      const minOrder = text(first, "minOrder").replace(" USDC", "");
      if (typeof auctionId !== "number") throw new Error("the tool returned no auction id");

      const results: string[] = [];
      for (const keep of [false, true]) {
        const prepared = await call(find("usance_prepare_lend_order"), context, {
          owner,
          auctionId,
          amount: minOrder,
          minRate: keep ? "4.75" : "5",
        });
        const commitment = text(prepared.data, "commitment");
        const sent = await call(find("usance_submit_signed"), context, {
          signedXdr: sign(text(prepared.data, "xdr"), lender, network.passphrase),
        });
        results.push(
          `commit ${text(sent.data, "hash")} auction ${auctionId} ${keep ? "kept" : "cancelled"}`
        );
        expect(await orderStatus(context, owner, commitment)).toBe("Committed");

        if (!keep) {
          const cancel = await call(find("usance_prepare_cancel_order"), context, {
            owner,
            auctionId,
            commitment,
          });
          const cancelled = await call(find("usance_submit_signed"), context, {
            signedXdr: sign(text(cancel.data, "xdr"), lender, network.passphrase),
          });
          results.push(`cancel ${text(cancelled.data, "hash")}`);
          let status = await orderStatus(context, owner, commitment);
          for (let attempt = 0; status === "Committed" && attempt < 30; attempt += 1) {
            await pause(4_000);
            status = await orderStatus(context, owner, commitment);
          }
          expect(status).not.toBe("Committed");
        }
      }
      console.info(`agent lender ${owner}\n${results.join("\n")}`);
    },
    15 * 60_000
  );
});

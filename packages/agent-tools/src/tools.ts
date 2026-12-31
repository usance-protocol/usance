import type { AuctionDetail } from "@usance/api-schema";
import { lendPreview, parseRate, parseUnits, unitsText, type Terms } from "@usance/sdk";
import { z } from "zod";
import type { Api } from "./api.js";
import { sendAsAccount } from "./account.js";
import { isAgentAccount, type Agent } from "./agent.js";
import {
  buildCancelFor,
  buildDepositFor,
  buildLendFor,
  buildRedeemFor,
  isOwner,
  prepareCancel,
  prepareLend,
  prepareRedeem,
  prepareVaultDeposit,
  submitSigned,
  type Network,
} from "./chain.js";
import { checkAmount, checkLend, percent, USDC_DECIMALS, type Settings } from "./settings.js";

export interface ToolContext {
  api: Api;
  settings: Settings;
  network: () => Promise<Network>;
  agent: () => Promise<Agent | null>;
  now: () => number;
}

export interface ToolResult {
  summary: string;
  data: unknown;
}

export interface Tool<S extends z.ZodObject = z.ZodObject> {
  name: string;
  title: string;
  description: string;
  input: S;
  readOnly: boolean;
  run: (context: ToolContext, args: z.infer<S>) => Promise<ToolResult>;
}

const COMMIT_MARGIN_SECONDS = 120;

const address = z.string().describe("A Stellar account (G...) or contract (C...) address");
const usdc = z.string().describe('An amount of USDC as a decimal, for example "250" or "12.5"');

const usdcText = (units: bigint) => `${unitsText(units, USDC_DECIMALS)} USDC`;
const iso = (seconds: string | number) => new Date(Number(seconds) * 1000).toISOString();

function owner(text: string): string {
  if (!isOwner(text)) throw new Error(`${text} is not a Stellar account or contract address.`);
  return text;
}

function amountOf(text: string): bigint {
  const amount = parseUnits(text, USDC_DECIMALS);
  if (amount === null || amount <= BigInt(0)) {
    throw new Error(`${text} is not an amount of USDC with at most 7 decimals.`);
  }
  return amount;
}

export function termsOf(detail: AuctionDetail): Terms {
  return {
    termDays: detail.config.term_days,
    bondBps: detail.config.bond_bps,
    initialMarginBps: detail.config.initial_margin_bps,
    maintenanceMarginBps: detail.config.maintenance_margin_bps,
    servicingFeeBps: detail.config.servicing_fee_bps,
    rateCapTicks: detail.config.rate_cap_ticks,
  };
}

export function takingOrders(
  detail: { status: string; commitStart: string; commitEnd: string },
  now: number
) {
  return (
    detail.status === "Open" &&
    Number(detail.commitStart) <= now &&
    now < Number(detail.commitEnd) - COMMIT_MARGIN_SECONDS
  );
}

async function openAuction(context: ToolContext, auctionId: number): Promise<AuctionDetail> {
  const detail = await context.api.auction(auctionId);
  if (detail === null) throw new Error(`Auction ${auctionId} does not exist.`);
  if (!takingOrders(detail, context.now())) {
    throw new Error(`Auction ${auctionId} is not taking orders now.`);
  }
  return detail;
}

function tool<S extends z.ZodObject>(spec: Tool<S>): Tool<S> {
  return spec;
}

export function call<S extends z.ZodObject>(spec: Tool<S>, context: ToolContext, args: unknown) {
  return spec.run(context, spec.input.parse(args));
}

export const tools = [
  tool({
    name: "usance_markets",
    title: "Usance markets",
    description:
      "Lists Usance's fixed-rate markets: the collateral token, the loan length in days, whether the market is paused, and its terms (smallest order, bond, margins, rate cap).",
    input: z.object({}),
    readOnly: true,
    run: async (context) => {
      const markets = await context.api.markets();
      return {
        summary: `${markets.length} markets, ${markets.filter((m) => m.paused).length} paused.`,
        data: markets.map((m) => ({
          collateral: m.collateral,
          purchase: m.purchase,
          termDays: m.termDays,
          paused: m.paused,
          minOrder: usdcText(BigInt(m.terms.min_order)),
          bondBps: m.terms.bond_bps,
          rateCap: percent(m.terms.rate_cap_ticks),
        })),
      };
    },
  }),
  tool({
    name: "usance_term_rates",
    title: "Usance term rates",
    description:
      "Shows the clearing rates of recent Usance auctions for one loan length (7, 28 or 91 days), newest first, with the USDC matched at each.",
    input: z.object({ termDays: z.number().int().positive().describe("Loan length in days") }),
    readOnly: true,
    run: async (context, { termDays }) => {
      const rates = [...(await context.api.rates(termDays))].sort(
        (a, b) => b.auctionId - a.auctionId
      );
      const latest = rates[0];
      return {
        summary:
          latest === undefined
            ? `No ${termDays}-day auction has cleared yet.`
            : `The last ${termDays}-day auction cleared at ${percent(latest.rateTick)}.`,
        data: rates.slice(0, 20).map((r) => ({
          auctionId: r.auctionId,
          rate: percent(r.rateTick),
          matched: usdcText(BigInt(r.matched)),
          clearedAt: iso(r.revealEnd),
        })),
      };
    },
  }),
  tool({
    name: "usance_open_auctions",
    title: "Usance auctions taking orders",
    description:
      "Lists the Usance auctions that are taking sealed orders now, with their collateral, loan length, when orders close, when rates are revealed, the smallest order and the bond.",
    input: z.object({}),
    readOnly: true,
    run: async (context) => {
      const now = context.now();
      const open = (await context.api.auctions()).filter((a) => takingOrders(a, now));
      const details = await Promise.all(open.map((a) => context.api.auction(a.id)));
      const rows = details
        .filter((d): d is AuctionDetail => d !== null)
        .map((d) => ({
          auctionId: d.id,
          collateral: d.collateralToken,
          termDays: d.termDays,
          ordersClose: iso(d.commitEnd),
          revealEnds: iso(d.revealEnd),
          minOrder: usdcText(BigInt(d.config.min_order)),
          bondBps: d.config.bond_bps,
          rateCap: percent(d.config.rate_cap_ticks),
        }));
      return { summary: `${rows.length} auctions are taking orders.`, data: rows };
    },
  }),
  tool({
    name: "usance_auction",
    title: "One Usance auction",
    description:
      "Shows one Usance auction: its status, window, terms, clearing rate if it cleared, and its orders (rates stay hidden until revealed).",
    input: z.object({ auctionId: z.number().int().nonnegative() }),
    readOnly: true,
    run: async (context, { auctionId }) => {
      const detail = await context.api.auction(auctionId);
      if (detail === null) throw new Error(`Auction ${auctionId} does not exist.`);
      return {
        summary: `Auction ${auctionId} is ${detail.status}${detail.rateTick === null ? "" : ` at ${percent(detail.rateTick)}`}.`,
        data: detail,
      };
    },
  }),
  tool({
    name: "usance_account",
    title: "A Usance account",
    description:
      "Shows one address's Usance orders, claims, loans and Lend vault position, read from Usance's API.",
    input: z.object({ address }),
    readOnly: true,
    run: async (context, args) => {
      const who = owner(args.address);
      const [account, vault] = await Promise.all([
        context.api.account(who),
        context.api.vaultLender(who),
      ]);
      return {
        summary: `${account.orders.length} orders, ${account.claims.length} claim positions, ${account.obligations.length} loans.`,
        data: { ...account, vault },
      };
    },
  }),
  tool({
    name: "usance_lend_preview",
    title: "Preview a Usance lend order",
    description:
      "Works out what a sealed lend order would lock and what it pays at the lowest rate accepted, from the auction's own terms and the contracts' arithmetic. Nothing is sent.",
    input: z.object({
      auctionId: z.number().int().nonnegative(),
      amount: usdc,
      minRate: z
        .string()
        .describe('The lowest yearly rate accepted, in percent, for example "4.5"'),
    }),
    readOnly: true,
    run: async (context, args) => {
      const detail = await openAuction(context, args.auctionId);
      const amount = amountOf(args.amount);
      const rateTicks = parseRate(args.minRate);
      if (rateTicks === null) throw new Error(`${args.minRate} is not a rate in percent.`);
      const preview = lendPreview(amount, rateTicks, termsOf(detail));
      return {
        summary: `Lending ${usdcText(amount)} locks ${usdcText(preview.total)} (bond ${usdcText(preview.bond)}) and pays back at least ${usdcText(preview.faceAtMin)} after ${detail.termDays} days if matched.`,
        data: {
          auctionId: detail.id,
          lend: usdcText(amount),
          bond: usdcText(preview.bond),
          locked: usdcText(preview.total),
          repaidAtLeast: usdcText(preview.faceAtMin),
          termDays: detail.termDays,
          ordersClose: iso(detail.commitEnd),
        },
      };
    },
  }),
  tool({
    name: "usance_prepare_lend_order",
    title: "Prepare a sealed Usance lend order",
    description:
      "Prepares an unsigned transaction that commits a sealed lend order to an open auction. The rate is time-locked to the reveal window and revealed automatically by Usance's keeper, so the owner never has to come back. The owner signs and sends it. Keep the returned commitment to cancel the order before orders close.",
    input: z.object({
      owner: address,
      auctionId: z.number().int().nonnegative(),
      amount: usdc,
      minRate: z
        .string()
        .describe('The lowest yearly rate accepted, in percent, for example "4.5"'),
    }),
    readOnly: false,
    run: async (context, args) => {
      const who = owner(args.owner);
      const detail = await openAuction(context, args.auctionId);
      const amount = amountOf(args.amount);
      const rateTick = parseRate(args.minRate);
      if (rateTick === null) throw new Error(`${args.minRate} is not a rate in percent.`);
      if (rateTick > detail.config.rate_cap_ticks) {
        throw new Error(`The auction's rate cap is ${percent(detail.config.rate_cap_ticks)}.`);
      }
      if (amount < BigInt(detail.config.min_order)) {
        throw new Error(`The smallest order is ${usdcText(BigInt(detail.config.min_order))}.`);
      }
      const refused = checkLend(context.settings.policy, {
        rateTicks: rateTick,
        termDays: detail.termDays,
        amount,
      });
      if (refused !== null) throw new Error(refused);
      const preview = lendPreview(amount, rateTick, termsOf(detail));
      const network = await context.network();
      const order = {
        owner: who,
        auctionId: detail.id,
        amount,
        rateTick,
        commitEnd: BigInt(detail.commitEnd),
      };
      const agent = await context.agent();
      if (isAgentAccount(agent, who)) {
        const built = await buildLendFor(network, order, agent.keypair.publicKey());
        const sent = await sendAsAccount(network, agent.keypair, built.tx, agent);
        return {
          summary: `Sent as the agent account: lend ${usdcText(amount)} in auction ${detail.id} at no less than ${percent(rateTick)} for ${detail.termDays} days, locking ${usdcText(preview.total)}. Confirmed in ledger ${sent.ledger}: ${sent.hash}`,
          data: {
            hash: sent.hash,
            ledger: sent.ledger,
            commitment: built.commitment,
            salt: built.salt,
          },
        };
      }
      const prepared = await prepareLend(network, order);
      return {
        summary: `Ready to sign: lend ${usdcText(amount)} in auction ${detail.id} at no less than ${percent(rateTick)} for ${detail.termDays} days. It locks ${usdcText(preview.total)} including a ${usdcText(preview.bond)} bond. Orders close ${iso(detail.commitEnd)}; the keeper reveals the rate after that.`,
        data: { ...prepared, locked: usdcText(preview.total), ordersClose: iso(detail.commitEnd) },
      };
    },
  }),
  tool({
    name: "usance_prepare_cancel_order",
    title: "Prepare cancelling a Usance order",
    description:
      "Prepares an unsigned transaction that cancels a committed order before its auction's orders close and returns the locked USDC and bond to the owner.",
    input: z.object({
      owner: address,
      auctionId: z.number().int().nonnegative(),
      commitment: z.string().describe("The order's commitment, 64 hex characters"),
    }),
    readOnly: false,
    run: async (context, args) => {
      const network = await context.network();
      const order = {
        owner: owner(args.owner),
        auctionId: args.auctionId,
        commitment: args.commitment.toLowerCase(),
      };
      const agent = await context.agent();
      if (isAgentAccount(agent, order.owner)) {
        const tx = await buildCancelFor(network, order, agent.keypair.publicKey());
        const sent = await sendAsAccount(network, agent.keypair, tx, agent);
        return {
          summary: `Sent as the agent account: cancelled the order in auction ${args.auctionId}: ${sent.hash}`,
          data: sent,
        };
      }
      const xdr = await prepareCancel(network, order);
      return {
        summary: `Ready to sign: cancel the order in auction ${args.auctionId}.`,
        data: { xdr },
      };
    },
  }),
  tool({
    name: "usance_prepare_redeem",
    title: "Prepare redeeming Usance claims",
    description:
      "Prepares an unsigned transaction that redeems claim tokens of a loan series for USDC once the loan has ended.",
    input: z.object({ owner: address, seriesId: z.number().int().nonnegative(), amount: usdc }),
    readOnly: false,
    run: async (context, args) => {
      const amount = amountOf(args.amount);
      const network = await context.network();
      const claim = { owner: owner(args.owner), seriesId: args.seriesId, amount };
      const agent = await context.agent();
      if (isAgentAccount(agent, claim.owner)) {
        const tx = await buildRedeemFor(network, claim, agent.keypair.publicKey());
        const sent = await sendAsAccount(network, agent.keypair, tx, agent);
        return {
          summary: `Sent as the agent account: redeemed ${usdcText(amount)} of series ${args.seriesId}: ${sent.hash}`,
          data: sent,
        };
      }
      const xdr = await prepareRedeem(network, claim);
      return {
        summary: `Ready to sign: redeem ${usdcText(amount)} of series ${args.seriesId}.`,
        data: { xdr },
      };
    },
  }),
  tool({
    name: "usance_prepare_vault_deposit",
    title: "Prepare a Usance Lend vault deposit",
    description:
      "Prepares an unsigned transaction that deposits USDC in Usance's Lend vault, where it earns in Blend until queued offers are matched.",
    input: z.object({ owner: address, amount: usdc }),
    readOnly: false,
    run: async (context, args) => {
      const amount = amountOf(args.amount);
      const refused = checkAmount(context.settings.policy, amount);
      if (refused !== null) throw new Error(refused);
      const network = await context.network();
      const deposit = { owner: owner(args.owner), amount };
      const agent = await context.agent();
      if (isAgentAccount(agent, deposit.owner)) {
        const tx = await buildDepositFor(network, deposit, agent.keypair.publicKey());
        const sent = await sendAsAccount(network, agent.keypair, tx, agent);
        return {
          summary: `Sent as the agent account: deposited ${usdcText(amount)} in the Lend vault: ${sent.hash}`,
          data: sent,
        };
      }
      const xdr = await prepareVaultDeposit(network, deposit);
      return {
        summary: `Ready to sign: deposit ${usdcText(amount)} in the Lend vault.`,
        data: { xdr },
      };
    },
  }),
  tool({
    name: "usance_submit_signed",
    title: "Send a signed Usance transaction",
    description:
      "Sends a transaction that its owner has already signed, and waits for Testnet to confirm it. It cannot sign anything.",
    input: z.object({
      signedXdr: z.string().describe("The signed transaction envelope, base64 XDR"),
    }),
    readOnly: false,
    run: async (context, args) => {
      const sent = await submitSigned(await context.network(), args.signedXdr);
      return { summary: `Confirmed in ledger ${sent.ledger}: ${sent.hash}`, data: sent };
    },
  }),
];

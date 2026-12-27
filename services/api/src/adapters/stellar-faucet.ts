import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  NotFoundError,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import type { FaucetAsset, FaucetChain, Holding } from "../ports/faucet.js";

export interface StellarFaucetOptions {
  horizonUrl: string;
  networkPassphrase: string;
  distributor: Keypair;
  assets: readonly FaucetAsset[];
  friendbotUrl: string | null;
}

async function accountOrNull(server: Horizon.Server, address: string) {
  try {
    return await server.loadAccount(address);
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

export class StellarFaucet implements FaucetChain {
  readonly #server: Horizon.Server;
  readonly #options: StellarFaucetOptions;
  readonly #approval = new Map<string, boolean>();

  constructor(options: StellarFaucetOptions) {
    this.#options = options;
    this.#server = new Horizon.Server(options.horizonUrl);
  }

  async #approvalRequired(issuer: string): Promise<boolean> {
    const known = this.#approval.get(issuer);
    if (known !== undefined) return known;
    const account = await this.#server.loadAccount(issuer);
    const required = account.flags.auth_required;
    this.#approval.set(issuer, required);
    return required;
  }

  async holdings(address: string): Promise<Holding[] | null> {
    const account = await accountOrNull(this.#server, address);
    if (account === null) return null;
    return Promise.all(
      this.#options.assets.map(async (asset) => {
        const line = account.balances.find(
          (balance) =>
            "asset_code" in balance &&
            "asset_issuer" in balance &&
            balance.asset_code === asset.code &&
            balance.asset_issuer === asset.issuer
        );
        const authorized =
          line !== undefined && "is_authorized" in line ? line.is_authorized === true : false;
        return {
          asset,
          trusted: line !== undefined,
          authorized,
          approvalRequired: await this.#approvalRequired(asset.issuer),
        };
      })
    );
  }

  async ready(): Promise<void> {
    const me = this.#options.distributor.publicKey();
    let account = await accountOrNull(this.#server, me);
    if (account === null) {
      if (this.#options.friendbotUrl === null)
        throw new Error("the faucet's distributor account does not exist");
      const answer = await fetch(`${this.#options.friendbotUrl}?addr=${encodeURIComponent(me)}`);
      if (!answer.ok) throw new Error(`Friendbot answered ${answer.status} for the distributor`);
      account = await this.#server.loadAccount(me);
    }
    const missing = this.#options.assets.filter(
      (asset) =>
        !account.balances.some(
          (balance) =>
            "asset_code" in balance &&
            "asset_issuer" in balance &&
            balance.asset_code === asset.code &&
            balance.asset_issuer === asset.issuer
        )
    );
    if (missing.length === 0) return;
    const builder = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.#options.networkPassphrase,
    }).setTimeout(120);
    for (const asset of missing) {
      builder.addOperation(Operation.changeTrust({ asset: new Asset(asset.code, asset.issuer) }));
    }
    const tx = builder.build();
    tx.sign(this.#options.distributor);
    await this.#server.submitTransaction(tx);
  }

  async pay(address: string, approve: readonly FaucetAsset[], amount: bigint): Promise<string> {
    const distributor = this.#options.distributor;
    const account = await this.#server.loadAccount(distributor.publicKey());
    const builder = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.#options.networkPassphrase,
    }).setTimeout(60);
    for (const asset of approve) {
      builder.addOperation(
        Operation.setTrustLineFlags({
          source: asset.issuer,
          trustor: address,
          asset: new Asset(asset.code, asset.issuer),
          flags: { authorized: true },
        })
      );
    }
    const whole = amount / BigInt(10_000_000);
    const fraction = (amount % BigInt(10_000_000)).toString().padStart(7, "0");
    for (const asset of this.#options.assets) {
      builder.addOperation(
        Operation.payment({
          destination: address,
          asset: new Asset(asset.code, asset.issuer),
          amount: `${whole}.${fraction}`,
        })
      );
    }
    const tx = builder.build();
    tx.sign(distributor);
    const result = await this.#server.submitTransaction(tx);
    return result.hash;
  }
}

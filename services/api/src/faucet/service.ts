import type { Faucet, FaucetChain, Grant, GrantStore } from "../ports/faucet.js";

export interface FaucetPolicy {
  amount: bigint;
  decimals: number;
  windowSeconds: number;
}

function units(amount: bigint, decimals: number): string {
  return (amount * BigInt(10) ** BigInt(decimals)).toString();
}

export class FaucetService implements Faucet {
  readonly #chain: FaucetChain;
  readonly #grants: GrantStore;
  readonly #policy: FaucetPolicy;

  constructor(chain: FaucetChain, grants: GrantStore, policy: FaucetPolicy) {
    this.#chain = chain;
    this.#grants = grants;
    this.#policy = policy;
  }

  async grant(address: string, ip: string): Promise<Grant> {
    const holdings = await this.#chain.holdings(address);
    if (holdings === null) {
      return {
        kind: "refused",
        status: 409,
        code: "no_account",
        message: "this account does not exist on Testnet yet; fund it with Friendbot first",
      };
    }
    const missing = holdings.filter((item) => !item.trusted).map((item) => item.asset.code);
    if (missing.length > 0) {
      return {
        kind: "refused",
        status: 409,
        code: "missing_trustlines",
        message: `add ${missing.join(", ")} to the wallet first`,
      };
    }
    const reservation = await this.#grants.reserve(address, ip, this.#policy.windowSeconds);
    if (reservation === null) {
      return {
        kind: "refused",
        status: 429,
        code: "already_granted",
        message: "this address or IP address already received test collateral in the last 24 hours",
      };
    }
    const approve = holdings
      .filter((item) => item.approvalRequired && !item.authorized)
      .map((item) => item.asset);
    const base = units(this.#policy.amount, this.#policy.decimals);
    try {
      const hash = await this.#chain.pay(address, approve, BigInt(base));
      await this.#grants.confirm(reservation, hash);
      return {
        kind: "granted",
        hash,
        assets: holdings.map((item) => ({ code: item.asset.code, amount: base })),
      };
    } catch (error) {
      await this.#grants.release(reservation);
      throw error;
    }
  }
}

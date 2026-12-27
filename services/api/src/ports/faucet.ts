export interface FaucetAsset {
  code: string;
  issuer: string;
}

export interface Holding {
  asset: FaucetAsset;
  trusted: boolean;
  authorized: boolean;
  approvalRequired: boolean;
}

export interface FaucetChain {
  holdings(address: string): Promise<Holding[] | null>;
  pay(address: string, approve: readonly FaucetAsset[], amount: bigint): Promise<string>;
}

export interface GrantStore {
  reserve(address: string, ip: string, windowSeconds: number): Promise<number | null>;
  confirm(id: number, hash: string): Promise<void>;
  release(id: number): Promise<void>;
}

export type Grant =
  | { kind: "granted"; hash: string; assets: { code: string; amount: string }[] }
  | { kind: "refused"; status: 409 | 429 | 502; code: string; message: string };

export interface Faucet {
  grant(address: string, ip: string): Promise<Grant>;
}

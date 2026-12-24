export interface TokenInfo {
  code: string;
  name: string;
  plain: string;
  issuer: string;
  homeDomain: string;
  logo: string;
}

export const USDC: TokenInfo = {
  code: "USDC",
  name: "USD Coin",
  plain: "The dollar stablecoin issued by Circle, redeemable one for one for US dollars",
  issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  homeDomain: "centre.io",
  logo: "/tokens/usdc.png",
};

export const CETES: TokenInfo = {
  code: "CETES",
  name: "Etherfuse CETES",
  plain: "Mexico's short-term treasury certificates, tokenized by Etherfuse",
  issuer: "GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4",
  homeDomain: "sand.etherfuse.com",
  logo: "/tokens/cetes.webp",
};

export const MARKET_TERMS = {
  initialMarginBps: 12_000,
  maintenanceMarginBps: 11_000,
  servicingFeeBps: 30,
  bondBps: 50,
  collateralClawback: true,
};

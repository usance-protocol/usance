import {
  arbitrumSepolia,
  arcTestnet,
  avalancheFuji,
  baseSepolia,
  inkSepolia,
  lineaSepolia,
  monadTestnet,
  optimismSepolia,
  polygonAmoy,
  seiTestnet,
  sepolia,
  unichainSepolia,
  worldchainSepolia,
  type Chain,
} from "viem/chains";
import { TESTNET } from "@/config/testnet";

export const STELLAR_DOMAIN = 27;
export const STANDARD_FINALITY = 2000;
export const CCTP_DECIMALS = 6;

export const CIRCLE = {
  iris: "https://iris-api-sandbox.circle.com",
  forwarder: "CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ",
  messenger: "0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA",
  usdc: {
    code: "USDC",
    issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    contract: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  },
} as const;

export interface SourceChain {
  key: string;
  name: string;
  domain: number;
  usdc: `0x${string}`;
  chain: Chain;
  minutes: string;
}

export function logoOf(source: SourceChain): string {
  return `/chains/${source.key}.svg`;
}

const L1_FINALITY = "about 15 to 19 minutes";

export const DEFAULT_SOURCE: SourceChain = {
  key: "base-sepolia",
  name: "Base Sepolia",
  domain: 6,
  usdc: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  chain: baseSepolia,
  minutes: L1_FINALITY,
};

export const SOURCE_CHAINS: readonly SourceChain[] = [
  {
    key: "ethereum-sepolia",
    name: "Ethereum Sepolia",
    domain: 0,
    usdc: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
    chain: sepolia,
    minutes: L1_FINALITY,
  },
  DEFAULT_SOURCE,
  {
    key: "arbitrum-sepolia",
    name: "Arbitrum Sepolia",
    domain: 3,
    usdc: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
    chain: arbitrumSepolia,
    minutes: L1_FINALITY,
  },
  {
    key: "op-sepolia",
    name: "OP Sepolia",
    domain: 2,
    usdc: "0x5fd84259d66Cd46123540766Be93DFE6D43130D7",
    chain: optimismSepolia,
    minutes: L1_FINALITY,
  },
  {
    key: "arc-testnet",
    name: "Arc Testnet",
    domain: 26,
    usdc: "0x3600000000000000000000000000000000000000",
    chain: arcTestnet,
    minutes: "about a second",
  },
  {
    key: "avalanche-fuji",
    name: "Avalanche Fuji",
    domain: 1,
    usdc: "0x5425890298aed601595a70AB815c96711a31Bc65",
    chain: avalancheFuji,
    minutes: "about 8 seconds",
  },
  {
    key: "polygon-amoy",
    name: "Polygon Amoy",
    domain: 7,
    usdc: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
    chain: polygonAmoy,
    minutes: "about 8 seconds",
  },
  {
    key: "unichain-sepolia",
    name: "Unichain Sepolia",
    domain: 10,
    usdc: "0x31d0220469e10c4E71834a79b1f276d740d3768F",
    chain: unichainSepolia,
    minutes: L1_FINALITY,
  },
  {
    key: "world-chain-sepolia",
    name: "World Chain Sepolia",
    domain: 14,
    usdc: "0x66145f38cBAC35Ca6F1Dfb4914dF98F1614aeA88",
    chain: worldchainSepolia,
    minutes: L1_FINALITY,
  },
  {
    key: "ink-sepolia",
    name: "Ink Sepolia",
    domain: 21,
    usdc: "0xFabab97dCE620294D2B0b0e46C68964e326300Ac",
    chain: inkSepolia,
    minutes: "about 30 minutes",
  },
  {
    key: "monad-testnet",
    name: "Monad Testnet",
    domain: 15,
    usdc: "0x534b2f3A21130d7a60830c2Df862319e593943A3",
    chain: monadTestnet,
    minutes: "about 5 seconds",
  },
  {
    key: "sei-testnet",
    name: "Sei Testnet",
    domain: 16,
    usdc: "0x4fCF1784B31630811181f670Aea7A7bEF803eaED",
    chain: seiTestnet,
    minutes: "about 5 seconds",
  },
  {
    key: "linea-sepolia",
    name: "Linea Sepolia",
    domain: 11,
    usdc: "0xFEce4462D57bD51A6A552365A011b95f0E16d9B7",
    chain: lineaSepolia,
    minutes: "6 to 32 hours",
  },
];

export function chainByKey(key: string): SourceChain | undefined {
  return SOURCE_CHAINS.find((item) => item.key === key);
}

export function chainById(id: number): SourceChain | undefined {
  return SOURCE_CHAINS.find((item) => item.chain.id === id);
}

export function landsInMarketToken(marketToken: string = TESTNET.usdc): boolean {
  return marketToken === CIRCLE.usdc.contract;
}

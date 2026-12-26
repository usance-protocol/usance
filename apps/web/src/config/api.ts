import { z } from "zod";

const DEFAULT_API = "https://148.113.179.65";

export const API_URL = z
  .url({ protocol: /^https?$/ })
  .parse(process.env.NEXT_PUBLIC_USANCE_API_URL ?? DEFAULT_API)
  .replace(/\/+$/, "");

const DEFAULT_RPC = "https://soroban-testnet.stellar.org";

export const BROWSER_RPC_URL = z
  .url({ protocol: /^https$/ })
  .parse(process.env.NEXT_PUBLIC_USANCE_RPC_URL ?? DEFAULT_RPC);

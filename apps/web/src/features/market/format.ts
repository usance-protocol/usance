export const percent = (bp: number) => `${(bp / 100).toFixed(2)} %`;
export const usdc = (amount: number) => `${new Intl.NumberFormat("en-US").format(amount)} USDC`;
export const compactUsdc = (amount: number) =>
  `${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(amount)} USDC`;

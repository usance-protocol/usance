export const TOUR_KEY = "usance-desk-tour";
export const TOUR_VERSION = "3";
export const TOUR_PENDING = "usance-desk-tour-pending";

export interface TourStep {
  target: string | null;
  title: string;
  description: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: null,
    title: "Welcome to the Desk",
    description:
      "This is where you lend and borrow USDC at a fixed rate with your own wallet. It runs on Stellar Testnet, so everything here uses test funds.",
  },
  {
    target: "connect",
    title: "Connect a wallet",
    description:
      "Pick one of the seven wallets offered, such as LOBSTR or xBull; it signs each transaction after you review it here. New to Testnet? The Testnet guide gets you free test funds.",
  },
  {
    target: "positions",
    title: "Your positions",
    description:
      "Orders, the loans you hold and owe, and the one step each needs next, such as revealing an order or redeeming a claim.",
  },
  {
    target: "nav-lend",
    title: "Lend USDC",
    description:
      "Pick an auction and seal the lowest rate you accept. Everyone matched earns the one clearing rate, repaid at face value after maturity.",
  },
  {
    target: "nav-borrow",
    title: "Borrow USDC",
    description:
      "Lock tokenised bills or bonds and seal the highest rate you would pay. A live preview shows what you lock, what you receive and what you repay.",
  },
  {
    target: "nav-vault",
    title: "The lend vault",
    description:
      "Deposit once and let idle USDC earn in Blend until your queued offers are matched.",
  },
];

export function targetSelector(target: string): string {
  return `[data-tour="${target}"]`;
}

export type TourStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function shouldStart(storage: TourStorage | null): boolean {
  if (storage === null) {
    return false;
  }
  try {
    return storage.getItem(TOUR_KEY) !== TOUR_VERSION;
  } catch (error) {
    console.warn("the Desk tour could not read whether it has run", error);
    return false;
  }
}

export function remember(storage: TourStorage | null): void {
  try {
    storage?.setItem(TOUR_KEY, TOUR_VERSION);
  } catch (error) {
    console.warn("the Desk tour could not record that it has run", error);
  }
}

export function takePending(storage: TourStorage | null): boolean {
  try {
    const pending = storage?.getItem(TOUR_PENDING) === "1";
    storage?.removeItem(TOUR_PENDING);
    return pending;
  } catch (error) {
    console.warn("the Desk tour could not read a requested replay", error);
    return false;
  }
}

export function setPending(storage: TourStorage | null): void {
  try {
    storage?.setItem(TOUR_PENDING, "1");
  } catch (error) {
    console.warn("the Desk tour could not record a requested replay", error);
  }
}

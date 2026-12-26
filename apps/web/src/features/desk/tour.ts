export const TOUR_KEY = "usance-desk-tour";
export const TOUR_VERSION = "1";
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
      "This is where you lend and borrow USDC at a fixed rate. It runs on Stellar Testnet, so everything here uses test funds.",
  },
  {
    target: "rates",
    title: "Fixed rates by loan length",
    description:
      "Each figure is the rate the last auction for that loan length cleared at. Everyone in that auction lends or borrows at it until the loan ends.",
  },
  {
    target: "next-auction",
    title: "The next auction",
    description:
      "This counts down to when the next auction opens for orders. Each rate stays sealed until ordering closes, so nobody can see and undercut it.",
  },
  {
    target: "recent",
    title: "Recent auctions",
    description: "What each past auction cleared at, and how much lending it matched.",
  },
  {
    target: "connect",
    title: "Connect a wallet",
    description: "You need a Stellar wallet to lend or borrow. Usance never holds your keys.",
  },
  {
    target: "positions",
    title: "Start with test funds",
    description:
      "Your loans and deposits will appear here. To try Usance, first get free test funds from the Testnet guide.",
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

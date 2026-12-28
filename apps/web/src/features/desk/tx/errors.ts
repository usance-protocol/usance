export type ErrorTable = Readonly<Record<number, { message: string }>>;

const CONTRACT_ERROR = /Error\(Contract, #(\d+)\)/;

const PLAIN: Record<string, string> = {
  InsufficientCollateral:
    "The collateral is worth less than this needs at today's price. Add collateral or use a smaller amount.",
  WrongPhase:
    "The auction is not in the right phase for this step any more. Refresh to see where it is.",
  AuctionNotFound: "This auction does not exist on the contract.",
  AmountTooSmall: "The amount is below the smallest order this market takes.",
  RateAboveCap: "The rate is above the highest rate this market allows.",
  CommitmentMismatch:
    "The rate and secret do not match the sealed order. Check the order's secret file.",
  OracleFailed:
    "The price oracle has no fresh price right now, so collateral cannot be valued. Try again shortly.",
  MarketPaused:
    "This market is paused by the guardian. Repaying, adding collateral and redeeming still work.",
  WrongOrderStatus:
    "This order has already moved on, so this step no longer applies. Refresh to see it.",
  DuplicateOrder: "An order with this secret already exists. Start a new order.",
  SealedTooLong: "The sealed rate is too long for the contract. Start the order again.",
  NotRefundable: "This order cannot be refunded yet.",
  RepayAboveDebt: "That is more than the loan owes. Repay at most the amount owed.",
  WindowClosed: "The repayment window for this loan has closed.",
  Healthy: "This loan has enough collateral, so no sale can start.",
  SaleNotFound: "This sale has ended or does not exist.",
  SalesStopped: "Collateral sales are stopped by the guardian right now.",
  RestartNeeded: "This sale has run its course and must be restarted before anyone can buy.",
  PriceTooHigh:
    "The price moved above your limit before the purchase landed. Try again at the new price.",
  LeavesDust: "That purchase would leave a sliver too small to sell. Buy all of it or leave more.",
  SeriesNotResolved: "This loan is not settled yet, so claims cannot be redeemed.",
  InsufficientBalance: "The vault does not hold enough of yours for this.",
  CapReached: "The vault has reached its deposit cap.",
  AlreadyQueued: "You already have an offer queued for this auction.",
  NotQueued: "There is no queued offer for this auction.",
  TooManyQueued: "You have queued as many offers as the vault allows.",
  SlotNotOpen: "That auction is not open for offers yet.",
  NoClaims: "There are no claims to take.",
  NotFinal: "This auction is not final yet.",
  NothingOwed: "Nothing is owed here.",
};

function humanize(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
}

function contractName(text: string, table: ErrorTable | null): string | null {
  const code = CONTRACT_ERROR.exec(text)?.[1];
  if (code === undefined) return null;
  return table?.[Number(code)]?.message ?? `#${code}`;
}

function textOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null) {
    const message = Reflect.get(error, "message");
    if (typeof message === "string") return message;
  }
  return String(error);
}

export function plain(name: string): string {
  return PLAIN[name] ?? humanize(name);
}

export function explain(error: unknown, table: ErrorTable | null): string {
  const text = textOf(error);
  if (/trustline entry is missing/i.test(text)) {
    return "Your wallet has not added this asset yet. Add it by its code and issuer (see the Testnet guide), then try again.";
  }
  const name = contractName(text, table);
  if (name !== null && name.startsWith("#"))
    return `The contract refused this transaction (error ${name}).`;
  if (name !== null) return PLAIN[name] ?? humanize(name);
  if (/declin|reject|denied|cancel|closed the modal|user refused/i.test(text)) {
    return "You declined in your wallet. Nothing was sent.";
  }
  if (/network|passphrase/i.test(text) && /mismatch|wrong|different/i.test(text)) {
    return "Your wallet is on another network. Switch it to Stellar Testnet and try again.";
  }
  if (/scecInvalidAction|Error\(Auth, InvalidAction\)/.test(text)) {
    return "The figures changed after you reviewed them, so the network refused the transaction and nothing moved. On a collateral sale this happens when the price steps down. Start again to review the current figures.";
  }
  if (/txBadSeq|bad_seq/i.test(text)) {
    return "Another transaction from this account went first. Try again.";
  }
  if (
    /txInsufficientBalance|insufficient.?balance|insufficient_balance|resulting balance is not within the allowed range/i.test(
      text
    )
  ) {
    return "This account does not hold enough for this transaction and its fee.";
  }
  if (/timeout|timed out|expired|txTooLate|too_late/i.test(text)) {
    return "The transaction took too long and expired. Nothing was charged; try again.";
  }
  return `Something went wrong: ${text}`;
}

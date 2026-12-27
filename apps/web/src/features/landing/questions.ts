export type Topic = "Borrowing" | "Lending" | "Auctions" | "Security" | "Institutions" | "Testnet";

export const FAQ: { q: string; a: string; topic: Topic }[] = [
  {
    topic: "Borrowing",
    q: "How does borrowing work?",
    a: "You hand over tokenized government bonds or funds as security and receive USDC. By the last day you pay back the USDC plus the agreed interest and get your collateral back. Banks call this a repo.",
  },
  {
    topic: "Borrowing",
    q: "What does a loan cost?",
    a: "The rate set by the auction, fixed for the whole term, plus a fee of 0.30 % a year taken from what you receive when the loan starts. Interest is simple, counted on the days borrowed.",
  },
  {
    topic: "Borrowing",
    q: "Can my rate change during the loan?",
    a: "No. The rate is fixed when the auction ends and stays the same until the last day. Nobody can raise it or call the loan early while your security covers it.",
  },
  {
    topic: "Borrowing",
    q: "What can I borrow against?",
    a: "On Testnet: Etherfuse's CETES, priced by a Reflector feed, and Testnet stand-ins for Ondo's USDY, Franklin Templeton's BENJI and the Marshall Islands' USDM1, priced by a labelled test feed. Each market sets how much you can borrow against it.",
  },
  {
    topic: "Borrowing",
    q: "Can I repay early?",
    a: "Yes, in part or in full at any time until 24 hours after the loan's maturity date. The full amount agreed at the auction is still due, so repaying early does not lower the interest.",
  },
  {
    topic: "Borrowing",
    q: "What if my collateral loses value?",
    a: "You can add collateral at any time, and that can never be paused. If the value falls below the market's minimum, the position is sold in falling-price steps and lenders are paid first.",
  },
  {
    topic: "Lending",
    q: "What do lenders get?",
    a: "If your offer is matched you receive a receipt token. Once the 24-hour repayment window after maturity closes, it pays back what you lent plus interest at the auction rate.",
  },
  {
    topic: "Lending",
    q: "What happens to my USDC while I wait for an auction?",
    a: "If you lend through the vault, your USDC earns Blend's variable rate until it is committed to an auction at your minimum rate, and it goes back to earning when a loan is repaid. Blend's risks apply while it is there.",
  },
  {
    topic: "Lending",
    q: "Can I get out before the loan ends?",
    a: "Your receipt is a standard Stellar token, so you can transfer it to someone else. Otherwise it is paid out once the 24-hour repayment window after maturity closes.",
  },
  {
    topic: "Lending",
    q: "What happens if a borrower does not repay?",
    a: "After a short grace period their collateral is sold and lenders are paid from the sale. If the sale falls short, every lender is paid the same share of what they are owed.",
  },
  {
    topic: "Auctions",
    q: "Why does everyone get the same rate?",
    a: "It is fairer and harder to game. All bids are opened at once, the contract finds the rate that matches the most money, and everyone matched gets it. The US Treasury sells its bonds the same way.",
  },
  {
    topic: "Auctions",
    q: "How often are there auctions?",
    a: "The 7-day loan is auctioned every day, the 28 and 91-day loans every week. Bidding stays open for 20 hours, then bids are opened over the next 4.",
  },
  {
    topic: "Auctions",
    q: "What if my bid is not matched?",
    a: "Everything you put in comes back, collateral or USDC and your deposit. If an auction does not reach its minimum size, it fails and everyone is refunded in full.",
  },
  {
    topic: "Auctions",
    q: "Do I have to come back to open my bid?",
    a: "No, if you choose automatic reveal: your rate is locked with a time lock that anyone can open only when bidding closes, and the keeper opens it for you. You can always open it yourself instead. A bid nobody opens is left out and refunded minus its deposit.",
  },
  {
    topic: "Security",
    q: "Can anyone see my rate before the auction clears?",
    a: "No. While bidding is open only a sealed fingerprint of your rate is public. Your amount is visible, your rate is not, until bidding closes.",
  },
  {
    topic: "Security",
    q: "Does Usance hold my funds?",
    a: "No. Your wallet signs every action and Usance never holds your keys. Funds sit in the contracts on Stellar for the length of the loan, the admin cannot move them, and anyone can check the balances on chain.",
  },
  {
    topic: "Security",
    q: "Who can change Usance?",
    a: "Any change waits in public for a set delay before it takes effect, so everyone can see it coming. A separate guardian key can stop a change or pause new auctions, but cannot touch your funds. There is no token voting.",
  },
  {
    topic: "Institutions",
    q: "What happens if an issuer freezes or claws back a token?",
    a: "A clawback is detected: new bids and withdrawals in that token stop, and the loss is shared equally by every borrower in it, so no one can leave first and pass it on. Freezes are tested at every step of a loan.",
  },
  {
    topic: "Institutions",
    q: "How is a tokenized fund priced?",
    a: "By its issuer's published value, inside a band: it may rise only at a set yearly rate and fall only by a set discount before pricing stops until the value is confirmed. Never by a thin exchange price.",
  },
  {
    topic: "Institutions",
    q: "What must happen before a real token is listed?",
    a: "The issuer's terms must allow a lending contract to hold it and a real value feed must exist. For a token that needs approval, the issuer approves the locker and at least one buyer. The listing then waits in the public delay.",
  },
  {
    topic: "Institutions",
    q: "What does Usance earn?",
    a: "A servicing fee of 0.30 % a year on each loan, part of each liquidation penalty and forfeited reveal deposits. All of it goes to a reserve held by the contracts, which only the admin can withdraw, through the public delay.",
  },
  {
    topic: "Testnet",
    q: "Is it live?",
    a: "Usance runs on Stellar Testnet, a practice network with no real money. It has not been audited yet. The live network follows a legal assessment, an external audit, and issuer terms and value feeds for each token.",
  },
  {
    topic: "Testnet",
    q: "How do I try it?",
    a: "Install a Stellar wallet, switch it to Testnet and follow the Testnet guide on the Desk. It gives you free test funds in a few minutes.",
  },
];

export const HOME_QUESTIONS = [
  "How does borrowing work?",
  "What does a loan cost?",
  "Can my rate change during the loan?",
  "What do lenders get?",
  "What happens to my USDC while I wait for an auction?",
  "What happens if a borrower does not repay?",
  "Does Usance hold my funds?",
  "Is it live?",
];

export const INSTITUTION_QUESTIONS = [
  "What happens if an issuer freezes or claws back a token?",
  "How is a tokenized fund priced?",
  "What must happen before a real token is listed?",
  "Does Usance hold my funds?",
  "Who can change Usance?",
  "What does Usance earn?",
  "Is it live?",
];

export const HOW_QUESTIONS = [
  "Why does everyone get the same rate?",
  "Can anyone see my rate before the auction clears?",
  "Do I have to come back to open my bid?",
  "What if my bid is not matched?",
  "How often are there auctions?",
  "Can I repay early?",
  "What if my collateral loses value?",
  "Can I get out before the loan ends?",
];

export const SECURITY_QUESTIONS = [
  "Does Usance hold my funds?",
  "Who can change Usance?",
  "What happens if an issuer freezes or claws back a token?",
  "What happens if a borrower does not repay?",
  "Is it live?",
];

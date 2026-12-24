export type Topic = "Borrowing" | "Lending" | "Security" | "Testnet";

export const FAQ: { q: string; a: string; topic: Topic }[] = [
  {
    topic: "Borrowing",
    q: "How does borrowing work?",
    a: "You hand over government bonds as security and receive USDC. On the last day you pay back the USDC plus the agreed interest and get your bonds back. Banks call this a repo.",
  },
  {
    topic: "Borrowing",
    q: "What does a loan cost?",
    a: "The rate set by the auction, fixed for the whole term, plus a fee of 0.30 % a year taken when the loan starts. Interest is simple, counted on the days borrowed.",
  },
  {
    topic: "Borrowing",
    q: "Can my rate change during the loan?",
    a: "No. The rate is fixed when the auction ends and stays the same until the last day. Nobody can raise it or call the loan early while your security covers it.",
  },
  {
    topic: "Borrowing",
    q: "What can I borrow against?",
    a: "Government bonds held as tokens, priced by independent sources. Each market lists what it accepts and how much you can borrow against it.",
  },
  {
    topic: "Lending",
    q: "What do lenders get?",
    a: "If your offer is matched you receive a receipt token. On the last day it pays back what you lent plus interest at the auction rate.",
  },
  {
    topic: "Lending",
    q: "Why does everyone get the same rate?",
    a: "It is fairer and harder to game. All bids are opened at once, the contract finds the rate that matches the most money, and everyone matched gets it. The US Treasury sells its bonds the same way.",
  },
  {
    topic: "Lending",
    q: "What happens if a borrower does not repay?",
    a: "After a short grace period their bonds are sold and lenders are paid from the sale. If the sale falls short, the loss is shared equally among lenders.",
  },
  {
    topic: "Security",
    q: "Can anyone see my rate before the auction clears?",
    a: "No. While bidding is open only a sealed fingerprint of your rate is public. Your amount is visible, your rate is not, until bidding closes.",
  },
  {
    topic: "Security",
    q: "Who can change Usance?",
    a: "Any change waits in public for a set delay before it takes effect, so everyone can see it coming. A separate guardian key can stop a change or pause new auctions, but cannot touch your funds.",
  },
  {
    topic: "Security",
    q: "Does Usance hold my funds?",
    a: "Your wallet signs every action and Usance never holds your keys. Funds sit in the open-source contracts for the length of the loan, and anyone can check them.",
  },
  {
    topic: "Testnet",
    q: "Is it live?",
    a: "Usance runs on Stellar Testnet, a practice network with no real money. It has not been audited yet.",
  },
  {
    topic: "Testnet",
    q: "How do I try it?",
    a: "Install a Stellar wallet, switch it to Testnet and follow the Testnet guide on the Desk. It gives you free test funds in a few minutes.",
  },
];

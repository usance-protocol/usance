export const STEPS = [
  {
    n: "01",
    title: "Commit",
    body: "Borrowers and lenders send an amount and a sealed copy of their rate, a fingerprint nobody can read. No one can see your rate or bid around it.",
  },
  {
    n: "02",
    title: "Reveal",
    body: "When bidding closes, everyone opens their bid. The contract checks that each one matches its fingerprint. A bid that is never opened loses its deposit.",
  },
  {
    n: "03",
    title: "Clear",
    body: "Borrowers are lined up from the highest rate down, lenders from the lowest up. The contract finds the one rate where the most money matches. Everyone matched gets that rate.",
  },
  {
    n: "04",
    title: "Settle",
    body: "Borrowers receive USDC and their bonds are held as security. Lenders receive a receipt that pays back the loan plus interest at the end. Anyone can run this step, and the result is always the same.",
  },
];

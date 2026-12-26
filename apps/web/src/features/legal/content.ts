export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDocument {
  title: string;
  intro: string;
  sections: LegalSection[];
}

export const LEGAL_UPDATED = "25 December 2026";

export const TERMS: LegalDocument = {
  title: "Terms of Use",
  intro:
    "These terms cover this website and the app at /desk. They are a draft that counsel has not yet reviewed, and they will change before Usance handles real funds.",
  sections: [
    {
      heading: "What this site is",
      paragraphs: [
        "This website explains Usance and offers one way to send transactions to the Usance contracts on Stellar. The contracts are public code on the Stellar network. Anyone can call them directly or through other software; this site is not the only way in.",
        "Usance runs on Stellar Testnet. Testnet tokens, including the USDC and the tokenized treasury stand-ins shown here, have no value and cannot be exchanged for money.",
      ],
    },
    {
      heading: "Your keys, your funds",
      paragraphs: [
        "The site never holds your keys or your funds. Every transaction is built in your browser, shown to you before you sign, and signed in your own wallet.",
        "The people who run this site cannot move your funds. Changes to the contracts' settings must wait in a public timelock before they take effect. A guardian key can pause new auctions and cancel a queued change at once, but it cannot take funds, and withdrawing, settling, collecting and redeeming are never paused.",
      ],
    },
    {
      heading: "Who may use the app",
      paragraphs: [
        "You may not use the app if you are located in, or are a resident or citizen of, a country or region under comprehensive sanctions by the United States (OFAC), the United Nations Security Council, the European Union or the United Kingdom. Today that covers Belarus, Cuba, Iran, North Korea, Russia, Syria, and the Crimea, Sevastopol, Donetsk, Luhansk, Kherson and Zaporizhzhia regions of Ukraine.",
        "You may not use the app if you, or anyone you act for, appear on a sanctions list kept by those authorities. You may not use a VPN or any other means to hide where you are.",
        "The app refuses visitors whose connection places them in those regions. That check uses the location of your internet address, which can be wrong; it does not replace your own duty to follow these terms.",
      ],
    },
    {
      heading: "Risks you accept",
      paragraphs: [
        "Smart contracts can contain bugs. Usance's contracts have been reviewed internally but have not yet had an independent audit.",
        "Lending through the lend vault places your USDC in a Blend lending pool between auctions. A loss in that pool reduces what you hold, and when the pool is fully borrowed, withdrawals wait until its borrowers repay.",
        "Collateral prices come from oracles. A wrong or missing price can stop auctions or start a liquidation.",
        "A loan can end in liquidation. If a sale does not cover the debt, lenders share the shortfall in proportion to their claims.",
        "Blockchain transactions cannot be reversed. Check every address and amount before you sign.",
      ],
    },
    {
      heading: "No advice, no warranty",
      paragraphs: [
        "Nothing on this site is financial, legal or tax advice. The site and the contracts are provided as they are, without any promise that they will work as you expect or be available when you want them.",
        "To the extent the law allows, the people who run this site are not liable for losses from using it or the contracts. The exact limits will be set with counsel before this draft is final.",
      ],
    },
    {
      heading: "Changes",
      paragraphs: [
        "These terms will change, and the date at the top of the page will change with them. Using the app after a change means you accept the new terms.",
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: "Privacy Notice",
  intro:
    "What this website collects and why. This is a draft that counsel has not yet reviewed. It describes what the site does today, and it will change in the same release as anything it describes.",
  sections: [
    {
      heading: "What the site does not collect",
      paragraphs: [
        "The site sets no cookies and runs no analytics or advertising trackers. It asks for no name, email address or account.",
      ],
    },
    {
      heading: "What stays in your browser",
      paragraphs: [
        "Your choice of light or dark theme is saved in your browser's local storage so the site remembers it. Once you have seen or skipped the Desk tour, a note that you did is saved the same way, so the tour does not open again. Neither ever leaves your device.",
      ],
    },
    {
      heading: "What the host sees",
      paragraphs: [
        "The site is hosted on Vercel, which records standard request logs such as your internet address, the page asked for and your browser type, and uses your internet address to tell the site which country you appear to be in. The site uses that country only to apply the region rules in the Terms of Use and does not store it.",
      ],
    },
    {
      heading: "Videos",
      paragraphs: [
        "Videos play from YouTube's privacy-enhanced domain, youtube-nocookie.com, and only after you choose to play one. YouTube's own privacy policy applies to that player.",
      ],
    },
    {
      heading: "The blockchain is public",
      paragraphs: [
        "When you use the app, your wallet address and every transaction you sign are recorded on Stellar, where anyone can read them for good. Usance's indexer and public API copy that public record; they hold nothing else about you.",
      ],
    },
    {
      heading: "Questions",
      paragraphs: [
        "Questions about this notice can be raised on the project's GitHub repository until a contact address is published with the final version.",
      ],
    },
  ],
};

export const RISKS: LegalDocument = {
  title: "Risk Statement",
  intro:
    "What can go wrong when you borrow or lend through Usance, in plain words. Usance runs on Stellar Testnet, where tokens have no value. This is a draft that counsel has not yet reviewed, and it will be completed before Usance handles real funds.",
  sections: [
    {
      heading: "Testnet only",
      paragraphs: [
        "Every token on Testnet, including its USDC, CETES and the stand-ins for USDY, BENJI and USDM1, has no value and cannot be exchanged for money. Stellar resets Testnet from time to time, and everything on it, including your balances, can be erased.",
      ],
    },
    {
      heading: "Smart contracts",
      paragraphs: [
        "Usance is run by smart contracts. They have unit, property and security tests and internal reviews, but they have not had an independent audit. A bug could lock or lose funds.",
        "The contracts cannot be upgraded. A fix means new contracts, and moving to them is your choice.",
      ],
    },
    {
      heading: "Fixed rate, fixed term",
      paragraphs: [
        "The rate an auction sets holds for the whole term, whatever other rates do. A borrower can repay early but pays the full amount owed: there is no discount for repaying early.",
        "A lender cannot end a loan early. The only way out before maturity is to send or sell the claim tokens, and there may be no buyer.",
        "An order may not be matched. Unmatched orders, and every order in an auction that fails, are refunded.",
      ],
    },
    {
      heading: "Sealed bids",
      paragraphs: [
        "Each order locks a deposit of 0.5% of its amount on Testnet. If a bid is never opened in the reveal window, it is left out and refunded after the auction, less that deposit.",
        "A bid locked to the drand timer is opened automatically only while drand runs. If drand stopped, you would need to open it yourself in time.",
      ],
    },
    {
      heading: "Collateral and liquidation",
      paragraphs: [
        "If your collateral falls below its maintenance margin, or your loan is unpaid after the repayment window, anyone can start a sale of it at a falling price. A penalty of 5% of the debt is added, and you may receive less for your collateral than you think it is worth.",
        "If a sale does not cover the debt, the lenders in that auction share the shortfall in proportion to their claims.",
      ],
    },
    {
      heading: "Prices",
      paragraphs: [
        "Collateral is valued from price feeds through the oracle guard. A wrong, late or missing price can stop new bids, void a bid at the reveal, or start a liquidation. On Testnet the stand-ins are priced by a test feed, not by their issuers.",
      ],
    },
    {
      heading: "Issuers' controls",
      paragraphs: [
        "Token issuers keep their controls. An issuer can freeze a balance, including the contracts' balance of its token; until it is unfrozen, that token cannot be sent or refunded. An issuer with clawback can take tokens back from the contracts; Usance detects this and shares the loss among the affected holders pro rata.",
      ],
    },
    {
      heading: "The lend vault and Blend",
      paragraphs: [
        "Cash in the lend vault is lent in a Blend pool between auctions. A loss in that pool reduces what you hold, and while the pool is fully borrowed, withdrawals wait until its borrowers repay.",
      ],
    },
    {
      heading: "Who can change what",
      paragraphs: [
        "Changes to settings, such as markets, margins and price sources, wait in a public timelock before they take effect: about ten minutes on Testnet and two days on the live network. A change can make future loans worse for you.",
        "A guardian can act at once to cancel a waiting change, pause new orders, auctions and sales, suspend pricing for a token, or cancel an auction before it clears, which refunds every order in it. It cannot move funds, and repaying, adding collateral, redeeming, refunding and withdrawing are never paused.",
      ],
    },
    {
      heading: "Your keys and the network",
      paragraphs: [
        "You hold your own keys. If you lose them, no one can recover your funds. Transactions on Stellar cannot be reversed; check every address and amount before you sign.",
        "This site, the keeper or a Stellar RPC service can be slow or unavailable. The contracts can still be called directly by any account.",
      ],
    },
    {
      heading: "Law and tax",
      paragraphs: [
        "Laws on digital assets differ by country and change. You may not use the app from a sanctioned country or region, as the Terms of Use set out. You are responsible for any tax on what you do.",
      ],
    },
  ],
};

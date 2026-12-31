export type NavIcon =
  | "steps"
  | "markets"
  | "rate"
  | "shield"
  | "github"
  | "play"
  | "faucet"
  | "questions"
  | "paper"
  | "docs"
  | "institutions"
  | "live"
  | "brand"
  | "auctions"
  | "liquidations";

export interface NavLink {
  href: string;
  label: string;
  note: string;
  icon: NavIcon;
  external?: boolean;
}

export interface NavFeature {
  href: string;
  kicker: string;
  title: string;
  art: "term" | "code" | "video" | "auctions";
}

export interface NavFooter {
  text: string;
  label: string;
  href: string;
  external?: boolean;
}

export interface NavGroup {
  label: string;
  links: NavLink[];
  feature: NavFeature;
  footer: NavFooter;
}

export const INSTITUTIONS: NavLink = {
  href: "/institutions",
  label: "Institutions",
  note: "Repo for issuers, funds and treasuries",
  icon: "institutions",
};

export const NAV: NavGroup[] = [
  {
    label: "Protocol",
    links: [
      {
        href: "/how-it-works",
        label: "How it works",
        note: "From your bid to the day the loan ends",
        icon: "steps",
      },
      {
        href: "/security",
        label: "Security",
        note: "How lenders are protected",
        icon: "shield",
      },
      {
        href: "/whitepaper",
        label: "Whitepaper",
        note: "The protocol specification, section by section",
        icon: "paper",
      },
    ],
    feature: {
      href: "/how-it-works",
      kicker: "Start here",
      title: "One auction, one rate, fixed to the end.",
      art: "term",
    },
    footer: { text: "Auctions run on Stellar Testnet", label: "Launch app", href: "/desk" },
  },
  {
    label: "Markets",
    links: [
      {
        href: "/auctions",
        label: "Auctions",
        note: "Open now and every past result, live from Testnet",
        icon: "auctions",
      },
      {
        href: "/rates",
        label: "Rates",
        note: "Fixed rates by loan length, and the term rate",
        icon: "rate",
      },
      {
        href: "/liquidations",
        label: "Liquidations",
        note: "Collateral sales and their falling prices",
        icon: "liquidations",
      },
      {
        href: "/#markets",
        label: "Loan terms",
        note: "Loan lengths, collateral and margins",
        icon: "markets",
      },
    ],
    feature: {
      href: "/rates",
      kicker: "Live from Testnet",
      title: "One fixed rate per auction, public for anyone to read.",
      art: "auctions",
    },
    footer: {
      text: "Read straight from the contracts",
      label: "See open auctions",
      href: "/auctions",
    },
  },
  {
    label: "Developers",
    links: [
      {
        href: "/docs",
        label: "Documentation",
        note: "How Usance works and how it is secured",
        icon: "docs",
      },
      {
        href: "/live",
        label: "What is live",
        note: "Contracts, prices and pauses, read live from Testnet",
        icon: "live",
      },
      {
        href: "https://github.com/usance-protocol/usance",
        label: "GitHub",
        note: "Contracts, services and this site",
        icon: "github",
        external: true,
      },
    ],
    feature: {
      href: "/docs/concepts/term-rate",
      kicker: "For builders",
      title: "Read each term's fixed rate from any app or contract.",
      art: "code",
    },
    footer: { text: "Deployed on Stellar Testnet", label: "See every address", href: "/live" },
  },
  {
    label: "Resources",
    links: [
      {
        href: "/desk/testnet",
        label: "Testnet guide",
        note: "Get test funds and try a full loan",
        icon: "faucet",
      },
      {
        href: "/how-it-works#videos",
        label: "Video guides",
        note: "A 3-minute explainer and a technical walkthrough",
        icon: "play",
      },
      {
        href: "/#faq",
        label: "Questions",
        note: "Plain answers to what people ask first",
        icon: "questions",
      },
      {
        href: "/brand",
        label: "Brand kit",
        note: "Logos, colours and type, ready to download",
        icon: "brand",
      },
    ],
    feature: {
      href: "/how-it-works#videos",
      kicker: "Watch · 3:35",
      title: "How Usance works, in three and a half minutes.",
      art: "video",
    },
    footer: {
      text: "New to fixed-rate lending?",
      label: "Read How it works",
      href: "/how-it-works",
    },
  },
];

export const NAV_WITH_INSTITUTIONS: NavGroup[] = NAV.map((group) =>
  group.label === "Protocol" ? { ...group, links: [INSTITUTIONS, ...group.links] } : group
);

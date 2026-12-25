export type NavIcon =
  | "steps"
  | "markets"
  | "rate"
  | "shield"
  | "status"
  | "github"
  | "play"
  | "faucet"
  | "questions"
  | "paper";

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
  art: "term" | "code" | "video";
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
        href: "/#markets",
        label: "Markets",
        note: "Loan lengths, rates and collateral",
        icon: "markets",
      },
      {
        href: "/#term-rate",
        label: "Term rate",
        note: "A public benchmark any app can read",
        icon: "rate",
      },
      {
        href: "/#safeguards",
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
    label: "Developers",
    links: [
      {
        href: "/status",
        label: "Contracts and status",
        note: "Every contract address on Testnet",
        icon: "status",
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
      href: "/#term-rate",
      kicker: "For builders",
      title: "Read the 90-day rate from any app or contract.",
      art: "code",
    },
    footer: { text: "Deployed on Stellar Testnet", label: "See every address", href: "/status" },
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
    ],
    feature: {
      href: "/how-it-works#videos",
      kicker: "Watch · 2:41",
      title: "How Usance works, in under three minutes.",
      art: "video",
    },
    footer: {
      text: "New to fixed-rate lending?",
      label: "Read How it works",
      href: "/how-it-works",
    },
  },
];

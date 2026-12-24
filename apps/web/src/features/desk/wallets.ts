export interface WalletOption {
  id: string;
  name: string;
  kind: string;
  icon: string;
  url: string;
}

export const WALLETS: WalletOption[] = [
  {
    id: "freighter",
    name: "Freighter",
    kind: "Browser extension",
    icon: "/wallets/freighter.svg",
    url: "https://www.freighter.app",
  },
  {
    id: "lobstr",
    name: "LOBSTR",
    kind: "Extension and mobile",
    icon: "/wallets/lobstr.svg",
    url: "https://lobstr.co",
  },
  {
    id: "albedo",
    name: "Albedo",
    kind: "Web, no install",
    icon: "/wallets/albedo.png",
    url: "https://albedo.link",
  },
];

import type { StellarWalletsKit as Kit } from "@creit.tech/stellar-wallets-kit/sdk";
import type { SwkAppTheme } from "@creit.tech/stellar-wallets-kit/types";

export type WalletKit = typeof Kit;

const THEME: SwkAppTheme = {
  background: "var(--color-raised)",
  "background-secondary": "var(--color-sunken)",
  "foreground-strong": "var(--color-ink)",
  foreground: "var(--color-ink)",
  "foreground-secondary": "var(--color-ink-2)",
  primary: "var(--color-accent)",
  "primary-foreground": "var(--color-on-accent)",
  transparent: "transparent",
  lighter: "var(--color-sunken)",
  light: "var(--color-sunken)",
  "light-gray": "var(--color-rule)",
  gray: "var(--color-ink-2)",
  danger: "var(--color-loss)",
  border: "var(--color-rule-strong)",
  shadow: "0 24px 48px -24px rgb(0 0 0 / 0.35)",
  "border-radius": "0px",
  "font-family": "var(--font-sans)",
};

let loading: Promise<WalletKit> | null = null;

async function load(): Promise<WalletKit> {
  const [
    { StellarWalletsKit },
    { Networks },
    { xBullModule },
    { LobstrModule },
    { AlbedoModule },
    { HanaModule },
    { VarialModule },
    { LedgerModule },
    { MetaMaskModule },
  ] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/sdk"),
    import("@creit.tech/stellar-wallets-kit/types"),
    import("@creit.tech/stellar-wallets-kit/modules/xbull"),
    import("@creit.tech/stellar-wallets-kit/modules/lobstr"),
    import("@creit.tech/stellar-wallets-kit/modules/albedo"),
    import("@creit.tech/stellar-wallets-kit/modules/hana"),
    import("@creit.tech/stellar-wallets-kit/modules/varial"),
    import("@creit.tech/stellar-wallets-kit/modules/ledger"),
    import("@creit.tech/stellar-wallets-kit/modules/metamask"),
  ]);
  StellarWalletsKit.init({
    network: Networks.TESTNET,
    theme: THEME,
    authModal: { showInstallLabel: true, hideUnsupportedWallets: false },
    modules: [
      new xBullModule(),
      new LobstrModule(),
      new AlbedoModule(),
      new HanaModule(),
      new VarialModule(),
      new LedgerModule(),
      new MetaMaskModule(),
    ],
  });
  return StellarWalletsKit;
}

export function loadKit(): Promise<WalletKit> {
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

export type AssetStatus = "testnet" | "candidate" | "review" | "approval";

export interface ListedAsset {
  code: string;
  name: string;
  issuer: string;
  kind: string;
  plain: string;
  status: AssetStatus;
  logo?: string;
  round?: boolean;
  homeDomain?: string;
  issuerAccount?: string;
  controls: string;
  standIn?: string;
}

export const STATUS_LABEL: Record<AssetStatus, string> = {
  testnet: "Live on Testnet",
  candidate: "Next to list",
  review: "Under review",
  approval: "Needs issuer approval",
};

export const LOAN_ASSETS: ListedAsset[] = [
  {
    code: "USDC",
    issuerAccount: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
    name: "USD Coin",
    issuer: "Circle",
    kind: "Stablecoin",
    plain:
      "The dollar stablecoin issued by Circle. Every loan is lent and repaid in USDC; on Testnet, in Blend's test USDC.",
    status: "testnet",
    logo: "/tokens/usdc.png",
    round: true,
    homeDomain: "circle.com",
    controls: "Issuer can freeze",
  },
];

export const COLLATERAL: ListedAsset[] = [
  {
    code: "CETES",
    issuerAccount: "GCRYUGD5NVARGXT56XEZI5CIFCQETYHAPQQTHO2O3IQZTHDH4LATMYWC",
    name: "Etherfuse CETES",
    issuer: "Etherfuse",
    kind: "Mexican treasury bills",
    plain: "Mexico's oldest short-term government debt, issued by the Ministry of Finance.",
    status: "testnet",
    logo: "/tokens/cetes.webp",
    homeDomain: "etherfuse.com",
    controls: "Issuer can freeze and claw back",
  },
  {
    code: "USTRY",
    issuerAccount: "GCRYUGD5NVARGXT56XEZI5CIFCQETYHAPQQTHO2O3IQZTHDH4LATMYWC",
    name: "Etherfuse USTRY",
    issuer: "Etherfuse",
    kind: "US Treasury notes",
    plain: "US Treasury notes, backed by the full faith and credit of the United States.",
    status: "candidate",
    logo: "/tokens/ustry.webp",
    homeDomain: "etherfuse.com",
    controls: "Issuer can freeze and claw back",
  },
  {
    code: "deJTRSY",
    name: "Janus Henderson Anemoy Treasury Fund",
    issuer: "Centrifuge",
    kind: "Treasury fund",
    plain: "A fund of short-term US Treasury bills, managed with Janus Henderson.",
    status: "candidate",
    controls: "Block list and pause",
  },
  {
    code: "deJAAA",
    name: "Janus Henderson Anemoy AAA CLO Fund",
    issuer: "Centrifuge",
    kind: "AAA credit fund",
    plain: "A fund of AAA-rated collateralised loan obligations, managed with Janus Henderson.",
    status: "candidate",
    controls: "Block list and pause",
  },
  {
    code: "USDY",
    issuerAccount: "GAJMPX5NBOG6TQFPQGRABJEEB2YE7RFRLUKJDZAZGAD5GFX4J7TADAZ6",
    name: "Ondo US Dollar Yield",
    issuer: "Ondo Finance",
    kind: "Yield-bearing deposits",
    plain: "Tokenized US bank deposits that earn yield; its price rises as interest accrues.",
    status: "review",
    logo: "/tokens/usdy.png",
    round: true,
    homeDomain: "ondo.finance",
    controls: "Issuer can freeze and claw back",
    standIn: "tUSDY",
  },
  {
    code: "USDM1",
    issuerAccount: "GDM5QWWXCMDTQMZAKMYTCI52LA7FWBHAZMU5NJLMIFHDJISJRP2ZWPKC",
    name: "USDM1",
    issuer: "Republic of the Marshall Islands",
    kind: "Sovereign bond",
    plain:
      "A US dollar sovereign bond issued on chain, backed one to one by short-dated US Treasuries.",
    status: "review",
    logo: "/tokens/usdm1.png",
    homeDomain: "usdm1.com",
    controls: "No freeze, clawback or approval set by the issuer",
    standIn: "tUSDM1",
  },
  {
    code: "EURC",
    issuerAccount: "GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2",
    name: "Euro Coin",
    issuer: "Circle",
    kind: "Stablecoin",
    plain: "Digital euros, redeemable one for one, for borrowers who hold euros.",
    status: "review",
    logo: "/tokens/eurc.png",
    round: true,
    homeDomain: "circle.com",
    controls: "Issuer can freeze",
  },
  {
    code: "TESOURO",
    issuerAccount: "GCRYUGD5NVARGXT56XEZI5CIFCQETYHAPQQTHO2O3IQZTHDH4LATMYWC",
    name: "Etherfuse TESOURO",
    issuer: "Etherfuse",
    kind: "Brazilian government bonds",
    plain: "Bonds issued by the Brazilian government, Latin America's largest economy.",
    status: "review",
    logo: "/tokens/tesouro.webp",
    homeDomain: "etherfuse.com",
    controls: "Issuer can freeze and claw back",
  },
  {
    code: "GILTS",
    issuerAccount: "GCRYUGD5NVARGXT56XEZI5CIFCQETYHAPQQTHO2O3IQZTHDH4LATMYWC",
    name: "Etherfuse GILTS",
    issuer: "Etherfuse",
    kind: "UK government gilts",
    plain: "Short-term UK government debt, backed by the United Kingdom.",
    status: "review",
    logo: "/tokens/gilts.webp",
    homeDomain: "etherfuse.com",
    controls: "Issuer can freeze and claw back",
  },
  {
    code: "BENJI",
    issuerAccount: "GBHNGLLIE3KWGKCHIKMHJ5HVZHYIK7WTBE4QF5PLAKL4CJGSEU7HZIW5",
    name: "Franklin OnChain US Government Money Fund",
    issuer: "Franklin Templeton",
    kind: "Money market fund",
    plain: "Shares of a US government money market fund, recorded on Stellar.",
    status: "approval",
    logo: "/tokens/benji-token.png",
    round: true,
    homeDomain: "franklintempleton.com",
    controls: "Approval needed; issuer can freeze and claw back",
    standIn: "tBENJI",
  },
];

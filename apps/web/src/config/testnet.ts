export interface Collateral {
  id: string;
  code: string;
  name: string;
  standIn: boolean;
  decimals: number;
}

export const TESTNET = {
  networkPassphrase: "Test SDF Network ; September 2015",
  explorer: "https://stellar.expert/explorer/testnet",
  terms: [7, 28, 91],
  contracts: {
    auction: "CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73",
    locker: "CAUI3AJHARAWWUUMQUNDRACNPJSQMIP3GDE7YI2SFMQV6KX2JE7GINIW",
    oracleGuard: "CD2JKSJNYIVGEIH7RXIXD5OD7U2HMVWD55ZB7UYJUGOWYN3EQUASYZL5",
    rateFeed: "CA7ENY2S5RJGZKUN65NDWD5SOMQSQZ6NTLODTAIUA35AEZS67SIR2GRP",
    timelock: "CBXFO2ZI77HNB6UILC6JQBCCJONRJUVV7TBUO2L6QZFMXSEBWD5XXPR7",
    lendVault: "CBGYIUF3TVPFI47POLFTDZ6TDBAWKL74GVE7BST6VBV5SZZXRNBHYFG7",
    testValueFeed: "CBX2ILIAOFLVKMMLJZD63CETOOZNTXKDG3D23WEAAZ6T7Z77JLLZHEQK",
  },
  usdc: "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU",
  usdcDecimals: 7,
  collaterals: [
    {
      id: "CC72F57YTPX76HAA64JQOEGHQAPSADQWSY5DWVBR66JINPFDLNCQYHIC",
      code: "CETES",
      name: "Mexican government bonds (Etherfuse)",
      standIn: false,
      decimals: 7,
    },
    {
      id: "CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN",
      code: "tUSDY",
      name: "Testnet stand-in for Ondo's USDY",
      standIn: true,
      decimals: 7,
    },
    {
      id: "CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A",
      code: "tBENJI",
      name: "Testnet stand-in for Franklin Templeton's BENJI",
      standIn: true,
      decimals: 7,
    },
    {
      id: "CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB",
      code: "tUSDM1",
      name: "Testnet stand-in for the Marshall Islands' USDM1",
      standIn: true,
      decimals: 7,
    },
  ] satisfies Collateral[],
} as const;

export function collateralCode(id: string): string {
  return (
    TESTNET.collaterals.find((item) => item.id === id)?.code ?? `${id.slice(0, 4)}…${id.slice(-4)}`
  );
}

export function isListed(collateral: string, termDays: number): boolean {
  return (
    TESTNET.collaterals.some((item) => item.id === collateral) &&
    (TESTNET.terms as readonly number[]).includes(termDays)
  );
}

export interface TokenRef {
  id: string;
  code: string;
  decimals: number | null;
}

export function tokenOf(id: string): TokenRef {
  if (id === TESTNET.usdc) return { id, code: "USDC", decimals: TESTNET.usdcDecimals };
  const known = TESTNET.collaterals.find((item) => item.id === id);
  return known
    ? { id, code: known.code, decimals: known.decimals }
    : { id, code: `${id.slice(0, 4)}…${id.slice(-4)}`, decimals: null };
}

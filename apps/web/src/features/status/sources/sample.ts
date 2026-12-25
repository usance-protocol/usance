import type { ProtocolStatus } from "../types";

export async function sampleStatus(): Promise<ProtocolStatus> {
  return {
    source: "sample",
    networkPassphrase: "Test SDF Network ; September 2015",
    contracts: [
      { role: "auction", id: "CCPAQ23BPHP5V4SQFOSEORRAUTQ4SBJ2V4TK3IU34GIIG3FEZK22GPOI" },
      { role: "locker", id: "CCIQWZVITWHURS5P5ZU52A3DM5ZMAEWAUGASDY32MAL6X3PHPN735OAK" },
      { role: "oracleGuard", id: "CBJEZ5WLXKGVCMNMKURUCXDGB6ENFJMHUXWQGHYLHJJQUCL2TZKEX7XL" },
      { role: "rateFeed", id: "CC4SBYFK5GTHV3VJEQ3TWIMTECVG3VVIZZDQAN46UF7SSEEYFRQGHWY7" },
      { role: "timelock", id: "CBVI7WXITAYFMXEHMLRHWDYXNLWLPUK47WXMFMMB2Q2C5PIAD3ZGQVJH" },
    ],
    latestLedger: 6391204,
    indexedThrough: 6391190,
    marketPaused: false,
  };
}

import type { ProtocolStatus } from "../types";

export async function sampleStatus(): Promise<ProtocolStatus> {
  return {
    source: "sample",
    networkPassphrase: "Test SDF Network ; September 2015",
    contracts: [
      { role: "auction", id: "CBSIH55C74QVX7PF2LFAVSXTEATHKDY2QN42E743NHCIZZ4AZGZHYQHH" },
      { role: "locker", id: "CBXEGVSEGTHUTPLHVRXHFLSQV5TXYC7H5QPAC6USFJUA6IC3NAQE42KU" },
      { role: "oracleGuard", id: "CDVTARPJ5SD7CKKUK5JHQD6FJVVMA6QOBEETHA3H5KFHTRLH3NLKEXCB" },
      { role: "rateFeed", id: "CBL5XL2SWHQUGL4UJGODYD5Q6EUEQJS6KDJRUW2BJAWCUAKVAD55TRZ7" },
      { role: "timelock", id: "CBCLWCWCT6MZCRY3VUQOFJNBKJY44VPIVQV5CZM6HYCRUCVY4X7JQPGM" },
    ],
    latestLedger: 6391204,
    indexedThrough: 6391190,
    marketPaused: false,
  };
}

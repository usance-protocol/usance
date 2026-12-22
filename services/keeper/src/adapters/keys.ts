import { Address, xdr } from "@stellar/stellar-sdk";

import type { Part, Record } from "../domain/rent.js";

export function scVal(part: Part): xdr.ScVal {
  if ("u32" in part) {
    return xdr.ScVal.scvU32(part.u32);
  }
  if ("address" in part) {
    return Address.fromString(part.address).toScVal();
  }
  if ("symbol" in part) {
    return xdr.ScVal.scvSymbol(part.symbol);
  }
  return xdr.ScVal.scvMap(
    part.map.map(
      ([key, value]) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val: scVal(value) })
    )
  );
}

export function recordKey(record: Record): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(record.owner).toScAddress(),
      key: xdr.ScVal.scvVec(record.parts.map(scVal)),
      durability: xdr.ContractDataDurability.persistent,
    })
  );
}

export function instanceKey(contract: string): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(contract).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
    })
  );
}

export function codeKey(hash: xdr.Hash | Uint8Array): xdr.LedgerKey {
  return xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash }));
}

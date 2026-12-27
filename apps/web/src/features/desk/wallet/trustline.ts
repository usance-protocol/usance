import {
  Asset,
  BASE_FEE,
  FeeBumpTransaction,
  Operation,
  rpc,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { BROWSER_RPC_URL } from "@/config/api";
import { TESTNET } from "@/config/testnet";
import { sendSigned, waitConfirmed } from "../tx/network";

const server = new rpc.Server(BROWSER_RPC_URL);

export async function addTrustlines(
  address: string,
  assets: readonly { code: string; issuer: string }[],
  sign: (xdr: string) => Promise<string>
) {
  const account = await server.getAccount(address);
  const built = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: TESTNET.networkPassphrase,
  }).setTimeout(180);
  for (const asset of assets) {
    built.addOperation(Operation.changeTrust({ asset: new Asset(asset.code, asset.issuer) }));
  }
  const tx = built.build();
  const signed = TransactionBuilder.fromXDR(await sign(tx.toXDR()), TESTNET.networkPassphrase);
  if (signed instanceof FeeBumpTransaction)
    throw new Error("the wallet returned a fee-bump transaction");
  const hash = await sendSigned(signed);
  return { hash, ledger: await waitConfirmed(hash) };
}

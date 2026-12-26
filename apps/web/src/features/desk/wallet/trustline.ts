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

export async function addTrustline(
  address: string,
  code: string,
  issuer: string,
  sign: (xdr: string) => Promise<string>
) {
  const account = await server.getAccount(address);
  const built = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: TESTNET.networkPassphrase,
  })
    .addOperation(Operation.changeTrust({ asset: new Asset(code, issuer) }))
    .setTimeout(180)
    .build();
  const signed = TransactionBuilder.fromXDR(await sign(built.toXDR()), TESTNET.networkPassphrase);
  if (signed instanceof FeeBumpTransaction)
    throw new Error("the wallet returned a fee-bump transaction");
  const hash = await sendSigned(signed);
  return { hash, ledger: await waitConfirmed(hash) };
}

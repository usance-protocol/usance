import { contract, nativeToScVal } from "@stellar/stellar-sdk";
import { BROWSER_RPC_URL } from "@/config/api";
import { TESTNET } from "@/config/testnet";
import { fromHex } from "../secrets";
import type { TxSpec } from "../tx/useTransaction";
import { walletSigner } from "../wallet/session";
import { CIRCLE } from "./config";

function bytes(hex: string) {
  return nativeToScVal(fromHex(hex.replace(/^0x/, "").toLowerCase()), { type: "bytes" });
}

export function mintSpec(
  message: string,
  attestation: string
): Pick<TxSpec<null>, "build" | "errors"> {
  return {
    errors: null,
    build: (address) =>
      contract.AssembledTransaction.build<null>({
        method: "mint_and_forward",
        args: [bytes(message), bytes(attestation)],
        parseResultXdr: () => null,
        contractId: CIRCLE.forwarder,
        rpcUrl: BROWSER_RPC_URL,
        networkPassphrase: TESTNET.networkPassphrase,
        publicKey: address,
        signTransaction: walletSigner(address),
      }),
  };
}

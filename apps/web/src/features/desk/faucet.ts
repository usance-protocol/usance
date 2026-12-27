import { faucetGrant, problem } from "@usance/api-schema";
import { API_URL } from "@/config/api";
import { TESTNET } from "@/config/testnet";
import { held, type Balances } from "./data";

export const STAND_INS = TESTNET.collaterals.filter((item) => item.standIn);

export function missingStandIns(balances: Balances) {
  return STAND_INS.filter((item) => balances.collateral[item.id] === "no-trustline");
}

export function holdsStandIns(balances: Balances): boolean {
  return STAND_INS.every((item) => held(balances.collateral[item.id]) > BigInt(0));
}

export async function requestStandIns(address: string) {
  const response = await fetch(`${API_URL}/v1/faucet`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ address }),
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const refused = problem.safeParse(body);
    throw new Error(
      refused.success
        ? refused.data.error.message
        : `the faucet answered ${response.status}; try again shortly`
    );
  }
  const grant = faucetGrant.safeParse(body);
  if (!grant.success) throw new Error("the faucet sent an answer that does not match its schema");
  return grant.data;
}

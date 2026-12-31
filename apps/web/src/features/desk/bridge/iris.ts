import { z } from "zod";
import { CIRCLE, STANDARD_FINALITY, STELLAR_DOMAIN } from "./config";

const Fees = z.array(z.object({ finalityThreshold: z.number(), minimumFee: z.number() }));

const Messages = z.object({
  messages: z.array(
    z.object({
      status: z.string(),
      message: z.string().nullable(),
      attestation: z.string().nullable(),
    })
  ),
});

export type Attestation =
  { state: "waiting" } | { state: "ready"; message: string; attestation: string };

const HEX = /^0x[0-9a-fA-F]+$/;

export async function readStandardFeeBps(sourceDomain: number): Promise<number> {
  const response = await fetch(
    `${CIRCLE.iris}/v2/burn/USDC/fees/${sourceDomain}/${STELLAR_DOMAIN}`
  );
  if (!response.ok) throw new Error(`Circle's fee service answered ${response.status}.`);
  const fees = Fees.parse(await response.json());
  const standard = fees.find((fee) => fee.finalityThreshold === STANDARD_FINALITY);
  if (standard === undefined) throw new Error("Circle did not quote a standard transfer.");
  return standard.minimumFee;
}

export async function readAttestation(
  sourceDomain: number,
  burnHash: string
): Promise<Attestation> {
  const response = await fetch(
    `${CIRCLE.iris}/v2/messages/${sourceDomain}?transactionHash=${encodeURIComponent(burnHash)}`
  );
  if (response.status === 404) return { state: "waiting" };
  if (!response.ok) throw new Error(`Circle's attestation service answered ${response.status}.`);
  const first = Messages.parse(await response.json()).messages[0];
  if (first === undefined || first.status !== "complete") return { state: "waiting" };
  const { message, attestation } = first;
  if (message === null || attestation === null || !HEX.test(message) || !HEX.test(attestation)) {
    return { state: "waiting" };
  }
  return { state: "ready", message, attestation };
}

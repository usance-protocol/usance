"use server";

import { z } from "zod";

const Address = z
  .string()
  .trim()
  .regex(
    /^G[A-Z2-7]{55}$/,
    "That is not a Stellar address. It starts with G and has 56 characters."
  );

export type FundState =
  { status: "idle" } | { status: "funded"; address: string } | { status: "error"; message: string };

export async function fundWithFriendbot(_previous: FundState, form: FormData): Promise<FundState> {
  const parsed = Address.safeParse(form.get("address"));
  if (!parsed.success)
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the address." };
  const response = await fetch(
    `https://friendbot.stellar.org/?addr=${encodeURIComponent(parsed.data)}`,
    { cache: "no-store" }
  );
  if (response.ok) return { status: "funded", address: parsed.data };
  const body = await response.text();
  if (/createAccountAlreadyExist|already funded/i.test(body))
    return {
      status: "error",
      message: "This account is already funded. Friendbot only funds new accounts.",
    };
  const detail = Problem.safeParse(parseJson(body));
  return {
    status: "error",
    message: detail.success
      ? `Friendbot refused: ${detail.data.detail.replace(/\.$/, "")}.`
      : `Friendbot answered ${response.status}. Try again in a minute.`,
  };
}

const Problem = z.object({ detail: z.string().min(1).max(300) });

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    console.warn("friendbot sent a reply that is not JSON", error);
    return null;
  }
}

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
  if (body.includes("createAccountAlreadyExist"))
    return {
      status: "error",
      message: "This account is already funded. Friendbot only funds new accounts.",
    };
  return {
    status: "error",
    message: `Friendbot answered ${response.status}. Try again in a minute.`,
  };
}

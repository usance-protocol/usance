import { afterEach, describe, expect, it, vi } from "vitest";
import { fundWithFriendbot } from "./friendbot";

const ADDRESS = "GB2Z4S56QGENTQJFIQM7OVSE466YJY3TW7HY3ARZB2P5NZTRFXL2BDTR";

function form(address: string) {
  const data = new FormData();
  data.set("address", address);
  return data;
}

function answer(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status }))
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("fundWithFriendbot", () => {
  it("says an existing account is already funded, as Friendbot words it today", async () => {
    answer(400, {
      type: "https://stellar.org/friendbot-errors/bad_request",
      title: "Bad Request",
      status: 400,
      detail: "account already funded to starting balance",
    });
    const state = await fundWithFriendbot({ status: "idle" }, form(ADDRESS));
    expect(state).toEqual({
      status: "error",
      message: "This account is already funded. Friendbot only funds new accounts.",
    });
  });

  it("still recognises the older createAccountAlreadyExist answer", async () => {
    answer(400, {
      extras: { result_codes: { operations: ["op_already_exists"] } },
      detail: "createAccountAlreadyExist",
    });
    const state = await fundWithFriendbot({ status: "idle" }, form(ADDRESS));
    expect(
      state.status === "error" && state.message.startsWith("This account is already funded")
    ).toBe(true);
  });

  it("passes Friendbot's own reason through for any other refusal", async () => {
    answer(400, { status: 400, detail: "rate limit exceeded" });
    const state = await fundWithFriendbot({ status: "idle" }, form(ADDRESS));
    expect(state).toEqual({ status: "error", message: "Friendbot refused: rate limit exceeded." });
  });

  it("reports a funded new account", async () => {
    answer(200, { hash: "abc" });
    const state = await fundWithFriendbot({ status: "idle" }, form(ADDRESS));
    expect(state).toEqual({ status: "funded", address: ADDRESS });
  });
});

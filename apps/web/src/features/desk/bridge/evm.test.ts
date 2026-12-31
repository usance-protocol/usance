import { describe, expect, it } from "vitest";
import { iconOf } from "./evm";

describe("iconOf", () => {
  it("trims the space or newline some wallets put before their data URI", () => {
    expect(iconOf("\n data:image/png;base64,iVBORw0KGgo=")).toBe(
      "data:image/png;base64,iVBORw0KGgo="
    );
  });

  it("drops anything that is not an image data URI", () => {
    expect(iconOf("https://example.com/icon.png")).toBe("");
    expect(iconOf("javascript:alert(1)")).toBe("");
    expect(iconOf("")).toBe("");
  });
});

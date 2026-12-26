import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLOURWAYS, LOGO_KINDS, logoFile, logoSvg } from "./logo";

const brand = new URL("../../../../../brand/logo/", import.meta.url);

describe("logo downloads", () => {
  const cases = LOGO_KINDS.flatMap((kind) => COLOURWAYS.map((way) => [kind, way] as const));

  it.each(cases)("draws the %s in %s exactly as the brand kit does", (kind, way) => {
    const kit = readFileSync(new URL(logoFile(kind, way), brand), "utf8").trim();
    expect(logoSvg(kind, way)).toBe(kit);
  });
});

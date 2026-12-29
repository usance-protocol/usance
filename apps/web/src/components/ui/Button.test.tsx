import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";

const classes = (html: string) => (/class="([^"]*)"/.exec(html)?.[1] ?? "").split(/\s+/);

describe("Button", () => {
  it("lets a full-width button shrink to share a row with another button", () => {
    const full = classes(renderToStaticMarkup(<Button full>See it</Button>));
    expect(full).toContain("w-full");
    expect(full).toContain("min-w-0");
    expect(full).not.toContain("shrink-0");
  });

  it("keeps a sized button from shrinking below its label", () => {
    expect(classes(renderToStaticMarkup(<Button>Another order</Button>))).toContain("shrink-0");
  });
});

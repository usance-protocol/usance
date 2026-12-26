import Image from "next/image";

const LOGOS: Record<string, { src: string; round: boolean }> = {
  USDC: { src: "/tokens/usdc.png", round: true },
  CETES: { src: "/tokens/cetes.webp", round: false },
  USDY: { src: "/tokens/usdy.png", round: true },
  BENJI: { src: "/tokens/benji-token.png", round: true },
  USDM1: { src: "/tokens/usdm1.png", round: false },
};

export function AssetMark({ code, size = 40 }: { code: string; size?: number }) {
  const logo = LOGOS[code.replace(/^t(?=[A-Z])/, "")];
  if (logo === undefined) {
    return (
      <span
        aria-hidden="true"
        className="mono-87 grid shrink-0 place-items-center border border-dashed border-rule-strong bg-sunken font-mono font-semibold text-ink-2"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.24) }}
      >
        {code.slice(0, 4)}
      </span>
    );
  }
  return (
    <Image
      src={logo.src}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 object-cover ${logo.round ? "" : "border border-rule"}`}
      style={{ width: size, height: size }}
    />
  );
}

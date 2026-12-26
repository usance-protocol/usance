const NUMBER = /^(\d{1,15})(?:\.(\d*))?$/;

export function parseUnits(text: string, decimals: number): bigint | null {
  const clean = text.trim().replace(/,/g, "");
  const match = NUMBER.exec(clean);
  if (match === null) return null;
  const whole = match[1] ?? "0";
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) return null;
  return (
    BigInt(whole) * BigInt(10) ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0")
  );
}

export function unitsText(value: bigint, decimals: number): string {
  const scale = BigInt(10) ** BigInt(decimals);
  const whole = value / scale;
  const fraction = (value % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction === "" ? whole.toString() : `${whole.toString()}.${fraction}`;
}

const RATE = /^(\d{1,2})(?:\.(\d{0,2}))?$/;

export function parseRate(text: string): number | null {
  const match = RATE.exec(text.trim().replace(/%$/, "").trim());
  if (match === null) return null;
  const whole = Number(match[1] ?? "0");
  const fraction = Number((match[2] ?? "").padEnd(2, "0") || "0");
  return whole * 100 + fraction;
}

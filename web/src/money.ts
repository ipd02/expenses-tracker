// Amounts are decimal strings. Add them as scaled integers, never as floats.
const SCALE = 4;

export function toUnits(amount: string): bigint {
  const match = /^([0-9]+)(?:\.([0-9]+))?$/.exec(amount);
  if (!match || (match[2]?.length ?? 0) > SCALE) throw new Error("bad amount");
  return BigInt(match[1]! + (match[2] ?? "").padEnd(SCALE, "0"));
}

/** Round to two decimals for display. */
export function formatUnits(units: bigint): string {
  const cents = (units + 50n) / 100n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export const sum = (amounts: string[]) => amounts.reduce((acc, a) => acc + toUnits(a), 0n);

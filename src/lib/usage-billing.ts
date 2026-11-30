/** Pure invoice preview math. No authorization, persistence, payment or provider calls.
 * All amounts are non-negative integer paise; BigInt avoids floating-point drift.
 * Input must eventually come from a verified server-side cost ledger, not a browser.
 */
export const MARKUP_BPS = 1000n;
const BASIS = 10000n;
export type UsageCost = Readonly<{ payerId: string; directPaise: bigint }>;
export type BillingLine = Readonly<{
  payerId: string;
  directPaise: bigint;
  sharedPaise: bigint;
  costPaise: bigint;
  markupPaise: bigint;
  beforeTaxPaise: bigint;
}>;
function requireMoney(n: bigint): void {
  if (typeof n !== "bigint" || n < 0n) throw new Error("Expected nonnegative integer paise");
}
export function markupPaise(cost: bigint): bigint {
  requireMoney(cost);
  // Half-up rounding once per payer's period total, not per AI request.
  return (cost * MARKUP_BPS + BASIS / 2n) / BASIS;
}
export function allocateBilling(usage: readonly UsageCost[], sharedPoolPaise: bigint): {
  lines: BillingLine[];
  unallocatedSharedPaise: bigint;
} {
  requireMoney(sharedPoolPaise);
  const seen = new Set<string>();
  let total = 0n;
  for (const row of usage) {
    if (!row.payerId || row.payerId.trim() !== row.payerId || seen.has(row.payerId))
      throw new Error("Unique nonempty payer IDs required");
    seen.add(row.payerId);
    requireMoney(row.directPaise);
    total += row.directPaise;
  }
  // Largest remainder allocation ensures the pool is recovered exactly.
  // Ties use stable binary string order, independent of input order or locale.
  const allocations = usage.map(row => ({
    ...row,
    sharedPaise: total ? sharedPoolPaise * row.directPaise / total : 0n,
    remainder: total ? sharedPoolPaise * row.directPaise % total : 0n,
  }));
  if (total > 0n) {
    let residual = sharedPoolPaise - allocations.reduce((sum, row) => sum + row.sharedPaise, 0n);
    const ranked = [...allocations].sort((a, b) => a.remainder === b.remainder
      ? (a.payerId < b.payerId ? -1 : a.payerId > b.payerId ? 1 : 0)
      : a.remainder > b.remainder ? -1 : 1);
    for (const row of ranked) {
      if (residual === 0n) break;
      if (row.directPaise > 0n) { row.sharedPaise += 1n; residual -= 1n; }
    }
    if (residual !== 0n) throw new Error("Allocation failed");
  }
  const lines = allocations.map(({payerId, directPaise, sharedPaise}) => {
    const costPaise = directPaise + sharedPaise;
    const markup = markupPaise(costPaise);
    return {payerId, directPaise, sharedPaise, costPaise, markupPaise: markup, beforeTaxPaise: costPaise + markup};
  });
  return {lines, unallocatedSharedPaise: total === 0n ? sharedPoolPaise : 0n};
}

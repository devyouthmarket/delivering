/**
 * Calculate the pre-discount price to send to the store API so that
 * after applying `discountRate`, the resulting price equals `desiredPrice`.
 */
export function calculateTargetPrice(
  desiredPrice: number,
  discountRate: number
): number {
  if (discountRate >= 1) {
    throw new Error(`discountRate không hợp lệ (${discountRate})`);
  }
  const raw =
    discountRate !== 0 ? desiredPrice / (1 - discountRate) : desiredPrice;
  return Math.round(raw);
}

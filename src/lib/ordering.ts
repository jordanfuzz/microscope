/** Default spacing between adjacent positions. */
export const POSITION_STEP = 1000;

/** Below this adjacent gap, float precision is at risk — renormalize. */
export const MIN_GAP = 0.0001;

/** Position for a new item appended to the end of a list. */
export function appendPosition(maxPosition: number | null): number {
  return maxPosition === null ? POSITION_STEP : maxPosition + POSITION_STEP;
}

/**
 * Position for an item inserted between two neighbors.
 * `before` is the position of the item above the slot (or null at the top);
 * `after` is the position of the item below the slot (or null at the bottom).
 */
export function insertPosition(
  before: number | null,
  after: number | null,
): number {
  if (before === null && after === null) return POSITION_STEP;
  if (before === null) return (after as number) - POSITION_STEP;
  if (after === null) return before + POSITION_STEP;
  return (before + after) / 2;
}

/** True when any adjacent pair in a sorted list is too close together. */
export function needsRenormalize(sortedPositions: number[]): boolean {
  for (let i = 1; i < sortedPositions.length; i++) {
    if (sortedPositions[i] - sortedPositions[i - 1] < MIN_GAP) return true;
  }
  return false;
}

/** Evenly spaced positions for `count` items, 1-indexed by step. */
export function renormalizePositions(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * POSITION_STEP);
}

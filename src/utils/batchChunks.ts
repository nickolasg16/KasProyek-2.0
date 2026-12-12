// Firestore rejects a commit that is too large (about 10 MB) or has too many writes,
// so batches are limited by both, with headroom.
export const MAX_BATCH_WRITES = 400;
export const MAX_BATCH_BYTES = 5_000_000;

export function chunkByLimits<T extends { bytes: number }>(units: T[]): T[][] {
  const chunks: T[][] = [];
  let current: T[] = [];
  let size = 0;
  for (const unit of units) {
    if (current.length && (current.length >= MAX_BATCH_WRITES || size + unit.bytes > MAX_BATCH_BYTES)) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(unit);
    size += unit.bytes;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

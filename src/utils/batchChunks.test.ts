import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkByLimits, MAX_BATCH_BYTES, MAX_BATCH_WRITES } from './batchChunks';

test('splits photo-heavy writes so no batch exceeds the size budget', () => {
  const units = Array.from({ length: 60 }, (_, id) => ({ id, bytes: 380_000 }));
  const chunks = chunkByLimits(units);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.reduce((sum, u) => sum + u.bytes, 0) <= MAX_BATCH_BYTES);
  }
  assert.deepEqual(chunks.flat(), units);
});

test('splits many small writes by count', () => {
  const units = Array.from({ length: MAX_BATCH_WRITES + 1 }, () => ({ bytes: 100 }));
  assert.deepEqual(chunkByLimits(units).map((c) => c.length), [MAX_BATCH_WRITES, 1]);
});

test('returns no batches for no writes', () => {
  assert.deepEqual(chunkByLimits([]), []);
});

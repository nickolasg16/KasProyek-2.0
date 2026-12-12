import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDraft } from './draftStorage';
import { DEFAULT_METADATA, SAMPLE_EXPENSES } from '../data/sampleData';

test('accepts a saved draft, including an emptied expense list', () => {
  const draft = { metadata: DEFAULT_METADATA, items: [], unmatchedPhotos: [] };
  assert.deepEqual(parseDraft(draft), draft);
  assert.equal(parseDraft({ ...draft, items: SAMPLE_EXPENSES })?.items.length, 7);
});

test('rejects missing or damaged drafts', () => {
  assert.equal(parseDraft(undefined), null);
  assert.equal(parseDraft({ metadata: DEFAULT_METADATA }), null);
  assert.equal(parseDraft({ metadata: DEFAULT_METADATA, items: [{ id: 1 }], unmatchedPhotos: [] }), null);
});

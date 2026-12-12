import test from 'node:test';
import assert from 'node:assert/strict';
import { withEffectivePeriod } from './periodUtils';
import { buildReportFields } from './cloudPayload';
import { DEFAULT_METADATA, SAMPLE_EXPENSES } from '../data/sampleData';

test('auto mode shows the label computed from transaction dates', () => {
  const result = withEffectivePeriod(DEFAULT_METADATA, SAMPLE_EXPENSES);
  assert.equal(result.periodLabel, '01 – 08 Desember 2026');
});

test('manual mode keeps the typed label', () => {
  const manual = { ...DEFAULT_METADATA, periodMode: 'manual' as const, periodLabel: 'Minggu 1' };
  assert.equal(withEffectivePeriod(manual, SAMPLE_EXPENSES).periodLabel, 'Minggu 1');
});

test('period mode is included in the cloud report fields', () => {
  assert.equal(buildReportFields(DEFAULT_METADATA).periodMode, 'auto');
  assert.equal('periodMode' in buildReportFields({ ...DEFAULT_METADATA, periodMode: undefined }), false);
});

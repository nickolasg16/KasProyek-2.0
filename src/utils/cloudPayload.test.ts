import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  buildItemFields,
  buildReportFields,
  hasValidReceiptImagePayload,
  sanitizeFirestoreId,
} from './cloudPayload';

test('sanitizeFirestoreId strips unsafe path characters and respects length cap', () => {
  assert.equal(sanitizeFirestoreId('seed-p1'), 'seed-p1');
  assert.equal(sanitizeFirestoreId('item/123$bad..id'), 'item-123-bad--id');
  assert.ok(sanitizeFirestoreId('a'.repeat(300)).length <= BLUEPRINT_LIMITS.ID_MAX);
});

test('buildReportFields clamps oversized metadata fields to blueprint bounds', () => {
  const payload = buildReportFields({
    documentTitle: 'X'.repeat(300),
    projectName: '   ',
    mesLocation: 'Mes',
    periodLabel: '05-09 Des 2026',
    picName: 'Nickolas',
    financeName: 'Bu Amel',
    openingBalance: -500,
  });

  assert.equal(payload.documentTitle.length, BLUEPRINT_LIMITS.DOC_TITLE_MAX);
  assert.equal(payload.projectName, 'Proyek');
  assert.equal(payload.openingBalance, 0);
});

test('buildItemFields omits empty optional keys and validates receipt image prefix and cap', () => {
  const validImg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const payload = buildItemFields({
    date: '2026-12-08',
    referenceNo: 'NT-01',
    description: 'Beli semen',
    category: 'Material',
    amount: 150000,
    scope: 'proyek',
    ketCode: '',
    receiptImage: validImg,
    receiptFileName: 'nota.jpg',
  });

  assert.equal('ketCode' in payload, false);
  assert.equal(payload.receiptImage, validImg);
  assert.equal(payload.receiptFileName, 'nota.jpg');

  const invalidImgPayload = buildItemFields({
    date: 'bad-date',
    referenceNo: 'NT-02',
    description: 'Test',
    category: 'Tools',
    amount: 1000,
    scope: 'mes',
    receiptImage: 'text/plain;base64,abc',
  });

  assert.match(invalidImgPayload.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal('receiptImage' in invalidImgPayload, false);
  assert.equal(hasValidReceiptImagePayload('data:image/jpeg;base64,' + 'A'.repeat(460000)), false);
});

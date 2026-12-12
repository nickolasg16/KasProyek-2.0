import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSingleSubReportSummary,
  computeUnifiedReport,
  parseBulkExpenses,
} from './expenseLogic';
import { buildWordDocumentHtml, buildWordFileName } from './wordExport';
import { DEFAULT_METADATA, SAMPLE_EXPENSES } from '../data/sampleData';

test('buildWordDocumentHtml outputs identical 3-in-1 A4 document with embedded receipt images and terbilang', () => {
  const itemsWithPhoto = SAMPLE_EXPENSES.map((item, idx) =>
    idx === 0
      ? {
          ...item,
          receiptImage: 'data:image/jpeg;base64,TESTDATA',
          receiptFileName: 'nota-semen.jpg',
        }
      : item
  );

  const summary = computeUnifiedReport(itemsWithPhoto, DEFAULT_METADATA);
  const html = buildWordDocumentHtml(summary);

  assert.ok(html.includes('REKAP LAPORAN TOTAL PENGELUARAN KAS'));
  assert.ok(html.includes('LAPORAN PENGELUARAN KAS &amp; REIMBURSEMENT DI LUAR PROYEK'));
  assert.ok(html.includes('BAGIAN II — PENGELUARAN KAS DI LUAR PROYEK'));
  assert.ok(html.includes('Total Uang yang Harus Di-reimburse ke Kantor adalah'));
  assert.ok(html.includes('Dana yang dibayarkan kantor sebesar'));
  assert.ok(html.includes('Total Pengeluaran Di Luar Proyek'));
  assert.ok(html.includes('Pembayaran oleh Nickolas'));
  assert.ok(html.includes('Proyek Gudang Cargo Bali'));
  assert.ok(html.includes('dua juta sembilan ratus empat ribu rupiah'));
  assert.ok(html.includes('delapan ratus lima puluh lima ribu rupiah'));
  assert.ok(html.includes('tiga juta tujuh ratus lima puluh sembilan ribu rupiah'));
  assert.ok(html.includes('data:image/jpeg;base64,TESTDATA'));
  assert.ok(!html.includes('Manajer Proyek'));
  assert.equal(
    buildWordFileName('Laporan Pengeluaran Kas & Reimbursement Proyek & Di Luar Proyek'),
    'laporan-pengeluaran-kas-reimbursement-proyek-di-luar-proyek.doc'
  );
});

test('buildWordDocumentHtml renders separate sections per KET and supports single-KET standalone export', () => {
  const multiKetTsv = `Date\tSpending/Income\tCategory\tPayment Method\tAmount\tMemo\tKET
06/11/2026\tSpending\tTools\tDebit card\tRp920.000\tservis pompa andakasa\tK12
07/11/2026\tSpending\tTools\tDebit card\tRp204.000\tlistrik mes andakasa\tK13
10/11/2026\tSpending\tTools\tDebit card\tRp201.500\tlistrik proyek crg\tK13 A & K14`;

  const parsed = parseBulkExpenses(multiKetTsv);
  const summary = computeUnifiedReport(parsed.items, DEFAULT_METADATA);
  const fullHtml = buildWordDocumentHtml(summary);

  assert.ok(fullHtml.includes('REKAP LAPORAN TOTAL PENGELUARAN KAS'));
  assert.ok(fullHtml.includes('BAGIAN I — KODE KETERANGAN: K12'));
  assert.ok(fullHtml.includes('BAGIAN II — KODE KETERANGAN: K13'));
  assert.ok(fullHtml.includes('BAGIAN III — KODE KETERANGAN: K13 A &amp; K14'));
  assert.ok(fullHtml.includes('Total Pengeluaran K12'));
  assert.ok(fullHtml.includes('Total Pengeluaran K13'));

  const singleK12 = buildSingleSubReportSummary(summary, 'K12');
  const singleHtml = buildWordDocumentHtml(singleK12);

  assert.ok(!singleHtml.includes('REKAP LAPORAN TOTAL PENGELUARAN KAS'));
  assert.ok(singleHtml.includes('BAGIAN I — KODE KETERANGAN: K12'));
  assert.ok(!singleHtml.includes('BAGIAN II — KODE KETERANGAN: K13'));
});

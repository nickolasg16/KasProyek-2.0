import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSingleSubReportSummary,
  computeUnifiedReport,
  parseBulkExpenses,
} from './expenseLogic';
import { buildDocumentPlan } from './googleDocsBuilder';
import { DEFAULT_METADATA, SAMPLE_EXPENSES } from '../data/sampleData';

test('buildDocumentPlan generates complete 3-in-1 report structure with page breaks and max 2 attachment boxes per page', () => {
  const summary = computeUnifiedReport(SAMPLE_EXPENSES, DEFAULT_METADATA);
  const blocks = buildDocumentPlan(summary);

  const paragraphBlocks = blocks.filter(
    (b): b is Extract<(typeof blocks)[number], { type: 'paragraph' }> => b.type === 'paragraph'
  );
  const paragraphs = paragraphBlocks.map((b) => b.text);

  // Verify 3-in-1 headings & updated Rekap subtitle exist
  assert.ok(paragraphs.some((t) => t === 'REKAP LAPORAN TOTAL PENGELUARAN KAS'));
  assert.ok(
    paragraphs.some(
      (t) => t === 'Rekapitulasi Gabungan Keperluan Proyek & Keperluan Di Luar Proyek — Pembayaran oleh Nickolas'
    )
  );
  assert.ok(paragraphs.some((t) => t.includes('LAPORAN PENGELUARAN KAS & REIMBURSEMENT PROYEK')));
  assert.ok(paragraphs.some((t) => t === 'LAPORAN PENGELUARAN KAS & REIMBURSEMENT DI LUAR PROYEK'));
  assert.ok(paragraphs.some((t) => t === 'BAGIAN II — PENGELUARAN KAS DI LUAR PROYEK'));

  // Verify Rekap Total info table has 5 rows (without Lokasi Mes) and Proyek Gudang Cargo Bali
  const firstTable = blocks.find((b) => b.type === 'table');
  assert.ok(firstTable && firstTable.type === 'table');
  assert.equal(firstTable.rows.length, 5);
  assert.equal(firstTable.rows[0][1].text, 'Proyek Gudang Cargo Bali');
  assert.equal(firstTable.rows[3][1].text, 'Bu Amel');

  // Verify Bu Amel, Saldo Awal Rp 2.000.000 (default), and italic terbilang runs
  const affirmationBlock = paragraphBlocks.find((b) =>
    b.text.startsWith('Total Pembayaran & Reimbursement Kantor (Sistem Dana Tetap):')
  );
  assert.ok(affirmationBlock);
  assert.ok(affirmationBlock.text.includes('Bu Amel') && affirmationBlock.text.includes('Rp 2.000.000'));
  assert.ok(affirmationBlock.runs?.some((r) => r.italic && r.text.includes('dua juta sembilan ratus empat ribu rupiah')));
  assert.ok(affirmationBlock.runs?.some((r) => r.italic && r.text.includes('delapan ratus lima puluh lima ribu rupiah')));
  assert.ok(affirmationBlock.runs?.some((r) => r.italic && r.text.includes('tiga juta tujuh ratus lima puluh sembilan ribu rupiah')));

  // Verify Bagian I (Proyek) affirmation & italic terbilang
  const proyekAffirmationBlock = paragraphBlocks.find((b) =>
    b.text.startsWith('Total Uang yang Harus Di-reimburse ke Kantor adalah')
  );
  assert.ok(proyekAffirmationBlock);
  assert.ok(proyekAffirmationBlock.text.includes('Rp 2.904.000'));
  assert.ok(proyekAffirmationBlock.runs?.some((r) => r.italic && r.text.includes('dua juta sembilan ratus empat ribu rupiah')));

  // Verify Bagian II affirmation & summary rows
  const mesAffirmationBlock = paragraphBlocks.find((b) =>
    b.text.startsWith('Dana yang dibayarkan kantor sebesar')
  );
  assert.ok(mesAffirmationBlock);
  assert.ok(mesAffirmationBlock.text.includes('Rp 855.000'));
  assert.ok(mesAffirmationBlock.runs?.some((r) => r.italic && r.text.includes('delapan ratus lima puluh lima ribu rupiah')));

  const gridTables = blocks.filter(
    (b): b is Extract<(typeof blocks)[number], { type: 'table' }> =>
      b.type === 'table' && b.borderStyle === 'grid'
  );
  const mesExpenseTable = gridTables[gridTables.length - 1];
  const mesTableFlat = mesExpenseTable.rows.flat().map((c) => c.text).join(' ');
  assert.ok(mesTableFlat.includes('Total Pengeluaran Di Luar Proyek'));
  assert.ok(mesTableFlat.includes('Total Dana yang Di-reimburse ke Kantor'));
  assert.ok(!mesTableFlat.includes('Saldo Awal Kas'));
  assert.ok(!mesTableFlat.includes('Saldo Kas Periode Selanjutnya'));

  // Verify signature tables have ONLY 2 columns (PIC & Bu Amel) and no Manajer Proyek
  const signatureTables = blocks.filter(
    (b) => b.type === 'table' && b.borderStyle === 'signature'
  );
  assert.equal(signatureTables.length, 3);
  for (const sig of signatureTables) {
    if (sig.type === 'table') {
      assert.equal(sig.colWidthsPt.length, 2);
      assert.equal(sig.rows[0].length, 2);
      const flatText = sig.rows.flat().map((c) => c.text).join(' ');
      assert.ok(!flatText.includes('Manajer Proyek'));
      assert.ok(flatText.includes('Bu Amel'));
    }
  }

  // Verify receipt tables have exact placeholder prompt and captions
  const receiptTables = blocks.filter(
    (b) => b.type === 'table' && b.borderStyle === 'receiptBox'
  );
  assert.equal(receiptTables.length, SAMPLE_EXPENSES.length);

  for (const rt of receiptTables) {
    if (rt.type === 'table') {
      assert.equal(rt.rows[0][0].text, '[Tempel / Sisipkan Foto Nota di Sini]');
      assert.match(rt.rows[1][0].text, /^\d+ - \d{2} \w{3} \d{4} - .+ - Rp [\d.]+$/);
    }
  }

  // Verify page breaks separate attachment pages with max 2 receipt tables between page breaks
  let boxesSinceBreak = 0;
  let inAttachmentSection = false;
  for (const block of blocks) {
    if (block.type === 'pageBreak') {
      boxesSinceBreak = 0;
      inAttachmentSection = false;
    } else if (block.type === 'paragraph' && block.text.startsWith('LAMPIRAN BUKTI FOTO NOTA & KWITANSI')) {
      inAttachmentSection = true;
    } else if (block.type === 'table' && block.borderStyle === 'receiptBox') {
      assert.ok(inAttachmentSection, 'Receipt box must be inside a LAMPIRAN section');
      boxesSinceBreak += 1;
      assert.ok(boxesSinceBreak <= 2, `Expected max 2 receipt boxes per page, got ${boxesSinceBreak}`);
    }
  }
});

test('buildDocumentPlan reflects Rp 0 opening balance while paying full expenditure', () => {
  const summary = computeUnifiedReport(SAMPLE_EXPENSES, {
    ...DEFAULT_METADATA,
    openingBalance: 0,
  });
  const blocks = buildDocumentPlan(summary);
  const paragraphs = blocks
    .filter((b) => b.type === 'paragraph')
    .map((b) => b.text);

  assert.ok(
    paragraphs.some(
      (t) => t.includes('Rp 0') && t.includes('Rp 3.759.000') && t.includes('Bu Amel')
    )
  );
});

test('buildDocumentPlan renders multi-KET sections with Rekap Total and supports single-KET standalone plan', () => {
  const tsv = `Date\tSpending/Income\tCategory\tPayment Method\tAmount\tMemo\tKET
06/11/2026\tSpending\tTools\tDebit card\tRp920.000\tservis pompa andakasa\tK12
06/11/2026\tSpending\tTools\tDebit card\tRp90.000\tkawat las\tK12
07/11/2026\tSpending\tTools\tDebit card\tRp204.000\tlistrik mes andakasa\tK13
10/11/2026\tSpending\tTools\tDebit card\tRp201.500\tlistrik proyek crg\tK13 A & K14`;

  const parsed = parseBulkExpenses(tsv);
  const summary = computeUnifiedReport(parsed.items, DEFAULT_METADATA);
  const blocks = buildDocumentPlan(summary);

  const paragraphs = blocks
    .filter((b): b is Extract<(typeof blocks)[number], { type: 'paragraph' }> => b.type === 'paragraph')
    .map((b) => b.text);

  assert.ok(paragraphs.includes('REKAP LAPORAN TOTAL PENGELUARAN KAS'));
  assert.ok(paragraphs.includes('LAPORAN PENGELUARAN KAS & REIMBURSEMENT — K12'));
  assert.ok(paragraphs.includes('BAGIAN I — KODE KETERANGAN: K12'));
  assert.ok(paragraphs.includes('LAPORAN PENGELUARAN KAS & REIMBURSEMENT — K13'));
  assert.ok(paragraphs.includes('BAGIAN II — KODE KETERANGAN: K13'));
  assert.ok(paragraphs.includes('LAPORAN PENGELUARAN KAS & REIMBURSEMENT — K13 A & K14'));
  assert.ok(paragraphs.includes('BAGIAN III — KODE KETERANGAN: K13 A & K14'));

  const signatureTables = blocks.filter(
    (b) => b.type === 'table' && b.borderStyle === 'signature'
  );
  // 1 Rekap Total + 3 KET reports
  assert.equal(signatureTables.length, 4);

  const receiptTables = blocks.filter(
    (b) => b.type === 'table' && b.borderStyle === 'receiptBox'
  );
  assert.equal(receiptTables.length, 4);

  // Standalone single-KET export omits Rekap Total
  const singleK12 = buildSingleSubReportSummary(summary, 'K12');
  const singleBlocks = buildDocumentPlan(singleK12);
  const singleParagraphs = singleBlocks
    .filter((b): b is Extract<(typeof singleBlocks)[number], { type: 'paragraph' }> => b.type === 'paragraph')
    .map((b) => b.text);

  assert.ok(!singleParagraphs.includes('REKAP LAPORAN TOTAL PENGELUARAN KAS'));
  assert.ok(singleParagraphs.includes('LAPORAN PENGELUARAN KAS & REIMBURSEMENT — K12'));
  assert.ok(!singleParagraphs.some((t) => t.includes('K13')));
  assert.equal(
    singleBlocks.filter((b) => b.type === 'table' && b.borderStyle === 'signature').length,
    1
  );
});


import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKbsFileName, buildPdfFileName, createColorConverter } from './pdfExport';

test('buildPdfFileName normalizes Indonesian title into clean .pdf filename', () => {
  assert.equal(
    buildPdfFileName('Laporan Pengeluaran Kas & Reimbursement Proyek'),
    'laporan-pengeluaran-kas-reimbursement-proyek.pdf'
  );
  assert.equal(buildPdfFileName('   '), 'laporan-pengeluaran-kas.pdf');
  assert.equal(buildPdfFileName('123 Proyek-Cargo!'), '123-proyek-cargo.pdf');
});

test('buildKbsFileName uses project code, KET period label, and latest expense date', () => {
  assert.equal(
    buildKbsFileName('crg', 'K17 & K17 A', '2026-12-11'),
    'LAP KBS - CRG - (K17 & K17 A) - 11.12.2026.pdf'
  );
  assert.equal(
    buildKbsFileName('', '', ''),
    'LAP KBS - PROYEK - (PERIODE) - TANPA-TANGGAL.pdf'
  );
});

test('createColorConverter safely passes through non-modern colors', () => {
  const toRgba = createColorConverter();
  assert.equal(toRgba('rgb(15, 76, 129)'), 'rgb(15, 76, 129)');
  assert.equal(toRgba('#0F4C81'), '#0F4C81');
  assert.equal(toRgba('transparent'), 'transparent');
  assert.equal(toRgba(''), '');
});


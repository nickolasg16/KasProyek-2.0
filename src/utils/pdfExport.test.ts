import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPdfFileName, createColorConverter } from './pdfExport';

test('buildPdfFileName normalizes Indonesian title into clean .pdf filename', () => {
  assert.equal(
    buildPdfFileName('Laporan Pengeluaran Kas & Reimbursement Proyek'),
    'laporan-pengeluaran-kas-reimbursement-proyek.pdf'
  );
  assert.equal(buildPdfFileName('   '), 'laporan-pengeluaran-kas.pdf');
  assert.equal(buildPdfFileName('123 Proyek-Cargo!'), '123-proyek-cargo.pdf');
});

test('createColorConverter safely passes through non-modern colors', () => {
  const toRgba = createColorConverter();
  assert.equal(toRgba('rgb(15, 76, 129)'), 'rgb(15, 76, 129)');
  assert.equal(toRgba('#0F4C81'), '#0F4C81');
  assert.equal(toRgba('transparent'), 'transparent');
  assert.equal(toRgba(''), '');
});


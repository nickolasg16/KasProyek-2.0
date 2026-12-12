import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSingleSubReportSummary,
  chunkAttachmentBoxes,
  computeUnifiedReport,
  formatRupiah,
  formatTanggalIndo,
  getPicFirstName,
  parseBulkExpenses,
  sortTransactionsChronologically,
  terbilangRupiah,
} from './expenseLogic';
import type { ExpenseItem, ReportMetadata } from '../types/report';

const sampleMetadata: ReportMetadata = {
  projectName: 'Pembangunan Gedung Gudang Andakasa Tahap II',
  mesLocation: 'Mes Karyawan Andakasa',
  periodLabel: '05 - 09 Desember 2026',
  picName: 'Nickolas Gilbert',
  financeName: 'Bu Amel (Staff Keuangan Kantor)',
  openingBalance: 0,
  documentTitle: 'Laporan Pengeluaran Kas & Reimbursement Proyek + Mes (Desember 2026)',
};

test('formatRupiah formats Indonesian currency with dot thousand separators', () => {
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(150000), 'Rp 150.000');
  assert.equal(formatRupiah(1250000), 'Rp 1.250.000');
});

test('terbilangRupiah spells Indonesian currency amounts accurately', () => {
  assert.equal(terbilangRupiah(0), 'nol rupiah');
  assert.equal(terbilangRupiah(1000), 'seribu rupiah');
  assert.equal(terbilangRupiah(855000), 'delapan ratus lima puluh lima ribu rupiah');
  assert.equal(terbilangRupiah(2904000), 'dua juta sembilan ratus empat ribu rupiah');
  assert.equal(terbilangRupiah(3759000), 'tiga juta tujuh ratus lima puluh sembilan ribu rupiah');
  assert.equal(terbilangRupiah(3661500), 'tiga juta enam ratus enam puluh satu ribu lima ratus rupiah');
  assert.equal(getPicFirstName('Nickolas Gilbert'), 'Nickolas');
});

test('formatTanggalIndo formats ISO date to readable Indonesian short date', () => {
  assert.equal(formatTanggalIndo('2026-12-05'), '05 Des 2026');
  assert.equal(formatTanggalIndo('2026-01-14'), '14 Jan 2026');
});

test('sortTransactionsChronologically orders transactions ascending by date', () => {
  const unsorted: ExpenseItem[] = [
    {
      id: '3',
      date: '2026-12-08',
      referenceNo: 'NT-03',
      description: 'Item C',
      category: 'Material',
      amount: 100000,
      scope: 'proyek',
    },
    {
      id: '1',
      date: '2026-12-02',
      referenceNo: 'NT-01',
      description: 'Item A',
      category: 'Material',
      amount: 50000,
      scope: 'proyek',
    },
    {
      id: '2',
      date: '2026-12-05',
      referenceNo: 'NT-02',
      description: 'Item B',
      category: 'Material',
      amount: 75000,
      scope: 'proyek',
    },
  ];

  const sorted = sortTransactionsChronologically(unsorted);
  assert.deepEqual(
    sorted.map((x) => x.date),
    ['2026-12-02', '2026-12-05', '2026-12-08']
  );
});

test('computeUnifiedReport enforces Rp 0 opening balance, accurate totals, 3-in-1 split, and max 2 boxes per page', () => {
  const items: ExpenseItem[] = [
    {
      id: 'p2',
      date: '2026-12-06',
      referenceNo: 'INV-02',
      description: 'Semen 10 Sak',
      category: 'Material Proyek',
      amount: 720000,
      scope: 'proyek',
    },
    {
      id: 'p1',
      date: '2026-12-01',
      referenceNo: 'INV-01',
      description: 'Paku & Kawat Bendrat',
      category: 'Material Proyek',
      amount: 180000,
      scope: 'proyek',
    },
    {
      id: 'p3',
      date: '2026-12-09',
      referenceNo: 'INV-03',
      description: 'Sewa Molen Harian',
      category: 'Operasional Proyek',
      amount: 350000,
      scope: 'proyek',
    },
    {
      id: 'm1',
      date: '2026-12-03',
      referenceNo: 'PLN-01',
      description: 'Token Listrik Mes Andakasa',
      category: 'Utilitas & Listrik',
      amount: 450000,
      scope: 'mes',
    },
    {
      id: 'm2',
      date: '2026-12-07',
      referenceNo: 'GAL-02',
      description: 'Air Minum Galon Mes (4 Galon)',
      category: 'Kebutuhan Harian Mes',
      amount: 80000,
      scope: 'mes',
    },
  ];

  const summary = computeUnifiedReport(items, sampleMetadata);

  assert.equal(summary.openingBalance, 0);
  assert.equal(summary.nextPeriodBalance, 0);
  assert.equal(summary.totalProyek, 1250000);
  assert.equal(summary.totalMes, 530000);
  assert.equal(summary.totalCombinedExpense, 1780000);
  assert.equal(summary.totalPaidByFinance, 1780000);
  assert.equal(summary.proyek.attachmentPages.length, 2);
  assert.equal(summary.mes.attachmentPages.length, 1);
});

test('computeUnifiedReport preserves Rp 2.000.000 opening balance by keeping office payout equal to total expenditure (imprest)', () => {
  const items: ExpenseItem[] = [
    {
      id: 'p1',
      date: '2026-12-05',
      referenceNo: 'NT-01',
      description: 'Belanja Material Proyek',
      category: 'Material Proyek',
      amount: 2500000,
      scope: 'proyek',
    },
    {
      id: 'm1',
      date: '2026-12-06',
      referenceNo: 'NT-02',
      description: 'Listrik & Air Mes',
      category: 'Utilitas & Listrik',
      amount: 500000,
      scope: 'mes',
    },
  ];

  const summary = computeUnifiedReport(items, {
    ...sampleMetadata,
    openingBalance: 2000000,
  });

  assert.equal(summary.openingBalance, 2000000);
  assert.equal(summary.totalCombinedExpense, 3000000);
  assert.equal(summary.totalPaidByFinance, 3000000);
  assert.equal(summary.nextPeriodBalance, 2000000);
  assert.equal(summary.proyek.reimbursementAmount, 2500000);
  assert.equal(summary.mes.reimbursementAmount, 500000);
});

test('chunkAttachmentBoxes splits items strictly into chunks of max 2', () => {
  const dummy = Array.from({ length: 5 }, (_, idx) => ({
    id: String(idx),
    orderNo: idx + 1,
    date: '2026-12-01',
    referenceNo: `REF-${idx + 1}`,
    description: `Item ${idx + 1}`,
    category: 'Umum',
    amount: 10000,
    scope: 'proyek' as const,
  }));
  const chunks = chunkAttachmentBoxes(dummy, 2);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 2);
  assert.equal(chunks[1].length, 2);
  assert.equal(chunks[2].length, 1);
});

test('parseBulkExpenses parses delimited and free-form Indonesian lines and classifies Proyek vs Mes', () => {
  const input = `
    05/12/2026 | Listrik Mes Andakasa | Utilitas | Rp 450.000 | mes
    02 Des 2026 - Beli Semen Gresik 5 Sak (Nota #09) - Rp 375.000
    07-12-2026 Air minum galon mes 45rb
    baris tanpa nominal
  `;

  const result = parseBulkExpenses(input, '2026-12-01');
  assert.equal(result.items.length, 3);
  assert.equal(result.warnings.length, 1);
  assert.equal(result.items[0].scope, 'mes');
  assert.equal(result.items[1].scope, 'proyek');
  assert.equal(result.items[2].scope, 'mes');
});

test('parseBulkExpenses parses exact 7-column Notion/Spreadsheet TSV with K17 (Proyek) and K17 A (Mes) and skips summary rows', () => {
  const userTsv = `Date\tSpending/Income\tCategory\tPayment Method\tAmount\tMemo\tKET
"KET: K17
Count: 15"\tSelect\tSelect\tSelect\tSum: Rp3.661.500\tSelect\tCount: 15
05/12/2026\tSpending\tTools\tDebit card\tRp281.000\tuang bensin avanaza (k17)\tK17
05/12/2026\tSpending\tTools\tDebit card\tRp255.000\tganti handle pintu avanza (k17?)\tK17
05/12/2026\tSpending\tTools\tDebit card\tRp60.000\tcuci mobil avanza (k17)\tK17
07/12/2026\tSpending\tTools\tDebit card\tRp150.000\ttest beton udayana (k17)\tK17
07/12/2026\tSpending\tTools\tDebit card\tRp112.000\tnota p budi, minum, bensin, makan (k17)\tK17
07/12/2026\tSpending\tTools\tDebit card\tRp25.000\tparkir mobil\tK17
07/12/2026\tSpending\tTools\tDebit card\tRp19.500\tbaterai (k17)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp1.500.000\tongkir material listplank rio (k17?)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp624.500\tthinner dan kuas + admin bank (k17)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp200.000\tlistrik proyek sbo? 05 des (k17)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp100.000\tbenerin alarm kunci avanza (k17)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp96.500\tkarung bekas 30 nov (k17)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp96.000\tkarung bekas 03 des (k17)\tK17
08/12/2026\tSpending\tTools\tDebit card\tRp92.000\tkarung bekas 25 nov (k17)\tK17
09/12/2026\tSpending\tTools\tDebit card\tRp50.000\tkonsumsi gorengan pekerja (k17)\tK17
"KET: K17 A
Count: 2"\tSelect\tSelect\tSelect\tSum: Rp283.500\tSelect\tCount: 2
07/12/2026\tSpending\tKeperluan Rumah Tangga\tDebit card\tRp203.000\tlistrik mes andakasa, bagi2 tagih servo? (k17)\tK17 A
07/12/2026\tSpending\tLaundry\tDebit card\tRp80.500\tlaundry (k17)\tK17 A`;

  const result = parseBulkExpenses(userTsv);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.skippedSummaryRows, 3); // 1 header + 2 KET group summary rows
  assert.equal(result.items.length, 17);

  const summary = computeUnifiedReport(result.items, sampleMetadata);
  assert.equal(summary.proyek.items.length, 15);
  assert.equal(summary.mes.items.length, 2);
  assert.equal(summary.totalProyek, 3661500);
  assert.equal(summary.totalMes, 283500);
  assert.equal(summary.totalPaidByFinance, 3945000);
  assert.equal(summary.proyek.items[0].ketCode, 'K17');
  assert.equal(summary.proyek.items[0].paymentMethod, 'Debit card');
  assert.equal(summary.mes.items[0].ketCode, 'K17 A');
});

test('parseBulkExpenses splits Indonesian Notion TSV into distinct KET reports, skips Jumlah rows, and avoids false nota refs', () => {
  const indoNotionTsv = `Date\tSpending/Income\tCategory\tPayment Method\tAmount\tMemo\tKET
"KET: K12
Jumlah: 3"\tPilih\tPilih\tPilih\tJumlah: Rp1.302.000\tPilih\tJumlah: 3
06/11/2026\tSpending\tTools\tDebit card\tRp920.000\tservis pompa andakasa tgl 16/10, tagihkan chris servo bagi 2? (k12)\tK12
06/11/2026\tSpending\tTools\tDebit card\tRp292.000\tpizza buat kasih pak wayan tetangga proyek cargo (k12)\tK12
06/11/2026\tSpending\tTools\tDebit card\tRp90.000\tkawat las (k12)\tK12
"KET: K13
Jumlah: 26"\tPilih\tPilih\tPilih\tJumlah: Rp8.054.000\tPilih\tJumlah: 26
06/11/2026\tSpending\tTools\tDebit card\tRp925.000\tjaring gedung 1 roll (k12??)\tK13
06/11/2026\tSpending\tTools\tDebit card\tRp208.000\tbensin avanza (k13)\tK13
06/11/2026\tSpending\tTools\tDebit card\tRp155.000\tnota bensin, makan lembur p budi (k12??)\tK13
06/11/2026\tSpending\tTools\tDebit card\tRp122.000\tbusa 1 lbr utk bersih2 (k12??)\tK13
06/11/2026\tSpending\tTools\tDebit card\tRp103.000\tlistrik proyek cargo, sbo? (k12??)\tK13
06/11/2026\tSpending\tKeperluan Rumah Tangga\tDebit card\tRp90.000\tair minum, sikat, dll (k13)\tK13
07/11/2026\tSpending\tTools\tDebit card\tRp990.000\tmesin bor 3 fungsi, kawat las, roll cat (k13)\tK13
07/11/2026\tSpending\tTools\tDebit card\tRp204.000\tlistrik mes andakasa (k13)\tK13
07/11/2026\tSpending\tTools\tDebit card\tRp104.000\tlistrik mes keboiwa (k13)\tK13
07/11/2026\tSpending\tTools\tDebit card\tRp56.500\tpel karet, spidol, stabilo (k13)\tK13
07/11/2026\tSpending\tTools\tDebit card\tRp50.000\tbeli rafia + gorengan 5rb (k12??)\tK13
07/11/2026\tSpending\tLaundry\tDebit card\tRp45.500\tlaundry (k13)\tK13
07/11/2026\tSpending\tTools\tDebit card\tRp5.000\thansaplast pekerja (k12??)\tK13
08/11/2026\tSpending\tTools\tDebit card\tRp1.567.500\tservis avanza; ganti oil, tune up, ganti coil dan busi (k13)\tK13
08/11/2026\tSpending\tTools\tDebit card\tRp100.000\tmata bor nitip p budi (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp750.000\tongkir karung goni mentari (k13)\tK13
09/11/2026\tSpending\tKeperluan Rumah Tangga\tDebit card\tRp301.500\tair minum, sabun cuci piring, dll (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp300.000\ttambahan uang doket pompa moly cor 5 nov crg (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp226.000\tbensin avanza (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp150.000\tdrum tong 1 pcs (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp126.000\tdex 5 liter utk molen (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp66.000\tstryrofoam 6lbr (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp28.000\tkirim dok nota ke amel (k13)\tK13
09/11/2026\tSpending\tTools\tDebit card\tRp20.000\tisi angin avanza (k13?)\tK13
10/11/2026\tSpending\tTools\tDebit card\tRp711.000\tgypsum, hollow serv me per (k13)\tK13
10/11/2026\tSpending\tTools\tDebit card\tRp650.000\tbor baterai, gunting besi, dll, serv me pe (k13)\tK13
"KET: K13 A & K14
Jumlah: 2"\tPilih\tPilih\tPilih\tJumlah: Rp1.891.500\tPilih\tJumlah: 2
10/11/2026\tSpending\tTools\tDebit card\tRp201.500\tlistrik proyek crg, sbo? (k13)\tK13 A & K14
11/11/2026\tSpending\tTools\tDebit card\tRp1.690.000\tbesi siku 70.70 2 ljr (k13)\tK13 A & K14
"KET: K13 A & K14 ME
Jumlah: 2"\tPilih\tPilih\tPilih\tJumlah: Rp685.000\tPilih\tJumlah: 2
14/11/2026\tSpending\tTools\tDebit card\tRp485.000\tkabel dan fitting lampu area tangga (k14 me)\tK13 A & K14 ME
15/11/2026\tSpending\tTools\tDebit card\tRp200.000\tmcb panel distribusi lantai 2 (k14 me)\tK13 A & K14 ME`;

  const result = parseBulkExpenses(indoNotionTsv);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.skippedSummaryRows, 5); // 1 header + 4 KET group summary rows
  assert.equal(result.items.length, 33);

  const notaBensinItem = result.items.find((i) => i.description.includes('nota bensin'));
  assert.ok(notaBensinItem);
  assert.equal(notaBensinItem.referenceNo, 'K13-03');

  const notaAmelItem = result.items.find((i) => i.description.includes('kirim dok nota ke amel'));
  assert.ok(notaAmelItem);
  assert.equal(notaAmelItem.referenceNo, 'K13-23');

  const k13AItem = result.items.find((i) => i.ketCode === 'K13 A & K14');
  assert.ok(k13AItem);
  assert.equal(k13AItem.referenceNo, 'K13A&K14-01');

  const summary = computeUnifiedReport(result.items, sampleMetadata);
  assert.equal(summary.groupingMode, 'ket');
  assert.deepEqual(
    summary.subReports.map((sub) => [sub.groupLabel, sub.items.length, sub.totalExpense]),
    [
      ['K12', 3, 1302000],
      ['K13', 26, 8054000],
      ['K13 A & K14', 2, 1891500],
      ['K13 A & K14 ME', 2, 685000],
    ]
  );
  assert.equal(summary.totalCombinedExpense, 11932500);
  assert.equal(summary.totalPaidByFinance, 11932500);
  assert.equal(summary.subReports[0].items[0].orderNo, 1);
  assert.equal(summary.subReports[1].items[0].orderNo, 1);

  const singleK12 = buildSingleSubReportSummary(summary, 'K12');
  assert.equal(singleK12.singleReportOnly, true);
  assert.equal(singleK12.subReports.length, 1);
  assert.equal(singleK12.totalCombinedExpense, 1302000);
  assert.equal(singleK12.totalPaidByFinance, 1302000);
  assert.ok(singleK12.metadata.documentTitle.includes('K12'));
});


import type { ExpenseItem, ReportMetadata } from '../types/report';

export const DEFAULT_METADATA: ReportMetadata = {
  projectName: 'Proyek Gudang Cargo Bali',\n  projectCode: 'CRG',
  mesLocation: 'Mes Karyawan Andakasa (K17 A)',
  periodLabel: '05 Desember – 09 Desember 2026',
  periodMode: 'auto',
  picName: 'Nickolas Gilbert',
  financeName: 'Bu Amel',
  openingBalance: 2000000,
  documentTitle: 'Laporan Pengeluaran Kas & Reimbursement Proyek & Di Luar Proyek',
};

export const SAMPLE_EXPENSES: ExpenseItem[] = [
  {
    id: 'seed-p1',
    date: '2026-12-01',
    referenceNo: 'NT-TB-0412',
    description: 'Pembelian Semen Portland 12 Sak (TB. Maju Jaya)',
    category: 'Material Proyek',
    amount: 864000,
    scope: 'proyek',
  },
  {
    id: 'seed-p2',
    date: '2026-12-03',
    referenceNo: 'KW-108/XII',
    description: 'Besi Beton 10mm & Kawat Bendrat (UD. Baja Lestari)',
    category: 'Material Proyek',
    amount: 1240000,
    scope: 'proyek',
  },
  {
    id: 'seed-p3',
    date: '2026-12-05',
    referenceNo: 'SPBU-7712',
    description: 'BBM Solar Mobil Pick-up Angkut Material',
    category: 'Transportasi & Logistik',
    amount: 250000,
    scope: 'proyek',
  },
  {
    id: 'seed-p4',
    date: '2026-12-08',
    referenceNo: 'NT-AL-019',
    description: 'Sewa Mesin Molen Cor & Perlengkapan Kerja (2 Hari)',
    category: 'Operasional Proyek',
    amount: 550000,
    scope: 'proyek',
  },
  {
    id: 'seed-m1',
    date: '2026-12-02',
    referenceNo: 'PLN-AND-0212',
    description: 'Pembayaran Token Listrik Mes Andakasa',
    category: 'Utilitas & Listrik',
    amount: 450000,
    scope: 'mes',
  },
  {
    id: 'seed-m2',
    date: '2026-12-04',
    referenceNo: 'NT-AIR-04',
    description: 'Isi Ulang Air Minum Galon Mes Andakasa (6 Galon)',
    category: 'Kebutuhan Harian Mes',
    amount: 120000,
    scope: 'mes',
  },
  {
    id: 'seed-m3',
    date: '2026-12-07',
    referenceNo: 'KW-GAS-07',
    description: 'Tabung Gas LPG 12kg & Perlengkapan Kebersihan Mes',
    category: 'Perlengkapan & Kebersihan Mes',
    amount: 285000,
    scope: 'mes',
  },
];

export const SAMPLE_PASTE_TEXT = `Date\tSpending/Income\tCategory\tPayment Method\tAmount\tMemo\tKET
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

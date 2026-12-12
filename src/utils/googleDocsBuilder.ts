import type { SubReportSummary, UnifiedReportSummary } from '../types/report';
import {
  formatRupiah,
  formatTanggalIndo,
  getPicFirstName,
  terbilangRupiah,
} from './expenseLogic';

export interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

export interface TextRunSpec {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  colorRgb?: RgbColor;
}

export interface TableCellSpec {
  text: string;
  bold?: boolean;
  italic?: boolean;
  fontSize?: number;
  colorRgb?: RgbColor;
  bgRgb?: RgbColor;
  alignment?: 'START' | 'CENTER' | 'END';
  contentAlignment?: 'TOP' | 'MIDDLE' | 'BOTTOM';
  fontFamily?: string;
}

export type DocBlock =
  | { type: 'pageBreak' }
  | {
      type: 'paragraph';
      text: string;
      runs?: TextRunSpec[];
      bold?: boolean;
      italic?: boolean;
      fontSize?: number;
      colorRgb?: RgbColor;
      alignment?: 'START' | 'CENTER' | 'END';
      spaceAbove?: number;
      spaceBelow?: number;
      fontFamily?: string;
    }
  | {
      type: 'table';
      rows: TableCellSpec[][];
      colWidthsPt: number[];
      minRowHeightsPt?: (number | null)[];
      borderStyle: 'grid' | 'signature' | 'receiptBox';
    };

const COLOR_NAVY: RgbColor = { red: 0.059, green: 0.298, blue: 0.506 }; // #0F4C81
const COLOR_SLATE_DARK: RgbColor = { red: 0.059, green: 0.09, blue: 0.165 }; // #0F172A
const COLOR_SLATE_MUTED: RgbColor = { red: 0.392, green: 0.455, blue: 0.545 }; // #64748B
const COLOR_WHITE: RgbColor = { red: 1, green: 1, blue: 1 };
const COLOR_BG_LIGHT: RgbColor = { red: 0.945, green: 0.961, blue: 0.976 }; // #F1F5F9
const COLOR_BG_SUBTLE: RgbColor = { red: 0.973, green: 0.98, blue: 0.988 }; // #F8FAFC
const COLOR_BG_HIGHLIGHT: RgbColor = { red: 0.922, green: 0.957, blue: 0.988 }; // #EBF4FC
const COLOR_BORDER: RgbColor = { red: 0.796, green: 0.835, blue: 0.882 }; // #CBD5E1
const COLOR_BORDER_BOX: RgbColor = { red: 0.392, green: 0.455, blue: 0.545 }; // #64748B

const FONT_BODY = 'Arial';
const FONT_MONO = 'Roboto Mono';

function buildSignatureTable(
  picName: string,
  financeName: string
): DocBlock {
  return {
    type: 'table',
    colWidthsPt: [252, 253],
    minRowHeightsPt: [null, 58, null],
    borderStyle: 'signature',
    rows: [
      [
        { text: 'Dibuat Oleh,', bold: true, fontSize: 9.5, alignment: 'CENTER', colorRgb: COLOR_SLATE_DARK },
        { text: 'Diperiksa & Dibayarkan Oleh,', bold: true, fontSize: 9.5, alignment: 'CENTER', colorRgb: COLOR_SLATE_DARK },
      ],
      [
        { text: '', alignment: 'CENTER' },
        { text: '', alignment: 'CENTER' },
      ],
      [
        {
          text: `${picName}\nPIC / Pelapor`,
          bold: true,
          fontSize: 9,
          alignment: 'CENTER',
          colorRgb: COLOR_SLATE_DARK,
        },
        {
          text: `${financeName}\nFinance`,
          bold: true,
          fontSize: 9,
          alignment: 'CENTER',
          colorRgb: COLOR_SLATE_DARK,
        },
      ],
    ],
  };
}

function appendSubReportBlocks(
  blocks: DocBlock[],
  sub: SubReportSummary,
  summary: UnifiedReportSummary
) {
  const { metadata } = summary;
  const isKetMode = summary.groupingMode === 'ket';
  const showImprestRows = isKetMode || sub.scope === 'proyek';
  const totalFormatted = formatRupiah(sub.totalExpense);
  const reimburseFormatted = formatRupiah(sub.reimbursementAmount);

  // Halaman 1 Sub-Laporan: Judul Dokumen
  blocks.push({
    type: 'paragraph',
    text: sub.title,
    bold: true,
    fontSize: 14,
    colorRgb: COLOR_NAVY,
    alignment: 'CENTER',
    spaceAbove: 0,
    spaceBelow: 4,
  });
  blocks.push({
    type: 'paragraph',
    text: sub.subtitle,
    bold: true,
    fontSize: 9.5,
    colorRgb: COLOR_SLATE_MUTED,
    alignment: 'CENTER',
    spaceAbove: 0,
    spaceBelow: 10,
  });

  const openingFormatted = formatRupiah(sub.openingBalance);
  const openingStatusText =
    sub.openingBalance === 0
      ? 'Rp 0 (Nol Rupiah) — Seluruh pengeluaran di-reimburse penuh ke kantor'
      : `${openingFormatted} — Sistem Dana Tetap (pembayaran kantor tetap sebesar total pengeluaran agar saldo kas periode selanjutnya tetap ${openingFormatted})`;

  const infoRows: TableCellSpec[][] = [];
  if (isKetMode) {
    infoRows.push(
      [
        { text: 'Nama Proyek', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: metadata.projectName, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
      ],
      [
        { text: sub.entityLabel, bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: sub.entityValue, bold: true, fontSize: 9.5, colorRgb: COLOR_NAVY },
      ]
    );
  } else if (sub.scope === 'proyek') {
    infoRows.push([
      { text: sub.entityLabel, bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
      { text: sub.entityValue, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
    ]);
  }
  infoRows.push(
    [
      { text: 'Periode Laporan', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
      { text: sub.periodLabel || metadata.periodLabel, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
    ],
    [
      { text: 'Penanggung Jawab (PIC)', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
      { text: metadata.picName, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
    ],
    [
      { text: 'Status Saldo Awal Kas', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
      {
        text: openingStatusText,
        bold: true,
        fontSize: 9.5,
        colorRgb: COLOR_NAVY,
      },
    ]
  );

  // Informasi Proyek / KET & Status Saldo Awal
  blocks.push({
    type: 'table',
    colWidthsPt: [145, 360],
    borderStyle: 'grid',
    rows: infoRows,
  });

  blocks.push({
    type: 'paragraph',
    text: 'Rincian Pengeluaran Kas (Diurutkan Secara Kronologis)',
    bold: true,
    fontSize: 10.5,
    colorRgb: COLOR_SLATE_DARK,
    alignment: 'START',
    spaceAbove: 10,
    spaceBelow: 4,
  });

  // Tabel Rekapitulasi Pengeluaran Lengkap (6 Kolom Wajib)
  const expenseRows: TableCellSpec[][] = [
    [
      { text: 'No', bold: true, fontSize: 9, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'CENTER' },
      { text: 'Tanggal', bold: true, fontSize: 9, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'CENTER' },
      { text: 'Nomor Nota/Referensi', bold: true, fontSize: 9, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'START' },
      { text: 'Keterangan Pengeluaran', bold: true, fontSize: 9, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'START' },
      { text: 'Kategori', bold: true, fontSize: 9, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'START' },
      { text: 'Jumlah (Rp)', bold: true, fontSize: 9, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'END' },
    ],
  ];

  if (sub.items.length === 0) {
    expenseRows.push([
      { text: '-', fontSize: 9, alignment: 'CENTER', colorRgb: COLOR_SLATE_MUTED },
      { text: '-', fontSize: 9, alignment: 'CENTER', colorRgb: COLOR_SLATE_MUTED },
      { text: '-', fontSize: 9, alignment: 'START', colorRgb: COLOR_SLATE_MUTED },
      { text: 'Belum ada transaksi pengeluaran pada kategori ini.', italic: true, fontSize: 9, colorRgb: COLOR_SLATE_MUTED },
      { text: '-', fontSize: 9, alignment: 'START', colorRgb: COLOR_SLATE_MUTED },
      { text: 'Rp 0', fontSize: 9, alignment: 'END', fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_MUTED },
    ]);
  } else {
    sub.items.forEach((item, idx) => {
      const rowBg = idx % 2 === 1 ? COLOR_BG_SUBTLE : undefined;
      expenseRows.push([
        {
          text: String(item.orderNo),
          fontSize: 9,
          alignment: 'CENTER',
          bgRgb: rowBg,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_SLATE_DARK,
        },
        {
          text: formatTanggalIndo(item.date),
          fontSize: 9,
          alignment: 'CENTER',
          bgRgb: rowBg,
          colorRgb: COLOR_SLATE_DARK,
        },
        {
          text: item.referenceNo,
          fontSize: 8.5,
          alignment: 'START',
          bgRgb: rowBg,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_SLATE_DARK,
        },
        {
          text: item.description,
          fontSize: 9,
          alignment: 'START',
          bgRgb: rowBg,
          colorRgb: COLOR_SLATE_DARK,
        },
        {
          text: item.category,
          fontSize: 8.5,
          alignment: 'START',
          bgRgb: rowBg,
          colorRgb: COLOR_SLATE_MUTED,
        },
        {
          text: formatRupiah(item.amount),
          fontSize: 9,
          alignment: 'END',
          bgRgb: rowBg,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_SLATE_DARK,
        },
      ]);
    });
  }

  // Baris Ringkasan di bagian bawah tabel (kolom 1-5 teks ringkasan, kolom 6 nominal)
  const totalRowLabel = isKetMode
    ? `Total Pengeluaran ${sub.groupLabel}`
    : sub.scope === 'proyek'
      ? 'Total Pengeluaran Proyek'
      : 'Total Pengeluaran Di Luar Proyek';

  if (showImprestRows) {
    expenseRows.push([
      { text: '', bgRgb: COLOR_BG_LIGHT },
      { text: '', bgRgb: COLOR_BG_LIGHT },
      { text: '', bgRgb: COLOR_BG_LIGHT },
      { text: 'Saldo Awal Kas', bold: true, fontSize: 9, bgRgb: COLOR_BG_LIGHT, alignment: 'END', colorRgb: COLOR_SLATE_DARK },
      { text: 'Kas Awal', fontSize: 8.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_MUTED },
      { text: openingFormatted, bold: true, fontSize: 9, bgRgb: COLOR_BG_LIGHT, alignment: 'END', fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
    ]);
  }

  expenseRows.push([
    { text: '', bgRgb: COLOR_BG_LIGHT },
    { text: '', bgRgb: COLOR_BG_LIGHT },
    { text: '', bgRgb: COLOR_BG_LIGHT },
    { text: totalRowLabel, bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, alignment: 'END', colorRgb: COLOR_SLATE_DARK },
    { text: `${sub.items.length} Item`, fontSize: 8.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_MUTED },
    { text: totalFormatted, bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, alignment: 'END', fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
  ]);

  expenseRows.push([
    { text: '', bgRgb: COLOR_BG_HIGHLIGHT },
    { text: '', bgRgb: COLOR_BG_HIGHLIGHT },
    { text: '', bgRgb: COLOR_BG_HIGHLIGHT },
    {
      text: 'Total Dana yang Di-reimburse ke Kantor',
      bold: true,
      fontSize: 9.5,
      bgRgb: COLOR_BG_HIGHLIGHT,
      alignment: 'END',
      colorRgb: COLOR_NAVY,
    },
    { text: 'Reimburse', bold: true, fontSize: 8.5, bgRgb: COLOR_BG_HIGHLIGHT, colorRgb: COLOR_NAVY },
    {
      text: reimburseFormatted,
      bold: true,
      fontSize: 10,
      bgRgb: COLOR_BG_HIGHLIGHT,
      alignment: 'END',
      fontFamily: FONT_MONO,
      colorRgb: COLOR_NAVY,
    },
  ]);

  if (showImprestRows) {
    expenseRows.push([
      { text: '', bgRgb: COLOR_BG_LIGHT },
      { text: '', bgRgb: COLOR_BG_LIGHT },
      { text: '', bgRgb: COLOR_BG_LIGHT },
      {
        text: 'Saldo Kas Periode Selanjutnya (Setelah Reimburse)',
        bold: true,
        fontSize: 9,
        bgRgb: COLOR_BG_LIGHT,
        alignment: 'END',
        colorRgb: COLOR_SLATE_DARK,
      },
      { text: 'Dana Tetap', fontSize: 8.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_MUTED },
      {
        text: openingFormatted,
        bold: true,
        fontSize: 9,
        bgRgb: COLOR_BG_LIGHT,
        alignment: 'END',
        fontFamily: FONT_MONO,
        colorRgb: COLOR_SLATE_DARK,
      },
    ]);
  }

  blocks.push({
    type: 'table',
    colWidthsPt: [28, 66, 78, 168, 75, 90],
    borderStyle: 'grid',
    rows: expenseRows,
  });

  // Bagian Khusus Penegasan Reimburse & Saldo Tetap
  if (!isKetMode && sub.scope === 'mes') {
    const mesTerbilangText = `(${terbilangRupiah(sub.reimbursementAmount)})`;
    const mesRuns: TextRunSpec[] = [
      { text: 'Dana yang dibayarkan kantor sebesar ', bold: true },
      { text: reimburseFormatted, bold: true, underline: true },
      { text: ' ', bold: true },
      { text: mesTerbilangText, bold: false, italic: true },
      { text: '.', bold: true },
    ];
    blocks.push({
      type: 'paragraph',
      text: mesRuns.map((r) => r.text).join(''),
      runs: mesRuns,
      bold: true,
      fontSize: 9.5,
      colorRgb: COLOR_NAVY,
      alignment: 'START',
      spaceAbove: 10,
      spaceBelow: 14,
    });
  } else {
    const subTerbilangText = `(${terbilangRupiah(sub.reimbursementAmount)})`;
    const leadText = isKetMode
      ? `Total Uang yang Harus Di-reimburse ke Kantor (${sub.groupLabel}) adalah `
      : 'Total Uang yang Harus Di-reimburse ke Kantor adalah ';
    const subRuns: TextRunSpec[] =
      sub.openingBalance === 0
        ? [
            { text: leadText, bold: true },
            { text: reimburseFormatted, bold: true, underline: true },
            { text: ' ', bold: true },
            { text: subTerbilangText, bold: false, italic: true },
            { text: '.', bold: true },
          ]
        : [
            { text: leadText, bold: true },
            { text: reimburseFormatted, bold: true, underline: true },
            { text: ' ', bold: true },
            { text: subTerbilangText, bold: false, italic: true },
            { text: `, agar saldo kas untuk periode selanjutnya tetap ${openingFormatted}.`, bold: true },
          ];

    blocks.push({
      type: 'paragraph',
      text: subRuns.map((r) => r.text).join(''),
      runs: subRuns,
      bold: true,
      fontSize: 9.5,
      colorRgb: COLOR_NAVY,
      alignment: 'START',
      spaceAbove: 10,
      spaceBelow: 14,
    });
  }

  // Kolom Tanda Tangan di bagian bawah Halaman 1 (PIC & Bu Amel)
  blocks.push(
    buildSignatureTable(metadata.picName, metadata.financeName)
  );

  // Halaman Selanjutnya: LAMPIRAN BUKTI FOTO NOTA & KWITANSI (maks 2 kotak per halaman)
  if (sub.attachmentPages.length > 0) {
    const attachmentScopeTitle = isKetMode
      ? sub.groupLabel
      : sub.scope === 'proyek'
        ? 'KEPERLUAN PROYEK'
        : 'KEPERLUAN MES';

    sub.attachmentPages.forEach((pageItems, pageIdx) => {
      blocks.push({ type: 'pageBreak' });
      blocks.push({
        type: 'paragraph',
        text: `LAMPIRAN BUKTI FOTO NOTA & KWITANSI — ${attachmentScopeTitle}${
          sub.attachmentPages.length > 1
            ? ` (Hal. ${pageIdx + 1}/${sub.attachmentPages.length})`
            : ''
        }`,
        bold: true,
        fontSize: 12,
        colorRgb: COLOR_NAVY,
        alignment: 'CENTER',
        spaceAbove: 0,
        spaceBelow: 10,
      });

      pageItems.forEach((item) => {
        const caption = `${item.orderNo} - ${formatTanggalIndo(item.date)} - ${item.description} - ${formatRupiah(item.amount)}`;
        blocks.push({
          type: 'table',
          colWidthsPt: [505],
          minRowHeightsPt: [275, 28],
          borderStyle: 'receiptBox',
          rows: [
            [
              {
                text: item.receiptImage
                  ? `[Tempel / Sisipkan Foto Nota di Sini — File: ${item.receiptFileName ?? 'nota.jpg'}]`
                  : '[Tempel / Sisipkan Foto Nota di Sini]',
                italic: true,
                fontSize: 10,
                colorRgb: COLOR_SLATE_MUTED,
                alignment: 'CENTER',
                contentAlignment: 'MIDDLE',
              },
            ],
            [
              {
                text: caption,
                bold: true,
                fontSize: 9.5,
                colorRgb: COLOR_SLATE_DARK,
                bgRgb: COLOR_BG_LIGHT,
                alignment: 'CENTER',
                contentAlignment: 'MIDDLE',
              },
            ],
          ],
        });
        blocks.push({
          type: 'paragraph',
          text: `Ref Nota: ${item.referenceNo} · Kategori: ${item.category}`,
          fontSize: 8.5,
          colorRgb: COLOR_SLATE_MUTED,
          alignment: 'CENTER',
          spaceAbove: 3,
          spaceBelow: 12,
        });
      });
    });
  }
}

function buildKetAffirmationRuns(summary: UnifiedReportSummary): TextRunSpec[] {
  const { metadata, subReports } = summary;
  const totalTerbilang = `(${terbilangRupiah(summary.totalPaidByFinance)})`;
  const runs: TextRunSpec[] = [
    {
      text:
        summary.openingBalance === 0
          ? `Total Pembayaran & Reimbursement Kantor: Dengan Saldo Awal Kas sebesar Rp 0 (Nol Rupiah), Total Uang yang Harus Di-reimburse ke Kantor dan dibayarkan oleh ${metadata.financeName} untuk `
          : `Total Pembayaran & Reimbursement Kantor (Sistem Dana Tetap): Dengan Saldo Awal Kas sebesar ${formatRupiah(summary.openingBalance)}, nominal yang dibayarkan oleh ${metadata.financeName} untuk `,
      bold: true,
    },
  ];

  subReports.forEach((sub, idx) => {
    if (idx > 0) {
      runs.push({
        text: idx === subReports.length - 1 ? ', serta ' : ', ',
        bold: true,
      });
    }
    runs.push({
      text: `${sub.groupLabel} (${formatRupiah(sub.totalExpense)}) `,
      bold: true,
    });
    runs.push({
      text: `(${terbilangRupiah(sub.totalExpense)})`,
      bold: false,
      italic: true,
    });
  });

  runs.push({
    text: summary.openingBalance === 0 ? ' adalah sebesar ' : ' tetap sebesar ',
    bold: true,
  });
  runs.push({
    text: formatRupiah(summary.totalPaidByFinance),
    bold: true,
    underline: true,
  });
  runs.push({ text: ' ', bold: true });
  runs.push({ text: totalTerbilang, bold: false, italic: true });
  runs.push({
    text:
      summary.openingBalance === 0
        ? '.'
        : `, agar saldo kas untuk periode selanjutnya tetap terjaga sebesar ${formatRupiah(summary.nextPeriodBalance)}.`,
    bold: true,
  });

  return runs;
}

export function buildDocumentPlan(summary: UnifiedReportSummary): DocBlock[] {
  const blocks: DocBlock[] = [];
  const { metadata, subReports } = summary;

  // Ekspor 1 Laporan Tunggal (misalnya khusus K12 atau K13 saja)
  if (summary.singleReportOnly && subReports.length === 1) {
    appendSubReportBlocks(blocks, subReports[0], summary);
    return blocks;
  }

  const picFirstName = getPicFirstName(metadata.picName);
  const isKetMode = summary.groupingMode === 'ket';

  // =========================================================================
  // HALAMAN 1 UTAMA: REKAP LAPORAN TOTAL (DIBAYARKAN OLEH BU AMEL - FINANCE)
  // =========================================================================
  blocks.push({
    type: 'paragraph',
    text: 'REKAP LAPORAN TOTAL PENGELUARAN KAS',
    bold: true,
    fontSize: 15,
    colorRgb: COLOR_NAVY,
    alignment: 'CENTER',
    spaceAbove: 0,
    spaceBelow: 3,
  });
  blocks.push({
    type: 'paragraph',
    text: isKetMode
      ? `Rekapitulasi Gabungan Per Kode Keterangan (KET) — ${subReports.length} Laporan — Pembayaran oleh ${picFirstName}`
      : `Rekapitulasi Gabungan Keperluan Proyek & Keperluan Di Luar Proyek — Pembayaran oleh ${picFirstName}`,
    bold: true,
    fontSize: 10,
    colorRgb: COLOR_SLATE_MUTED,
    alignment: 'CENTER',
    spaceAbove: 0,
    spaceBelow: 12,
  });

  // Informasi Umum Dokumen
  blocks.push({
    type: 'table',
    colWidthsPt: [165, 340],
    borderStyle: 'grid',
    rows: [
      [
        { text: 'Nama Proyek', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: metadata.projectName, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
      ],
      [
        { text: 'Periode Laporan', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: metadata.periodLabel, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
      ],
      [
        { text: 'Penanggung Jawab (PIC)', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: metadata.picName, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
      ],
      [
        { text: 'Dibayarkan Oleh (Finance)', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: metadata.financeName, bold: true, fontSize: 9.5, colorRgb: COLOR_NAVY },
      ],
      [
        { text: 'Status Saldo Awal Kas', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        {
          text:
            summary.openingBalance === 0
              ? 'Rp 0 (Nol Rupiah)'
              : `${formatRupiah(summary.openingBalance)} (Dana Tetap — saldo periode selanjutnya tetap sama)`,
          bold: true,
          fontSize: 9.5,
          colorRgb: COLOR_NAVY,
        },
      ],
    ],
  });

  blocks.push({
    type: 'paragraph',
    text: isKetMode
      ? `Ringkasan Rekapitulasi ${subReports.length} Laporan (Berdasarkan KET)`
      : 'Ringkasan Rekapitulasi 3-in-1 (Proyek & Non-Proyek / Mes)',
    bold: true,
    fontSize: 11,
    colorRgb: COLOR_SLATE_DARK,
    alignment: 'START',
    spaceAbove: 14,
    spaceBelow: 6,
  });

  const subReportSummaryRows: TableCellSpec[][] = isKetMode
    ? subReports.map((sub, idx) => {
        const bg = idx % 2 === 1 ? COLOR_BG_SUBTLE : undefined;
        return [
          { text: String(idx + 1), fontSize: 9.5, alignment: 'CENTER', fontFamily: FONT_MONO, bgRgb: bg, colorRgb: COLOR_SLATE_DARK },
          { text: `Laporan ${sub.groupLabel}`, bold: true, fontSize: 9.5, bgRgb: bg, colorRgb: COLOR_SLATE_DARK },
          { text: `${metadata.projectName} · ${sub.periodLabel}`, fontSize: 9, bgRgb: bg, colorRgb: COLOR_SLATE_MUTED },
          { text: `${sub.items.length}`, fontSize: 9.5, alignment: 'CENTER', fontFamily: FONT_MONO, bgRgb: bg, colorRgb: COLOR_SLATE_DARK },
          { text: formatRupiah(sub.totalExpense), bold: true, fontSize: 9.5, alignment: 'END', fontFamily: FONT_MONO, bgRgb: bg, colorRgb: COLOR_SLATE_DARK },
        ];
      })
    : [
        [
          { text: '1', fontSize: 9.5, alignment: 'CENTER', fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
          { text: 'Laporan Pengeluaran Proyek', bold: true, fontSize: 9.5, colorRgb: COLOR_SLATE_DARK },
          { text: metadata.projectName, fontSize: 9, colorRgb: COLOR_SLATE_MUTED },
          { text: `${summary.proyek.items.length}`, fontSize: 9.5, alignment: 'CENTER', fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
          { text: formatRupiah(summary.totalProyek), bold: true, fontSize: 9.5, alignment: 'END', fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
        ],
        [
          { text: '2', fontSize: 9.5, alignment: 'CENTER', fontFamily: FONT_MONO, bgRgb: COLOR_BG_SUBTLE, colorRgb: COLOR_SLATE_DARK },
          { text: 'Laporan Pengeluaran Mes (Di Luar Proyek)', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_SUBTLE, colorRgb: COLOR_SLATE_DARK },
          { text: metadata.mesLocation, fontSize: 9, bgRgb: COLOR_BG_SUBTLE, colorRgb: COLOR_SLATE_MUTED },
          { text: `${summary.mes.items.length}`, fontSize: 9.5, alignment: 'CENTER', bgRgb: COLOR_BG_SUBTLE, fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
          { text: formatRupiah(summary.totalMes), bold: true, fontSize: 9.5, alignment: 'END', bgRgb: COLOR_BG_SUBTLE, fontFamily: FONT_MONO, colorRgb: COLOR_SLATE_DARK },
        ],
      ];

  // Tabel Rekapitulasi + Total Dibayarkan Bu Amel
  blocks.push({
    type: 'table',
    colWidthsPt: [32, 165, 138, 60, 110],
    borderStyle: 'grid',
    rows: [
      [
        { text: 'No', bold: true, fontSize: 9.5, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'CENTER' },
        { text: 'Jenis Laporan / Kegunaan', bold: true, fontSize: 9.5, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'START' },
        { text: 'Keterangan Ruang Lingkup', bold: true, fontSize: 9.5, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'START' },
        { text: 'Jml Nota', bold: true, fontSize: 9.5, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'CENTER' },
        { text: 'Total Nominal (Rp)', bold: true, fontSize: 9.5, colorRgb: COLOR_WHITE, bgRgb: COLOR_NAVY, alignment: 'END' },
      ],
      ...subReportSummaryRows,
      [
        { text: '', bgRgb: COLOR_BG_LIGHT },
        { text: 'Saldo Awal Kas', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        {
          text:
            summary.openingBalance === 0
              ? 'Saldo Kas Awal: Rp 0'
              : 'Dana kas dipegang PIC (dijaga tetap setiap periode)',
          fontSize: 9,
          bgRgb: COLOR_BG_LIGHT,
          colorRgb: COLOR_SLATE_MUTED,
        },
        { text: '-', fontSize: 9.5, alignment: 'CENTER', bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_MUTED },
        {
          text: formatRupiah(summary.openingBalance),
          bold: true,
          fontSize: 9.5,
          alignment: 'END',
          bgRgb: COLOR_BG_LIGHT,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_SLATE_DARK,
        },
      ],
      [
        { text: '', bgRgb: COLOR_BG_HIGHLIGHT },
        {
          text: `Total Dibayarkan ${metadata.financeName}`,
          bold: true,
          fontSize: 10,
          bgRgb: COLOR_BG_HIGHLIGHT,
          colorRgb: COLOR_NAVY,
        },
        {
          text: isKetMode
            ? `Total Pengeluaran ${subReports.length} Laporan KET (Di-reimburse Penuh Kantor)`
            : 'Total Pengeluaran Proyek + Mes (Di-reimburse Penuh Kantor)',
          bold: true,
          fontSize: 9,
          bgRgb: COLOR_BG_HIGHLIGHT,
          colorRgb: COLOR_NAVY,
        },
        {
          text: `${summary.totalAttachmentBoxes}`,
          bold: true,
          fontSize: 9.5,
          alignment: 'CENTER',
          bgRgb: COLOR_BG_HIGHLIGHT,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_NAVY,
        },
        {
          text: formatRupiah(summary.totalPaidByFinance),
          bold: true,
          fontSize: 10.5,
          alignment: 'END',
          bgRgb: COLOR_BG_HIGHLIGHT,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_NAVY,
        },
      ],
      [
        { text: '', bgRgb: COLOR_BG_LIGHT },
        { text: 'Saldo Kas Periode Selanjutnya', bold: true, fontSize: 9.5, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_DARK },
        { text: 'Setelah pembayaran reimburse dari kantor diterima', fontSize: 9, bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_MUTED },
        { text: '-', fontSize: 9.5, alignment: 'CENTER', bgRgb: COLOR_BG_LIGHT, colorRgb: COLOR_SLATE_MUTED },
        {
          text: formatRupiah(summary.nextPeriodBalance),
          bold: true,
          fontSize: 9.5,
          alignment: 'END',
          bgRgb: COLOR_BG_LIGHT,
          fontFamily: FONT_MONO,
          colorRgb: COLOR_SLATE_DARK,
        },
      ],
    ],
  });

  const proyekTerbilang = `(${terbilangRupiah(summary.totalProyek)})`;
  const mesTerbilang = `(${terbilangRupiah(summary.totalMes)})`;
  const totalTerbilang = `(${terbilangRupiah(summary.totalPaidByFinance)})`;

  const affirmationRuns: TextRunSpec[] = isKetMode
    ? buildKetAffirmationRuns(summary)
    : summary.openingBalance === 0
      ? [
          {
            text: `Total Pembayaran & Reimbursement Kantor: Dengan Saldo Awal Kas sebesar Rp 0 (Nol Rupiah), Total Uang yang Harus Di-reimburse ke Kantor dan dibayarkan oleh ${metadata.financeName} untuk keperluan proyek (${formatRupiah(summary.totalProyek)}) `,
            bold: true,
          },
          { text: proyekTerbilang, bold: false, italic: true },
          {
            text: ` serta keperluan mes / di luar proyek (${formatRupiah(summary.totalMes)}) `,
            bold: true,
          },
          { text: mesTerbilang, bold: false, italic: true },
          {
            text: ` adalah sebesar `,
            bold: true,
          },
          {
            text: formatRupiah(summary.totalPaidByFinance),
            bold: true,
            underline: true,
          },
          { text: ` `, bold: true },
          { text: totalTerbilang, bold: false, italic: true },
          { text: '.', bold: true },
        ]
      : [
          {
            text: `Total Pembayaran & Reimbursement Kantor (Sistem Dana Tetap): Dengan Saldo Awal Kas sebesar ${formatRupiah(summary.openingBalance)}, nominal yang dibayarkan oleh ${metadata.financeName} untuk keperluan proyek (${formatRupiah(summary.totalProyek)}) `,
            bold: true,
          },
          { text: proyekTerbilang, bold: false, italic: true },
          {
            text: ` serta keperluan mes / di luar proyek (${formatRupiah(summary.totalMes)}) `,
            bold: true,
          },
          { text: mesTerbilang, bold: false, italic: true },
          {
            text: ` tetap sebesar `,
            bold: true,
          },
          {
            text: formatRupiah(summary.totalPaidByFinance),
            bold: true,
            underline: true,
          },
          { text: ` `, bold: true },
          { text: totalTerbilang, bold: false, italic: true },
          {
            text: `, agar saldo kas untuk periode selanjutnya tetap terjaga sebesar ${formatRupiah(summary.nextPeriodBalance)}.`,
            bold: true,
          },
        ];

  blocks.push({
    type: 'paragraph',
    text: affirmationRuns.map((r) => r.text).join(''),
    runs: affirmationRuns,
    bold: true,
    fontSize: 9.5,
    colorRgb: COLOR_NAVY,
    alignment: 'START',
    spaceAbove: 12,
    spaceBelow: 16,
  });

  blocks.push(
    buildSignatureTable(metadata.picName, metadata.financeName)
  );

  // =========================================================================
  // SUB-LAPORAN + LAMPIRAN NOTA
  // =========================================================================
  subReports.forEach((sub) => {
    blocks.push({ type: 'pageBreak' });
    appendSubReportBlocks(blocks, sub, summary);
  });

  return blocks;
}

// ============================================================================
// Google Docs REST API v1 Executor
// ============================================================================

interface DocsParagraphElement {
  startIndex?: number;
  endIndex?: number;
  textRun?: { content?: string };
  pageBreak?: Record<string, unknown>;
}

interface DocsStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: {
    elements?: DocsParagraphElement[];
  };
  table?: {
    rows?: number;
    columns?: number;
    tableRows?: Array<{
      tableCells?: Array<{
        startIndex?: number;
        endIndex?: number;
        content?: DocsStructuralElement[];
      }>;
    }>;
  };
}

interface DocsDocumentResponse {
  documentId: string;
  title: string;
  body?: {
    content?: DocsStructuralElement[];
  };
}

function makeBorder(color: RgbColor, widthPt: number) {
  return {
    color: { color: { rgbColor: color } },
    width: { magnitude: widthPt, unit: 'PT' },
    dashStyle: 'SOLID',
  };
}

function makeInvisibleBorder() {
  return {
    color: { color: { rgbColor: COLOR_WHITE } },
    width: { magnitude: 0, unit: 'PT' },
    dashStyle: 'SOLID',
  };
}

export async function createGoogleDocsReport(
  summary: UnifiedReportSummary,
  accessToken: string,
  onProgress?: (stepMessage: string) => void
): Promise<{ documentId: string; documentUrl: string; title: string }> {
  const blocks = buildDocumentPlan(summary);
  const title =
    summary.metadata.documentTitle.trim() ||
    `Laporan Pengeluaran Kas Proyek & Mes (${summary.metadata.periodLabel})`;

  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  // 1. Create empty document
  onProgress?.('Membuat dokumen Google Docs baru...');
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title }),
  });
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat Google Docs (${createRes.status}): ${errText}`);
  }
  const createdDoc = (await createRes.json()) as DocsDocumentResponse;
  const documentId = createdDoc.documentId;

  // 2. Insert document skeleton (page margins + paragraphs + pageBreaks + empty tables)
  onProgress?.(
    summary.singleReportOnly && summary.subReports.length === 1
      ? `Menyusun laporan ${summary.subReports[0].groupLabel} & lampiran nota...`
      : summary.groupingMode === 'ket'
        ? `Menyusun struktur ${summary.subReports.length} laporan KET (Rekap Total & Lampiran)...`
        : 'Menyusun struktur 3-in-1 (Rekap Total, Proyek, Mes & Lampiran)...'
  );
  const skeletonRequests: Record<string, unknown>[] = [
    {
      updateDocumentStyle: {
        documentStyle: {
          pageSize: {
            width: { magnitude: 595.28, unit: 'PT' },
            height: { magnitude: 841.89, unit: 'PT' },
          },
          marginTop: { magnitude: 42, unit: 'PT' },
          marginBottom: { magnitude: 42, unit: 'PT' },
          marginLeft: { magnitude: 45, unit: 'PT' },
          marginRight: { magnitude: 45, unit: 'PT' },
        },
        fields: 'pageSize,marginTop,marginBottom,marginLeft,marginRight',
      },
    },
  ];

  for (const block of blocks) {
    if (block.type === 'pageBreak') {
      skeletonRequests.push({
        insertPageBreak: {
          endOfSegmentLocation: { segmentId: '' },
        },
      });
    } else if (block.type === 'paragraph') {
      skeletonRequests.push({
        insertText: {
          text: `${block.text}\n`,
          endOfSegmentLocation: { segmentId: '' },
        },
      });
    } else if (block.type === 'table') {
      skeletonRequests.push({
        insertTable: {
          rows: block.rows.length,
          columns: block.colWidthsPt.length,
          endOfSegmentLocation: { segmentId: '' },
        },
      });
    }
  }

  const skelRes = await fetch(
    `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ requests: skeletonRequests }),
    }
  );
  if (!skelRes.ok) {
    const errText = await skelRes.text();
    throw new Error(`Gagal menyusun kerangka dokumen (${skelRes.status}): ${errText}`);
  }

  // 3. Read back document to get exact indices of all paragraphs & tables
  onProgress?.('Mengisi tabel rincian transaksi & kotak lampiran nota...');
  const getRes1 = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!getRes1.ok) {
    throw new Error(`Gagal membaca struktur dokumen (${getRes1.status})`);
  }
  const doc1 = (await getRes1.json()) as DocsDocumentResponse;
  const bodyContent1 = doc1.body?.content ?? [];

  const paragraphBlocks = blocks.filter(
    (b): b is Extract<DocBlock, { type: 'paragraph' }> => b.type === 'paragraph'
  );
  const tableBlocks = blocks.filter(
    (b): b is Extract<DocBlock, { type: 'table' }> => b.type === 'table'
  );

  const nonEmptyParagraphEls = bodyContent1.filter((el) => {
    if (!el.paragraph?.elements) return false;
    const text = el.paragraph.elements
      .map((pe) => pe.textRun?.content ?? '')
      .join('')
      .replace(/\n/g, '')
      .trim();
    return text.length > 0;
  });

  const tableEls = bodyContent1.filter((el) => Boolean(el.table));

  const phase2Requests: Record<string, unknown>[] = [];

  // Style top-level paragraphs
  paragraphBlocks.forEach((pBlock, idx) => {
    const el = nonEmptyParagraphEls[idx];
    if (!el?.paragraph || el.startIndex === undefined || el.endIndex === undefined) return;

    phase2Requests.push({
      updateParagraphStyle: {
        range: { startIndex: el.startIndex, endIndex: el.endIndex },
        paragraphStyle: {
          alignment: pBlock.alignment ?? 'START',
          spaceAbove: { magnitude: pBlock.spaceAbove ?? 0, unit: 'PT' },
          spaceBelow: { magnitude: pBlock.spaceBelow ?? 0, unit: 'PT' },
        },
        fields: 'alignment,spaceAbove,spaceBelow',
      },
    });

    for (const pe of el.paragraph.elements ?? []) {
      if (pe.textRun && pe.startIndex !== undefined && pe.endIndex !== undefined) {
        const textEnd = pe.endIndex - (pe.textRun.content?.endsWith('\n') ? 1 : 0);
        if (textEnd > pe.startIndex) {
          if (pBlock.runs && pBlock.runs.length > 0) {
            let cursor = pe.startIndex;
            for (const run of pBlock.runs) {
              if (!run.text) continue;
              const runEnd = Math.min(textEnd, cursor + run.text.length);
              if (runEnd > cursor) {
                phase2Requests.push({
                  updateTextStyle: {
                    range: { startIndex: cursor, endIndex: runEnd },
                    textStyle: {
                      bold: run.bold ?? Boolean(pBlock.bold),
                      italic: run.italic ?? Boolean(pBlock.italic),
                      underline: Boolean(run.underline),
                      fontSize: { magnitude: pBlock.fontSize ?? 10, unit: 'PT' },
                      foregroundColor: {
                        color: { rgbColor: run.colorRgb ?? pBlock.colorRgb ?? COLOR_SLATE_DARK },
                      },
                      weightedFontFamily: { fontFamily: pBlock.fontFamily ?? FONT_BODY },
                    },
                    fields: 'bold,italic,underline,fontSize,foregroundColor,weightedFontFamily',
                  },
                });
              }
              cursor = runEnd;
            }
          } else {
            phase2Requests.push({
              updateTextStyle: {
                range: { startIndex: pe.startIndex, endIndex: textEnd },
                textStyle: {
                  bold: Boolean(pBlock.bold),
                  italic: Boolean(pBlock.italic),
                  fontSize: { magnitude: pBlock.fontSize ?? 10, unit: 'PT' },
                  foregroundColor: { color: { rgbColor: pBlock.colorRgb ?? COLOR_SLATE_DARK } },
                  weightedFontFamily: { fontFamily: pBlock.fontFamily ?? FONT_BODY },
                },
                fields: 'bold,italic,fontSize,foregroundColor,weightedFontFamily',
              },
            });
          }
        }
      }
    }
  });

  // Collect cell text insertions (sorted descending by startIndex) and apply table cell/row/col styles
  const cellInsertions: Array<{ index: number; text: string }> = [];

  tableBlocks.forEach((tBlock, tIdx) => {
    const tEl = tableEls[tIdx];
    if (!tEl?.table || tEl.startIndex === undefined) return;
    const tableStartIndex = tEl.startIndex;

    // Column widths
    tBlock.colWidthsPt.forEach((widthPt, cIdx) => {
      phase2Requests.push({
        updateTableColumnProperties: {
          tableStartLocation: { index: tableStartIndex },
          columnIndices: [cIdx],
          tableColumnProperties: {
            widthType: 'FIXED_WIDTH',
            width: { magnitude: widthPt, unit: 'PT' },
          },
          fields: 'width,widthType',
        },
      });
    });

    // Row min heights
    tBlock.minRowHeightsPt?.forEach((minH, rIdx) => {
      if (minH && minH > 0) {
        phase2Requests.push({
          updateTableRowStyle: {
            tableStartLocation: { index: tableStartIndex },
            rowIndices: [rIdx],
            tableRowStyle: {
              minRowHeight: { magnitude: minH, unit: 'PT' },
            },
            fields: 'minRowHeight',
          },
        });
      }
    });

    const borderColor = tBlock.borderStyle === 'receiptBox' ? COLOR_BORDER_BOX : COLOR_BORDER;
    const borderWidth = tBlock.borderStyle === 'receiptBox' ? 1 : 0.6;

    tEl.table.tableRows?.forEach((row, rIdx) => {
      row.tableCells?.forEach((cell, cIdx) => {
        const spec = tBlock.rows[rIdx]?.[cIdx];
        if (!spec) return;

        const cellStyle: Record<string, unknown> = {
          contentAlignment: spec.contentAlignment ?? 'MIDDLE',
          paddingTop: { magnitude: 5, unit: 'PT' },
          paddingBottom: { magnitude: 5, unit: 'PT' },
          paddingLeft: { magnitude: 6, unit: 'PT' },
          paddingRight: { magnitude: 6, unit: 'PT' },
        };
        const fieldsList = [
          'contentAlignment',
          'paddingTop',
          'paddingBottom',
          'paddingLeft',
          'paddingRight',
        ];

        if (spec.bgRgb) {
          cellStyle.backgroundColor = { color: { rgbColor: spec.bgRgb } };
          fieldsList.push('backgroundColor');
        }

        if (tBlock.borderStyle === 'signature') {
          const inv = makeInvisibleBorder();
          cellStyle.borderTop = inv;
          cellStyle.borderBottom = inv;
          cellStyle.borderLeft = inv;
          cellStyle.borderRight = inv;
        } else {
          const b = makeBorder(borderColor, borderWidth);
          cellStyle.borderTop = b;
          cellStyle.borderBottom = b;
          cellStyle.borderLeft = b;
          cellStyle.borderRight = b;
        }
        fieldsList.push('borderTop', 'borderBottom', 'borderLeft', 'borderRight');

        phase2Requests.push({
          updateTableCellStyle: {
            tableRange: {
              tableCellLocation: {
                tableStartLocation: { index: tableStartIndex },
                rowIndex: rIdx,
                columnIndex: cIdx,
              },
              rowSpan: 1,
              columnSpan: 1,
            },
            tableCellStyle: cellStyle,
            fields: fieldsList.join(','),
          },
        });

        const firstPara = cell.content?.[0];
        if (spec.text && firstPara?.startIndex !== undefined) {
          cellInsertions.push({ index: firstPara.startIndex, text: spec.text });
        }
      });
    });
  });

  // Sort cell text insertions in descending order so earlier indices stay valid
  cellInsertions.sort((a, b) => b.index - a.index);
  for (const ins of cellInsertions) {
    phase2Requests.push({
      insertText: {
        location: { index: ins.index },
        text: ins.text,
      },
    });
  }

  const phase2Res = await fetch(
    `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ requests: phase2Requests }),
    }
  );
  if (!phase2Res.ok) {
    const errText = await phase2Res.text();
    throw new Error(`Gagal mengisi tabel dokumen (${phase2Res.status}): ${errText}`);
  }

  // 4. Read back document once more to apply crisp text & alignment styles inside every cell
  onProgress?.('Menyelesaikan tipografi & perataan dokumen...');
  const getRes2 = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!getRes2.ok) {
    throw new Error(`Gagal membaca dokumen untuk pemformatan akhir (${getRes2.status})`);
  }
  const doc2 = (await getRes2.json()) as DocsDocumentResponse;
  const tableEls2 = (doc2.body?.content ?? []).filter((el) => Boolean(el.table));

  const phase3Requests: Record<string, unknown>[] = [];

  tableBlocks.forEach((tBlock, tIdx) => {
    const tEl = tableEls2[tIdx];
    if (!tEl?.table) return;

    tEl.table.tableRows?.forEach((row, rIdx) => {
      row.tableCells?.forEach((cell, cIdx) => {
        const spec = tBlock.rows[rIdx]?.[cIdx];
        if (!spec) return;

        for (const contentEl of cell.content ?? []) {
          if (!contentEl.paragraph || contentEl.startIndex === undefined || contentEl.endIndex === undefined) {
            continue;
          }

          phase3Requests.push({
            updateParagraphStyle: {
              range: { startIndex: contentEl.startIndex, endIndex: contentEl.endIndex },
              paragraphStyle: {
                alignment: spec.alignment ?? 'START',
                spaceAbove: { magnitude: 0, unit: 'PT' },
                spaceBelow: { magnitude: 0, unit: 'PT' },
              },
              fields: 'alignment,spaceAbove,spaceBelow',
            },
          });

          if (spec.text) {
            for (const pe of contentEl.paragraph.elements ?? []) {
              if (pe.textRun && pe.startIndex !== undefined && pe.endIndex !== undefined) {
                const textEnd = pe.endIndex - (pe.textRun.content?.endsWith('\n') ? 1 : 0);
                if (textEnd > pe.startIndex) {
                  phase3Requests.push({
                    updateTextStyle: {
                      range: { startIndex: pe.startIndex, endIndex: textEnd },
                      textStyle: {
                        bold: Boolean(spec.bold),
                        italic: Boolean(spec.italic),
                        fontSize: { magnitude: spec.fontSize ?? 9, unit: 'PT' },
                        foregroundColor: {
                          color: { rgbColor: spec.colorRgb ?? COLOR_SLATE_DARK },
                        },
                        weightedFontFamily: {
                          fontFamily: spec.fontFamily ?? FONT_BODY,
                        },
                      },
                      fields: 'bold,italic,fontSize,foregroundColor,weightedFontFamily',
                    },
                  });
                }
              }
            }
          }
        }
      });
    });
  });

  if (phase3Requests.length > 0) {
    const phase3Res = await fetch(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ requests: phase3Requests }),
      }
    );
    if (!phase3Res.ok) {
      const errText = await phase3Res.text();
      throw new Error(`Gagal menerapkan gaya teks tabel (${phase3Res.status}): ${errText}`);
    }
  }

  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
    title,
  };
}

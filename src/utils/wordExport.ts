import type { SubReportSummary, UnifiedReportSummary } from '../types/report';
import {
  formatRupiah,
  formatTanggalIndo,
  getPicFirstName,
  terbilangRupiah,
} from './expenseLogic';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSignatureHtml(picName: string, financeName: string): string {
  return `
    <table class="sig-table">
      <tr>
        <td style="width:50%;">
          <div style="font-weight:bold;">Dibuat Oleh,</div>
          <div style="height:54pt;"></div>
          <div style="font-weight:bold;text-decoration:underline;">${escapeHtml(picName)}</div>
          <div style="font-size:8.5pt;color:#475569;">PIC / Pelapor</div>
        </td>
        <td style="width:50%;">
          <div style="font-weight:bold;">Diperiksa &amp; Dibayarkan Oleh,</div>
          <div style="height:54pt;"></div>
          <div style="font-weight:bold;text-decoration:underline;">${escapeHtml(financeName)}</div>
          <div style="font-size:8.5pt;color:#475569;">Finance</div>
        </td>
      </tr>
    </table>
  `;
}

function renderSubReportHtml(
  sub: SubReportSummary,
  summary: UnifiedReportSummary,
  includeLeadingBreak = true
): string {
  const { metadata } = summary;
  const isKetMode = summary.groupingMode === 'ket';
  const showImprestRows = isKetMode || sub.scope === 'proyek';
  const totalLabel = isKetMode
    ? `Total Pengeluaran ${sub.groupLabel}`
    : sub.scope === 'proyek'
      ? 'Total Pengeluaran Proyek'
      : 'Total Pengeluaran Di Luar Proyek';
  const openingStatus =
    sub.openingBalance === 0
      ? 'Rp 0 (Nol Rupiah) — Seluruh pengeluaran di-reimburse penuh ke kantor'
      : `${formatRupiah(sub.openingBalance)} — Sistem Dana Tetap (saldo periode selanjutnya tetap ${formatRupiah(sub.nextPeriodBalance)})`;

  const rowsHtml =
    sub.items.length === 0
      ? `<tr><td colspan="6" style="text-align:center;font-style:italic;color:#64748B;">Belum ada transaksi pada bagian ini.</td></tr>`
      : sub.items
          .map(
            (item, idx) => `
          <tr style="background:${idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">
            <td style="text-align:center;font-family:monospace;">${item.orderNo}</td>
            <td style="text-align:center;white-space:nowrap;">${escapeHtml(formatTanggalIndo(item.date))}</td>
            <td style="font-family:monospace;font-size:8.5pt;">${escapeHtml(item.referenceNo)}</td>
            <td>${escapeHtml(item.description)}</td>
            <td style="color:#475569;">${escapeHtml(item.category)}</td>
            <td style="text-align:right;font-family:monospace;white-space:nowrap;">${escapeHtml(formatRupiah(item.amount))}</td>
          </tr>
        `
          )
          .join('');

  const leadReimburse = isKetMode
    ? `Total Uang yang Harus Di-reimburse ke Kantor (${escapeHtml(sub.groupLabel)}) adalah`
    : 'Total Uang yang Harus Di-reimburse ke Kantor adalah';

  const penegasanHtml =
    !isKetMode && sub.scope === 'mes'
      ? `Dana yang dibayarkan kantor sebesar <u>${escapeHtml(formatRupiah(sub.reimbursementAmount))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(sub.reimbursementAmount))})</i>.`
      : sub.openingBalance === 0
        ? `${leadReimburse} <u>${escapeHtml(formatRupiah(sub.reimbursementAmount))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(sub.reimbursementAmount))})</i>.`
        : `${leadReimburse} <u>${escapeHtml(formatRupiah(sub.reimbursementAmount))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(sub.reimbursementAmount))})</i>, agar saldo kas untuk periode selanjutnya tetap ${escapeHtml(formatRupiah(sub.nextPeriodBalance))}.`;

  const attachmentTitleScope = isKetMode
    ? escapeHtml(sub.groupLabel)
    : sub.scope === 'proyek'
      ? 'KEPERLUAN PROYEK'
      : 'KEPERLUAN MES';

  const attachmentPagesHtml = sub.attachmentPages
    .map(
      (pageItems, pageIdx) => `
      <div class="page-break"></div>
      <div class="section-header" style="border-bottom:1pt solid #CBD5E1;padding-bottom:6pt;margin-bottom:14pt;">
        <h3 style="margin:0;font-size:11.5pt;color:#0F4C81;text-align:center;">
          LAMPIRAN BUKTI FOTO NOTA &amp; KWITANSI — ${attachmentTitleScope}${
            sub.attachmentPages.length > 1
              ? ` (Hal. ${pageIdx + 1}/${sub.attachmentPages.length})`
              : ''
          }
        </h3>
      </div>
      ${pageItems
        .map(
          (item) => `
        <table class="receipt-box">
          <tr>
            <td style="height:255pt;text-align:center;vertical-align:middle;padding:8pt;">
              ${
                item.receiptImage
                  ? `<img src="${item.receiptImage}" alt="Nota ${item.orderNo}" style="max-width:440pt;max-height:235pt;" />`
                  : `<div style="font-style:italic;color:#64748B;font-size:9.5pt;">[Tempel / Sisipkan Foto Nota di Sini]</div>`
              }
            </td>
          </tr>
          <tr>
            <td style="background:#F1F5F9;text-align:center;font-weight:bold;font-size:9pt;padding:6pt;border-top:1pt solid #64748B;">
              ${item.orderNo} - ${escapeHtml(formatTanggalIndo(item.date))} - ${escapeHtml(item.description)} - ${escapeHtml(formatRupiah(item.amount))}
            </td>
          </tr>
        </table>
        <div style="text-align:center;font-size:8pt;color:#64748B;font-family:monospace;margin:3pt 0 14pt 0;">
          Ref Nota: ${escapeHtml(item.referenceNo)} · Kategori: ${escapeHtml(item.category)}
        </div>
      `
        )
        .join('')}
    `
    )
    .join('');

  const infoRowsHtml = isKetMode
    ? `
      <tr>
        <th style="width:28%;">Nama Proyek</th>
        <td>${escapeHtml(metadata.projectName)}</td>
      </tr>
      <tr>
        <th style="width:28%;">${escapeHtml(sub.entityLabel)}</th>
        <td style="font-weight:bold;color:#0F4C81;">${escapeHtml(sub.entityValue)}</td>
      </tr>
    `
    : sub.scope === 'proyek'
      ? `<tr>
        <th style="width:28%;">${escapeHtml(sub.entityLabel)}</th>
        <td>${escapeHtml(sub.entityValue)}</td>
      </tr>`
      : '';

  return `
    ${includeLeadingBreak ? '<div class="page-break"></div>' : ''}
    <div class="doc-title-block">
      <h2>${escapeHtml(sub.title)}</h2>
      <p>${escapeHtml(sub.subtitle)}</p>
    </div>

    <table class="grid-table">
      ${infoRowsHtml}
      <tr>
        <th style="width:28%;">Periode Laporan</th>
        <td>${escapeHtml(sub.periodLabel || metadata.periodLabel)}</td>
      </tr>
      <tr>
        <th>Penanggung Jawab (PIC)</th>
        <td>${escapeHtml(metadata.picName)}</td>
      </tr>
      <tr>
        <th>Status Saldo Awal Kas</th>
        <td style="font-weight:bold;color:#0F4C81;">${escapeHtml(openingStatus)}</td>
      </tr>
    </table>

    <h4 class="sub-heading">Rincian Pengeluaran Kas (Urutan Kronologis)</h4>

    <table class="grid-table">
      <thead>
        <tr>
          <th class="th-navy" style="width:5%;text-align:center;">No</th>
          <th class="th-navy" style="width:14%;text-align:center;">Tanggal</th>
          <th class="th-navy" style="width:15%;">Nomor Nota/Referensi</th>
          <th class="th-navy">Keterangan Pengeluaran</th>
          <th class="th-navy" style="width:16%;">Kategori</th>
          <th class="th-navy" style="width:16%;text-align:right;">Jumlah (Rp)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${
          showImprestRows
            ? `<tr style="background:#F1F5F9;font-weight:bold;">
          <td colspan="4" style="text-align:right;">Saldo Awal Kas</td>
          <td style="font-weight:normal;color:#64748B;">Kas Awal</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(sub.openingBalance))}</td>
        </tr>`
            : ''
        }
        <tr style="background:#F1F5F9;font-weight:bold;">
          <td colspan="4" style="text-align:right;">${escapeHtml(totalLabel)}</td>
          <td style="font-weight:normal;color:#64748B;">${sub.items.length} Item</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(sub.totalExpense))}</td>
        </tr>
        <tr style="background:#EBF4FC;font-weight:bold;color:#0F4C81;">
          <td colspan="4" style="text-align:right;">Total Dana yang Di-reimburse ke Kantor</td>
          <td>Reimburse</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(sub.reimbursementAmount))}</td>
        </tr>
        ${
          showImprestRows
            ? `<tr style="background:#F1F5F9;font-weight:bold;">
          <td colspan="4" style="text-align:right;">Saldo Kas Periode Selanjutnya (Setelah Reimburse)</td>
          <td style="font-weight:normal;color:#64748B;">Dana Tetap</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(sub.nextPeriodBalance))}</td>
        </tr>`
            : ''
        }
      </tbody>
    </table>

    <div class="callout-box">${penegasanHtml}</div>

    ${renderSignatureHtml(metadata.picName, metadata.financeName)}

    ${attachmentPagesHtml}
  `;
}

function buildKetAffirmationHtml(summary: UnifiedReportSummary): string {
  const { metadata, subReports } = summary;
  const partsHtml = subReports
    .map(
      (sub) =>
        `${escapeHtml(sub.groupLabel)} (${escapeHtml(formatRupiah(sub.totalExpense))}) <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(sub.totalExpense))})</i>`
    )
    .reduce((acc, chunk, idx, arr) => {
      if (idx === 0) return chunk;
      return `${acc}${idx === arr.length - 1 ? ', serta ' : ', '}${chunk}`;
    }, '');

  if (summary.openingBalance === 0) {
    return `Total Pembayaran &amp; Reimbursement Kantor: Dengan Saldo Awal Kas sebesar Rp 0 (Nol Rupiah), Total Uang yang Harus Di-reimburse ke Kantor dan dibayarkan oleh ${escapeHtml(metadata.financeName)} untuk ${partsHtml} adalah sebesar <u>${escapeHtml(formatRupiah(summary.totalPaidByFinance))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalPaidByFinance))})</i>.`;
  }

  return `Total Pembayaran &amp; Reimbursement Kantor (Sistem Dana Tetap): Dengan Saldo Awal Kas sebesar ${escapeHtml(formatRupiah(summary.openingBalance))}, nominal yang dibayarkan oleh ${escapeHtml(metadata.financeName)} untuk ${partsHtml} tetap sebesar <u>${escapeHtml(formatRupiah(summary.totalPaidByFinance))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalPaidByFinance))})</i>, agar saldo kas untuk periode selanjutnya tetap terjaga sebesar ${escapeHtml(formatRupiah(summary.nextPeriodBalance))}.`;
}

export function buildWordDocumentHtml(summary: UnifiedReportSummary): string {
  const { metadata, subReports } = summary;
  const picFirstName = getPicFirstName(metadata.picName);
  const isKetMode = summary.groupingMode === 'ket';
  const isSingleOnly = Boolean(summary.singleReportOnly && subReports.length === 1);

  const openingSummaryLabel =
    summary.openingBalance === 0
      ? 'Rp 0 (Nol Rupiah)'
      : `${formatRupiah(summary.openingBalance)} (Dana Tetap — saldo periode selanjutnya tetap sama)`;

  const rekapAffirmationHtml = isKetMode
    ? buildKetAffirmationHtml(summary)
    : summary.openingBalance === 0
      ? `Total Pembayaran &amp; Reimbursement Kantor: Dengan Saldo Awal Kas sebesar Rp 0 (Nol Rupiah), Total Uang yang Harus Di-reimburse ke Kantor dan dibayarkan oleh ${escapeHtml(metadata.financeName)} untuk keperluan proyek (${escapeHtml(formatRupiah(summary.totalProyek))}) <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalProyek))})</i> serta keperluan mes / di luar proyek (${escapeHtml(formatRupiah(summary.totalMes))}) <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalMes))})</i> adalah sebesar <u>${escapeHtml(formatRupiah(summary.totalPaidByFinance))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalPaidByFinance))})</i>.`
      : `Total Pembayaran &amp; Reimbursement Kantor (Sistem Dana Tetap): Dengan Saldo Awal Kas sebesar ${escapeHtml(formatRupiah(summary.openingBalance))}, nominal yang dibayarkan oleh ${escapeHtml(metadata.financeName)} untuk keperluan proyek (${escapeHtml(formatRupiah(summary.totalProyek))}) <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalProyek))})</i> serta keperluan mes / di luar proyek (${escapeHtml(formatRupiah(summary.totalMes))}) <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalMes))})</i> tetap sebesar <u>${escapeHtml(formatRupiah(summary.totalPaidByFinance))}</u> <i style="font-weight:normal;">(${escapeHtml(terbilangRupiah(summary.totalPaidByFinance))})</i>, agar saldo kas untuk periode selanjutnya tetap terjaga sebesar ${escapeHtml(formatRupiah(summary.nextPeriodBalance))}.`;

  const subSummaryRowsHtml = isKetMode
    ? subReports
        .map(
          (sub, idx) => `
      <tr${idx % 2 === 1 ? ' style="background:#F8FAFC;"' : ''}>
        <td style="text-align:center;font-family:monospace;">${idx + 1}</td>
        <td style="font-weight:bold;">Laporan ${escapeHtml(sub.groupLabel)}</td>
        <td style="color:#475569;">${escapeHtml(metadata.projectName)} · ${escapeHtml(sub.periodLabel)}</td>
        <td style="text-align:center;font-family:monospace;">${sub.items.length}</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${escapeHtml(formatRupiah(sub.totalExpense))}</td>
      </tr>`
        )
        .join('')
    : `
      <tr>
        <td style="text-align:center;font-family:monospace;">1</td>
        <td style="font-weight:bold;">Laporan Pengeluaran Proyek</td>
        <td style="color:#475569;">${escapeHtml(metadata.projectName)}</td>
        <td style="text-align:center;font-family:monospace;">${summary.proyek.items.length}</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${escapeHtml(formatRupiah(summary.totalProyek))}</td>
      </tr>
      <tr style="background:#F8FAFC;">
        <td style="text-align:center;font-family:monospace;">2</td>
        <td style="font-weight:bold;">Laporan Pengeluaran Mes (Di Luar Proyek)</td>
        <td style="color:#475569;">${escapeHtml(metadata.mesLocation)}</td>
        <td style="text-align:center;font-family:monospace;">${summary.mes.items.length}</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${escapeHtml(formatRupiah(summary.totalMes))}</td>
      </tr>`;

  const bodyHtml = isSingleOnly
    ? renderSubReportHtml(subReports[0], summary, false)
    : `
  <div class="doc-title-block">
    <h2>REKAP LAPORAN TOTAL PENGELUARAN KAS</h2>
    <p>${
      isKetMode
        ? `Rekapitulasi Gabungan Per Kode Keterangan (KET) — ${subReports.length} Laporan — Pembayaran oleh ${escapeHtml(picFirstName)}`
        : `Rekapitulasi Gabungan Keperluan Proyek &amp; Keperluan Di Luar Proyek — Pembayaran oleh ${escapeHtml(picFirstName)}`
    }</p>
  </div>

  <table class="grid-table">
    <tr>
      <th style="width:32%;">Nama Proyek</th>
      <td>${escapeHtml(metadata.projectName)}</td>
    </tr>
    <tr>
      <th>Periode Laporan</th>
      <td>${escapeHtml(metadata.periodLabel)}</td>
    </tr>
    <tr>
      <th>Penanggung Jawab (PIC)</th>
      <td>${escapeHtml(metadata.picName)}</td>
    </tr>
    <tr>
      <th>Dibayarkan Oleh (Finance)</th>
      <td style="font-weight:bold;color:#0F4C81;">${escapeHtml(metadata.financeName)}</td>
    </tr>
    <tr>
      <th>Status Saldo Awal Kas</th>
      <td style="font-weight:bold;color:#0F4C81;">${escapeHtml(openingSummaryLabel)}</td>
    </tr>
  </table>

  <h4 class="sub-heading">${
    isKetMode
      ? `Ringkasan Rekapitulasi ${subReports.length} Laporan (Berdasarkan KET)`
      : 'Ringkasan Rekapitulasi 3-in-1 (Keperluan Proyek &amp; Keperluan Mes / Non-Proyek)'
  }</h4>

  <table class="grid-table">
    <thead>
      <tr>
        <th class="th-navy" style="width:6%;text-align:center;">No</th>
        <th class="th-navy" style="width:31%;">Jenis Laporan / Kegunaan</th>
        <th class="th-navy">Keterangan Ruang Lingkup</th>
        <th class="th-navy" style="width:12%;text-align:center;">Jml Nota</th>
        <th class="th-navy" style="width:20%;text-align:right;">Total Nominal (Rp)</th>
      </tr>
    </thead>
    <tbody>
      ${subSummaryRowsHtml}
      <tr style="background:#F1F5F9;font-weight:bold;">
        <td style="text-align:center;">-</td>
        <td>Saldo Awal Kas</td>
        <td style="font-weight:normal;color:#64748B;">${
          summary.openingBalance === 0
            ? 'Saldo Kas Awal: Rp 0'
            : 'Dana kas dipegang PIC (dijaga tetap setiap periode)'
        }</td>
        <td style="text-align:center;">-</td>
        <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(summary.openingBalance))}</td>
      </tr>
      <tr style="background:#EBF4FC;font-weight:bold;color:#0F4C81;">
        <td style="text-align:center;">-</td>
        <td>Total Dibayarkan ${escapeHtml(metadata.financeName)}</td>
        <td>${
          isKetMode
            ? `Total Pengeluaran ${subReports.length} Laporan KET (Di-reimburse Penuh Kantor)`
            : 'Total Pengeluaran Proyek + Mes (Di-reimburse Penuh Kantor)'
        }</td>
        <td style="text-align:center;font-family:monospace;">${summary.totalAttachmentBoxes}</td>
        <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(summary.totalPaidByFinance))}</td>
      </tr>
      <tr style="background:#F1F5F9;font-weight:bold;">
        <td style="text-align:center;">-</td>
        <td>Saldo Kas Periode Selanjutnya</td>
        <td style="font-weight:normal;color:#64748B;">Setelah pembayaran reimburse dari kantor diterima</td>
        <td style="text-align:center;">-</td>
        <td style="text-align:right;font-family:monospace;">${escapeHtml(formatRupiah(summary.nextPeriodBalance))}</td>
      </tr>
    </tbody>
  </table>

  <div class="callout-box">${rekapAffirmationHtml}</div>

  ${renderSignatureHtml(metadata.picName, metadata.financeName)}

  ${subReports.map((sub) => renderSubReportHtml(sub, summary, true)).join('')}
  `;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(metadata.documentTitle)}</title>
<style>
  @page {
    size: A4;
    margin: 18mm 16mm 18mm 16mm;
  }
  body {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 9.5pt;
    color: #0F172A;
    line-height: 1.4;
  }
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  .doc-title-block {
    text-align: center;
    border-bottom: 1.5pt solid #0F4C81;
    padding-bottom: 8pt;
    margin-bottom: 12pt;
  }
  .doc-title-block h2 {
    margin: 0;
    font-size: 13.5pt;
    color: #0F4C81;
  }
  .doc-title-block p {
    margin: 4pt 0 0 0;
    font-size: 9pt;
    color: #64748B;
    font-weight: bold;
  }
  .sub-heading {
    margin: 14pt 0 6pt 0;
    font-size: 9.5pt;
    font-weight: bold;
    color: #0F172A;
  }
  table.grid-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.5pt;
  }
  table.grid-table th,
  table.grid-table td {
    border: 0.6pt solid #CBD5E1;
    padding: 4.5pt 6pt;
    text-align: left;
    vertical-align: middle;
  }
  table.grid-table th {
    background: #F1F5F9;
    font-weight: bold;
  }
  table.grid-table th.th-navy {
    background: #0F4C81;
    color: #FFFFFF;
  }
  .callout-box {
    margin-top: 12pt;
    padding: 9pt 10pt;
    border: 0.8pt solid #CBD5E1;
    background: #EBF4FC;
    color: #0F4C81;
    font-size: 9pt;
    font-weight: bold;
  }
  table.sig-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 22pt;
    text-align: center;
    font-size: 9pt;
  }
  table.sig-table td {
    border: none;
    text-align: center;
    vertical-align: top;
  }
  table.receipt-box {
    width: 100%;
    border-collapse: collapse;
    border: 1pt solid #64748B;
  }
  table.receipt-box td {
    border: 1pt solid #64748B;
  }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function buildWordFileName(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${clean || 'laporan-pengeluaran-kas'}.doc`;
}

export function downloadWordForGoogleDocs(summary: UnifiedReportSummary): string {
  const html = buildWordDocumentHtml(summary);
  const fileName = buildWordFileName(summary.metadata.documentTitle);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

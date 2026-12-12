import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  ImagePlus,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  CreatedGoogleDocRecord,
  NumberedExpenseItem,
  SubReportSummary,
  UnifiedReportSummary,
} from '../types/report';
import {
  buildSingleSubReportSummary,
  formatRupiah,
  formatTanggalIndo,
  getPicFirstName,
  terbilangRupiah,
} from '../utils/expenseLogic';
import { compressReceiptImage } from '../utils/imageUtils';
import { downloadWordForGoogleDocs } from '../utils/wordExport';
import { buildKbsFileName, downloadA4Pdf } from '../utils/pdfExport';
import { ReceiptLightbox, type LightboxItemInfo } from './ReceiptLightbox';

interface DocumentPreviewProps {
  summary: UnifiedReportSummary;
  lastCreatedDoc: CreatedGoogleDocRecord | null;
  isCreatingDoc: boolean;
  onOpenInGoogleDocs: (targetSummary?: UnifiedReportSummary) => void;
  onAssignReceipt: (itemId: string, dataUrl: string, fileName: string) => void;
  onClearReceipt: (itemId: string) => void;
}

type PreviewFilter = string;

const SignatureBlock: React.FC<{
  picName: string;
  financeName: string;
}> = ({ picName, financeName }) => (
  <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-10 text-center text-xs text-slate-900">
    <div>
      <p className="font-semibold">Dibuat Oleh,</p>
      <div className="h-14 sm:h-16" />
      <p className="font-semibold underline underline-offset-4">{picName}</p>
      <p className="text-[11px] text-slate-600 mt-0.5">PIC / Pelapor</p>
    </div>
    <div>
      <p className="font-semibold">Diperiksa &amp; Dibayarkan Oleh,</p>
      <div className="h-14 sm:h-16" />
      <p className="font-semibold underline underline-offset-4">{financeName}</p>
      <p className="text-[11px] text-slate-600 mt-0.5">Finance</p>
    </div>
  </div>
);

const SubReportSheets: React.FC<{
  sub: SubReportSummary;
  summary: UnifiedReportSummary;
  onAssignReceipt: (itemId: string, dataUrl: string, fileName: string) => void;
  onClearReceipt: (itemId: string) => void;
  onInspectPhoto: (item: NumberedExpenseItem) => void;
}> = ({ sub, summary, onAssignReceipt, onClearReceipt, onInspectPhoto }) => {
  const { metadata } = summary;
  const isKetMode = summary.groupingMode === 'ket';
  const showImprestRows = isKetMode || sub.scope === 'proyek';
  const totalLabel = isKetMode
    ? `Total Pengeluaran ${sub.groupLabel}`
    : sub.scope === 'proyek'
      ? 'Total Pengeluaran Proyek'
      : 'Total Pengeluaran Di Luar Proyek';

  const attachmentTitleScope = isKetMode
    ? sub.groupLabel
    : sub.scope === 'proyek'
      ? 'KEPERLUAN PROYEK'
      : 'KEPERLUAN MES';

  const handleUpload = async (itemId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const compressed = await compressReceiptImage(files[0]);
      onAssignReceipt(itemId, compressed.dataUrl, compressed.fileName);
    } catch {
      // Ignore invalid image silently in preview slot
    }
  };

  return (
    <>
      {/* Halaman 1 Sub-Laporan */}
      <article className="a4-sheet bg-white border border-slate-300 shadow-sm mx-auto w-full max-w-[820px] p-4 sm:p-8 lg:p-10 text-slate-900">
        <div className="text-center border-b-2 border-[#0F4C81] pb-4">
          <h3 className="text-sm sm:text-lg font-bold tracking-[0.015em] text-[#0F4C81]">
            {sub.title}
          </h3>
          <p className="text-xs font-medium text-slate-500 mt-1">{sub.subtitle}</p>
        </div>

        {/* Info Proyek / KET */}
        <div className="overflow-x-auto mt-5">
          <table className="w-full text-xs border border-slate-300 border-collapse">
            <tbody>
              {isKetMode ? (
                <>
                  <tr>
                    <th className="w-36 sm:w-48 text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      Nama Proyek
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">
                      {metadata.projectName}
                    </td>
                  </tr>
                  <tr>
                    <th className="w-36 sm:w-48 text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      {sub.entityLabel}
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold text-[#0F4C81]">
                      {sub.entityValue}
                    </td>
                  </tr>
                </>
              ) : (
                sub.scope === 'proyek' && (
                  <tr>
                    <th className="w-36 sm:w-48 text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      {sub.entityLabel}
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">
                      {sub.entityValue}
                    </td>
                  </tr>
                )
              )}
              <tr>
                <th className="w-36 sm:w-48 text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                  Periode Laporan
                </th>
                <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">
                  {sub.periodLabel || metadata.periodLabel}
                </td>
              </tr>
              <tr>
                <th className="text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                  Penanggung Jawab (PIC)
                </th>
                <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">{metadata.picName}</td>
              </tr>
              <tr>
                <th className="text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                  Status Saldo Awal Kas
                </th>
                <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold text-[#0F4C81]">
                  {sub.openingBalance === 0
                    ? 'Rp 0 (Nol Rupiah) — Seluruh pengeluaran di-reimburse penuh ke kantor'
                    : `${formatRupiah(sub.openingBalance)} — Sistem Dana Tetap (saldo periode selanjutnya tetap ${formatRupiah(sub.nextPeriodBalance)})`}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Tabel Rekapitulasi Pengeluaran */}
        <h4 className="mt-6 mb-2 text-xs font-bold text-slate-800">
          Rincian Pengeluaran Kas (Urutan Kronologis)
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px] border border-slate-300 border-collapse">
            <thead>
              <tr className="bg-[#0F4C81] text-white">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">No</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Tanggal</th>
                <th className="border border-slate-300 px-2.5 py-2 text-left w-28">
                  Nomor Nota/Referensi
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-left">
                  Keterangan Pengeluaran
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-left w-32">Kategori</th>
                <th className="border border-slate-300 px-2.5 py-2 text-right w-28">
                  Jumlah (Rp)
                </th>
              </tr>
            </thead>
            <tbody>
              {sub.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-slate-300 px-3 py-4 text-center italic text-slate-500"
                  >
                    Belum ada transaksi pada bagian ini.
                  </td>
                </tr>
              ) : (
                sub.items.map((item, idx) => (
                  <tr key={item.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                      {item.orderNo}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
                      {formatTanggalIndo(item.date)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-[10px]">
                      {item.referenceNo}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{item.description}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">
                      {item.category}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(item.amount)}
                    </td>
                  </tr>
                ))
              )}

              {/* Baris Ringkasan */}
              {showImprestRows && (
                <tr className="bg-slate-100 font-semibold">
                  <td colSpan={4} className="border border-slate-300 px-2.5 py-1.5 text-right">
                    Saldo Awal Kas
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-slate-500 font-normal">
                    Kas Awal
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                    {formatRupiah(sub.openingBalance)}
                  </td>
                </tr>
              )}
              <tr className="bg-slate-100 font-semibold">
                <td colSpan={4} className="border border-slate-300 px-2.5 py-1.5 text-right">
                  {totalLabel}
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-slate-500 font-normal">
                  {sub.items.length} Item
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(sub.totalExpense)}
                </td>
              </tr>
              <tr className="bg-[#EBF4FC] font-bold text-[#0F4C81]">
                <td colSpan={4} className="border border-slate-300 px-2.5 py-2 text-right">
                  Total Dana yang Di-reimburse ke Kantor
                </td>
                <td className="border border-slate-300 px-2.5 py-2">Reimburse</td>
                <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums text-xs">
                  {formatRupiah(sub.reimbursementAmount)}
                </td>
              </tr>
              {showImprestRows && (
                <tr className="bg-slate-100 font-semibold">
                  <td colSpan={4} className="border border-slate-300 px-2.5 py-1.5 text-right">
                    Saldo Kas Periode Selanjutnya (Setelah Reimburse)
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-slate-500 font-normal">
                    Dana Tetap
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                    {formatRupiah(sub.nextPeriodBalance)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Penegasan Khusus */}
        <div className="mt-4 p-3 border border-slate-300 bg-[#EBF4FC]/50 text-xs text-[#0F4C81] font-semibold">
          {!isKetMode && sub.scope === 'mes' ? (
            <>
              Dana yang dibayarkan kantor sebesar{' '}
              <span className="font-mono tabular-nums underline">
                {formatRupiah(sub.reimbursementAmount)}
              </span>{' '}
              <em className="italic font-normal">({terbilangRupiah(sub.reimbursementAmount)})</em>.
            </>
          ) : sub.openingBalance === 0 ? (
            <>
              {isKetMode
                ? `Total Uang yang Harus Di-reimburse ke Kantor (${sub.groupLabel}) adalah `
                : 'Total Uang yang Harus Di-reimburse ke Kantor adalah '}
              <span className="font-mono tabular-nums underline">
                {formatRupiah(sub.reimbursementAmount)}
              </span>{' '}
              <em className="italic font-normal">({terbilangRupiah(sub.reimbursementAmount)})</em>.
            </>
          ) : (
            <>
              {isKetMode
                ? `Total Uang yang Harus Di-reimburse ke Kantor (${sub.groupLabel}) adalah `
                : 'Total Uang yang Harus Di-reimburse ke Kantor adalah '}
              <span className="font-mono tabular-nums underline">
                {formatRupiah(sub.reimbursementAmount)}
              </span>{' '}
              <em className="italic font-normal">({terbilangRupiah(sub.reimbursementAmount)})</em>, agar saldo kas untuk periode selanjutnya tetap{' '}
              <span className="font-mono tabular-nums">{formatRupiah(sub.nextPeriodBalance)}</span>.
            </>
          )}
        </div>

        <SignatureBlock
          picName={metadata.picName}
          financeName={metadata.financeName}
        />
      </article>

      {/* Halaman Lampiran Nota (Maks 2 Kotak per Halaman) */}
      {sub.attachmentPages.map((pageItems, pageIdx) => (
        <article
          key={`${sub.groupKey}-att-${pageIdx}`}
          className="a4-sheet bg-white border border-slate-300 shadow-sm mx-auto w-full max-w-[820px] p-4 sm:p-8 lg:p-10 text-slate-900"
        >
          <div className="text-center border-b border-slate-300 pb-3 mb-5 sm:mb-6">
            <h3 className="text-xs sm:text-sm font-bold tracking-[0.015em] text-[#0F4C81]">
              LAMPIRAN BUKTI FOTO NOTA & KWITANSI — {attachmentTitleScope}
              {sub.attachmentPages.length > 1
                ? ` (Hal. ${pageIdx + 1}/${sub.attachmentPages.length})`
                : ''}
            </h3>
          </div>

          <div className="space-y-6 sm:space-y-8">
            {pageItems.map((item) => (
              <div key={item.id} className="space-y-1.5">
                <div className="border border-slate-500 relative">
                  <div className="h-[240px] sm:h-[310px] flex items-center justify-center p-2.5 sm:p-3 bg-white relative">
                    {item.receiptImage ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onInspectPhoto(item)}
                          className="w-full h-full flex items-center justify-center cursor-pointer"
                          aria-label={`Lihat penuh foto nota nomor ${item.orderNo}`}
                        >
                          <img
                            src={item.receiptImage}
                            alt={`Bukti nota ${item.orderNo} - ${item.description}`}
                            referrerPolicy="no-referrer"
                            className="max-h-[220px] sm:max-h-[285px] max-w-full object-contain"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectPhoto(item)}
                          aria-label={`Perbesar foto nota nomor ${item.orderNo}`}
                          className="no-print absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 bg-slate-900/75 text-white text-[10px] font-medium rounded cursor-pointer"
                        >
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>Perbesar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onClearReceipt(item.id)}
                          aria-label={`Hapus foto nota nomor ${item.orderNo}`}
                          className="no-print absolute top-2 right-2 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 bg-white/90 hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-300 rounded cursor-pointer flex items-center justify-center"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center space-y-2.5 px-2">
                        <p className="text-xs italic text-slate-400">
                          [Tempel / Sisipkan Foto Nota di Sini]
                        </p>
                        <div className="no-print flex flex-wrap items-center justify-center gap-2">
                          <label className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#0F4C81] bg-[#EBF4FC] hover:bg-[#dcebfa] border border-[#0F4C81]/25 rounded cursor-pointer">
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ambil Foto</span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => {
                                void handleUpload(item.id, e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <label className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#0F4C81] bg-slate-50 hover:bg-[#EBF4FC] border border-slate-300 rounded cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Pilih Galeri</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                void handleUpload(item.id, e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-slate-400 bg-slate-100 px-2.5 sm:px-3 py-2 text-center text-[11px] sm:text-xs font-semibold text-slate-900">
                    {item.orderNo} - {formatTanggalIndo(item.date)} - {item.description} -{' '}
                    <span className="font-mono tabular-nums">{formatRupiah(item.amount)}</span>
                  </div>
                </div>
                <p className="text-center text-[11px] text-slate-500 font-mono">
                  Ref Nota: {item.referenceNo} · Kategori: {item.category}
                </p>
              </div>
            ))}
          </div>
        </article>
      ))}
    </>
  );
};

function formatDocTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  summary,
  lastCreatedDoc,
  isCreatingDoc,
  onOpenInGoogleDocs,
  onAssignReceipt,
  onClearReceipt,
}) => {
  const [filter, setFilter] = useState<PreviewFilter>('all');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxItemInfo | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const { metadata, subReports } = summary;
  const isKetMode = summary.groupingMode === 'ket';

  useEffect(() => {
    if (filter !== 'all' && filter !== 'rekap' && !subReports.some((s) => s.groupKey === filter)) {
      setFilter('all');
    }
  }, [filter, subReports]);

  const activeSubReport = useMemo(
    () => subReports.find((sub) => sub.groupKey === filter) ?? null,
    [subReports, filter]
  );

  const activeExportSummary = useMemo(
    () =>
      activeSubReport ? buildSingleSubReportSummary(summary, activeSubReport.groupKey) : summary,
    [summary, activeSubReport]
  );

  const exportItems = useMemo(
    () => activeExportSummary.subReports.flatMap((sub) => sub.items),
    [activeExportSummary]
  );
  const exportPeriodCode = useMemo(() => {
    const codes = [...new Set(exportItems.map((item) => item.ketCode?.trim()).filter(Boolean))];
    return codes.length ? codes.join(' & ') : activeExportSummary.metadata.periodLabel;
  }, [exportItems, activeExportSummary.metadata.periodLabel]);
  const latestExpenseDate = useMemo(
    () => exportItems.reduce((latest, item) => (item.date > latest ? item.date : latest), ''),
    [exportItems]
  );

  const handleInspectPhoto = (item: NumberedExpenseItem) => {
    if (!item.receiptImage) return;
    setLightboxPhoto({
      itemId: item.id,
      src: item.receiptImage,
      title: `${item.orderNo}. ${item.description} (${formatRupiah(item.amount)})`,
      subtitle: `${formatTanggalIndo(item.date)} · Ref: ${item.referenceNo}`,
    });
  };

  const handleDownloadWord = () => {
    const fileName = downloadWordForGoogleDocs(activeExportSummary);
    setDownloadNotice(
      `File ${fileName} berhasil diunduh. Anda dapat langsung membukanya di Google Docs (unggah ke Google Drive → Buka dengan Google Dokumen, atau File → Buka).`
    );
  };

  const handleDownloadPdf = async () => {
    if (!containerRef.current) return;
    setIsGeneratingPdf(true);
    setPdfProgress('Menyiapkan A4...');
    try {
      const fileName = await downloadA4Pdf(
        containerRef.current,
        activeExportSummary.metadata.documentTitle,
        (msg) => setPdfProgress(msg),
        buildKbsFileName(
          activeExportSummary.metadata.projectCode || 'PROYEK',
          exportPeriodCode,
          latestExpenseDate
        )
      );
      setDownloadNotice(
        `File PDF "${fileName}" berhasil diunduh. Format tampilan identik 1-ke-1 dengan Pratinjau A4.`
      );
    } catch (err) {
      console.error('PDF export fallback:', err);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
      setPdfProgress(null);
    }
  };

  const handleCopyDocLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const visibleSubReports = activeSubReport
    ? [activeSubReport]
    : filter === 'all'
      ? subReports
      : [];

  return (
    <section
      id="pratinjau-dokumen"
      aria-labelledby="pratinjau-heading"
      className="space-y-4 sm:space-y-5"
    >
      {/* Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 id="pratinjau-heading" className="text-sm font-semibold text-slate-900">
              Pratinjau Dokumen A4 (Struktur Identik Google Docs)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeSubReport
                ? `Menampilkan 1 Laporan Khusus ${activeSubReport.groupLabel} (${activeSubReport.items.length} item) · Klik tab untuk berpindah atau ekspor 1 laporan`
                : isKetMode
                  ? `${subReports.length} Laporan Terpisah Per KET + Rekap Total · ${summary.totalWithReceiptImage}/${summary.totalAttachmentBoxes} foto nota terpasang · Maks 2 kotak per halaman`
                  : `3 Laporan dalam 1 Dokumen Total · ${summary.totalWithReceiptImage}/${summary.totalAttachmentBoxes} foto nota terpasang · Maks 2 kotak per halaman`}
            </p>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Pilih bagian pratinjau dokumen"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md self-start max-w-full"
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[38px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {isKetMode ? `Semua (${subReports.length} KET)` : 'Semua (3-in-1)'}
            </button>
            <button
              type="button"
              onClick={() => setFilter('rekap')}
              className={`min-h-[38px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'rekap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Rekap Total
            </button>
            {subReports.map((sub) => (
              <button
                key={sub.groupKey}
                type="button"
                onClick={() => setFilter(sub.groupKey)}
                className={`min-h-[38px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filter === sub.groupKey ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {isKetMode
                  ? `${sub.groupLabel} (${sub.items.length})`
                  : sub.scope === 'proyek'
                    ? 'Proyek'
                    : 'Mes'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadWord}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {activeSubReport
                  ? `Unduh .DOC (${activeSubReport.groupLabel})`
                  : 'Unduh .DOC (Google Docs)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isGeneratingPdf}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer shadow-xs"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isGeneratingPdf
                  ? pdfProgress || 'Mengunduh PDF...'
                  : activeSubReport
                    ? `Unduh PDF (${activeSubReport.groupLabel})`
                    : 'Unduh PDF (A4)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Cetak melalui printer atau simpan lewat dialog browser"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span className="hidden sm:inline">Cetak Browser</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenInGoogleDocs(activeExportSummary)}
              disabled={isCreatingDoc}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {isCreatingDoc ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isCreatingDoc
                  ? 'Membuat Google Docs...'
                  : activeSubReport
                    ? `Buat Docs (${activeSubReport.groupLabel})`
                    : 'Buat & Buka Google Docs'}
              </span>
            </button>
          </div>
        </div>

        {/* Persistent Access Bar for Last Created Google Doc */}
        {lastCreatedDoc && (
          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="text-xs text-slate-700 min-w-0">
              <span className="font-semibold text-[#0F4C81]">Google Docs Terakhir:</span>{' '}
              <span className="font-medium text-slate-900">{lastCreatedDoc.title}</span>{' '}
              <span className="text-slate-500">
                ({formatDocTimestamp(lastCreatedDoc.createdAt)})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={lastCreatedDoc.documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap"
              >
                <span>Buka di Google Docs</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => void handleCopyDocLink(lastCreatedDoc.documentUrl)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Tautan Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Tautan</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenInGoogleDocs(activeExportSummary)}
                disabled={isCreatingDoc}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] bg-[#EBF4FC] hover:bg-[#dcebfa] border border-[#0F4C81]/20 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buat Versi Baru</span>
              </button>
            </div>
          </div>
        )}

        {/* Word .DOC download confirmation */}
        {downloadNotice && (
          <div
            role="status"
            className="p-3 bg-[#EBF4FC]/70 border border-[#0F4C81]/20 rounded-md flex items-start justify-between gap-3 text-xs text-[#0F4C81]"
          >
            <span>{downloadNotice}</span>
            <button
              type="button"
              onClick={() => setDownloadNotice(null)}
              aria-label="Tutup pemberitahuan unduhan"
              className="text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* A4 Sheets */}
      <div ref={containerRef} className="print-only-container space-y-6 sm:space-y-8">
        <article className="a4-sheet a4-cover relative isolate overflow-hidden mx-auto w-full max-w-[820px] text-slate-950">
          <div className="a4-cover-waves" aria-hidden="true" />
          <div className="relative z-10 flex min-h-[1080px] flex-col justify-between p-10 sm:p-14">
            <div className="text-center">
              <p className="text-sm font-bold tracking-[0.08em] uppercase">{activeExportSummary.metadata.projectName}</p>
              <p className="mt-2 text-xs tracking-[0.18em] text-slate-600">LAPORAN ADMINISTRASI PROYEK</p>
            </div>
            <div className="py-16">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#176B9B]">Laporan Keuangan</p>
              <h1 className="mt-4 text-5xl sm:text-6xl font-extrabold leading-[1.02] tracking-tight">LAPORAN<br/>KAS PROYEK</h1>
              <div className="mt-8 h-1.5 w-20 rounded-full bg-[#58B2E6]" />
              <p className="mt-6 text-lg font-semibold">{exportPeriodCode}</p>
              <p className="mt-2 text-sm text-slate-700">{activeExportSummary.metadata.periodLabel}</p>
              <p className="mt-1 text-sm font-medium text-slate-700">Kode Proyek: {activeExportSummary.metadata.projectCode || '—'}</p>
            </div>
            <div className="border-t border-slate-900/15 pt-5 text-sm">
              <p className="font-semibold">Disusun oleh</p>
              <p className="mt-1">{activeExportSummary.metadata.picName}</p>
              <p className="mt-5 text-xs text-slate-600">Tanggal transaksi terakhir: {latestExpenseDate ? latestExpenseDate.split('-').reverse().join('.') : '—'}</p>
            </div>
          </div>
        </article>
        {(filter === 'all' || filter === 'rekap') && (
          <article className="a4-sheet bg-white border border-slate-300 shadow-sm mx-auto w-full max-w-[820px] p-4 sm:p-8 lg:p-10 text-slate-900">
            <div className="text-center border-b-2 border-[#0F4C81] pb-4">
              <h3 className="text-base sm:text-lg font-bold tracking-[0.015em] text-[#0F4C81]">
                REKAP LAPORAN TOTAL PENGELUARAN KAS
              </h3>
              <p className="text-xs font-medium text-slate-500 mt-1">
                {isKetMode
                  ? `Rekapitulasi Gabungan Per Kode Keterangan (KET) — ${subReports.length} Laporan — Pembayaran oleh ${getPicFirstName(metadata.picName)}`
                  : `Rekapitulasi Gabungan Keperluan Proyek & Keperluan Di Luar Proyek — Pembayaran oleh ${getPicFirstName(metadata.picName)}`}
              </p>
            </div>

            <div className="overflow-x-auto mt-5">
              <table className="w-full text-xs border border-slate-300 border-collapse">
                <tbody>
                  <tr>
                    <th className="w-36 sm:w-52 text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      Nama Proyek
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">{metadata.projectName}</td>
                  </tr>
                  <tr>
                    <th className="text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      Periode Laporan
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">{metadata.periodLabel}</td>
                  </tr>
                  <tr>
                    <th className="text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      Penanggung Jawab (PIC)
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5">{metadata.picName}</td>
                  </tr>
                  <tr>
                    <th className="text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      Dibayarkan Oleh (Finance)
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold text-[#0F4C81]">
                      {metadata.financeName}
                    </td>
                  </tr>
                  <tr>
                    <th className="text-left bg-slate-100 border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold">
                      Status Saldo Awal Kas
                    </th>
                    <td className="border border-slate-300 px-2.5 sm:px-3 py-1.5 font-semibold text-[#0F4C81]">
                      {summary.openingBalance === 0
                        ? 'Rp 0 (Nol Rupiah)'
                        : `${formatRupiah(summary.openingBalance)} (Dana Tetap — saldo periode selanjutnya tetap sama)`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h4 className="mt-6 mb-2 text-xs font-bold text-slate-800">
              {isKetMode
                ? `Ringkasan Rekapitulasi ${subReports.length} Laporan (Berdasarkan KET)`
                : 'Ringkasan Rekapitulasi 3-in-1 (Keperluan Proyek & Keperluan Mes / Non-Proyek)'}
            </h4>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-300 border-collapse">
              <thead>
                <tr className="bg-[#0F4C81] text-white">
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-10">No</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">
                    Jenis Laporan / Kegunaan
                  </th>
                  <th className="border border-slate-300 px-3 py-2 text-left">
                    Keterangan Ruang Lingkup
                  </th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-20">Jml Nota</th>
                  <th className="border border-slate-300 px-3 py-2 text-right w-36">
                    Total Nominal (Rp)
                  </th>
                </tr>
              </thead>
              <tbody>
                {isKetMode ? (
                  subReports.map((sub, idx) => (
                    <tr key={sub.groupKey} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">
                        Laporan {sub.groupLabel}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-slate-600">
                        {metadata.projectName} · {sub.periodLabel}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono tabular-nums">
                        {sub.items.length}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums font-semibold">
                        {formatRupiah(sub.totalExpense)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <>
                    <tr>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono">1</td>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">
                        Laporan Pengeluaran Proyek
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-slate-600">
                        {metadata.projectName}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono tabular-nums">
                        {summary.proyek.items.length}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums font-semibold">
                        {formatRupiah(summary.totalProyek)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50">
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono">2</td>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">
                        Laporan Pengeluaran Mes (Di Luar Proyek)
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-slate-600">
                        {metadata.mesLocation}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono tabular-nums">
                        {summary.mes.items.length}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums font-semibold">
                        {formatRupiah(summary.totalMes)}
                      </td>
                    </tr>
                  </>
                )}
                <tr className="bg-slate-100 font-semibold">
                  <td className="border border-slate-300 px-2.5 py-2 text-center">-</td>
                  <td className="border border-slate-300 px-3 py-2">Saldo Awal Kas</td>
                  <td className="border border-slate-300 px-3 py-2 text-slate-500 font-normal">
                    {summary.openingBalance === 0
                      ? 'Saldo Kas Awal: Rp 0'
                      : 'Dana kas dipegang PIC (dijaga tetap setiap periode)'}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center">-</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums">
                    {formatRupiah(summary.openingBalance)}
                  </td>
                </tr>
                <tr className="bg-[#EBF4FC] font-bold text-[#0F4C81]">
                  <td className="border border-slate-300 px-2.5 py-2.5 text-center">-</td>
                  <td className="border border-slate-300 px-3 py-2.5">
                    Total Dibayarkan {metadata.financeName}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5">
                    {isKetMode
                      ? `Total Pengeluaran ${subReports.length} Laporan KET (Di-reimburse Penuh Kantor)`
                      : 'Total Pengeluaran Proyek + Mes (Di-reimburse Penuh Kantor)'}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2.5 text-center font-mono tabular-nums">
                    {summary.totalAttachmentBoxes}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 text-right font-mono tabular-nums text-sm">
                    {formatRupiah(summary.totalPaidByFinance)}
                  </td>
                </tr>
                <tr className="bg-slate-100 font-semibold">
                  <td className="border border-slate-300 px-2.5 py-2 text-center">-</td>
                  <td className="border border-slate-300 px-3 py-2">Saldo Kas Periode Selanjutnya</td>
                  <td className="border border-slate-300 px-3 py-2 text-slate-500 font-normal">
                    Setelah pembayaran reimburse dari kantor diterima
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center">-</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums">
                    {formatRupiah(summary.nextPeriodBalance)}
                  </td>
                </tr>
              </tbody>
            </table>
            </div>

            <div className="mt-5 p-3.5 border border-slate-300 bg-[#EBF4FC]/60 text-xs text-[#0F4C81] font-semibold leading-relaxed">
              {isKetMode ? (
                <>
                  {summary.openingBalance === 0 ? (
                    <>
                      Total Pembayaran &amp; Reimbursement Kantor: Dengan Saldo Awal Kas sebesar Rp 0 (Nol Rupiah), Total Uang yang Harus Di-reimburse ke Kantor dan dibayarkan oleh{' '}
                      {metadata.financeName} untuk{' '}
                    </>
                  ) : (
                    <>
                      Total Pembayaran &amp; Reimbursement Kantor (Sistem Dana Tetap): Dengan Saldo Awal Kas sebesar{' '}
                      <span className="font-mono tabular-nums">
                        {formatRupiah(summary.openingBalance)}
                      </span>
                      , nominal yang dibayarkan oleh {metadata.financeName} untuk{' '}
                    </>
                  )}
                  {subReports.map((sub, idx) => (
                    <React.Fragment key={sub.groupKey}>
                      {idx > 0 && (idx === subReports.length - 1 ? ', serta ' : ', ')}
                      {sub.groupLabel} ({formatRupiah(sub.totalExpense)}){' '}
                      <em className="italic font-normal">
                        ({terbilangRupiah(sub.totalExpense)})
                      </em>
                    </React.Fragment>
                  ))}
                  {summary.openingBalance === 0 ? ' adalah sebesar ' : ' tetap sebesar '}
                  <span className="font-mono tabular-nums underline">
                    {formatRupiah(summary.totalPaidByFinance)}
                  </span>{' '}
                  <em className="italic font-normal">
                    ({terbilangRupiah(summary.totalPaidByFinance)})
                  </em>
                  {summary.openingBalance === 0 ? (
                    '.'
                  ) : (
                    <>
                      , agar saldo kas untuk periode selanjutnya tetap terjaga sebesar{' '}
                      <span className="font-mono tabular-nums">
                        {formatRupiah(summary.nextPeriodBalance)}
                      </span>
                      .
                    </>
                  )}
                </>
              ) : summary.openingBalance === 0 ? (
                <>
                  Total Pembayaran &amp; Reimbursement Kantor: Dengan Saldo Awal Kas sebesar Rp 0 (Nol Rupiah), Total Uang yang Harus Di-reimburse ke Kantor dan dibayarkan oleh{' '}
                  {metadata.financeName} untuk keperluan proyek ({formatRupiah(summary.totalProyek)}){' '}
                  <em className="italic font-normal">({terbilangRupiah(summary.totalProyek)})</em> serta keperluan mes / di luar proyek ({formatRupiah(summary.totalMes)}){' '}
                  <em className="italic font-normal">({terbilangRupiah(summary.totalMes)})</em> adalah sebesar{' '}
                  <span className="font-mono tabular-nums underline">
                    {formatRupiah(summary.totalPaidByFinance)}
                  </span>{' '}
                  <em className="italic font-normal">({terbilangRupiah(summary.totalPaidByFinance)})</em>.
                </>
              ) : (
                <>
                  Total Pembayaran &amp; Reimbursement Kantor (Sistem Dana Tetap): Dengan Saldo Awal Kas sebesar{' '}
                  <span className="font-mono tabular-nums">{formatRupiah(summary.openingBalance)}</span>, nominal yang dibayarkan oleh{' '}
                  {metadata.financeName} untuk keperluan proyek ({formatRupiah(summary.totalProyek)}){' '}
                  <em className="italic font-normal">({terbilangRupiah(summary.totalProyek)})</em> serta keperluan mes / di luar proyek ({formatRupiah(summary.totalMes)}){' '}
                  <em className="italic font-normal">({terbilangRupiah(summary.totalMes)})</em> tetap sebesar{' '}
                  <span className="font-mono tabular-nums underline">
                    {formatRupiah(summary.totalPaidByFinance)}
                  </span>{' '}
                  <em className="italic font-normal">({terbilangRupiah(summary.totalPaidByFinance)})</em>, agar saldo kas untuk periode selanjutnya tetap terjaga sebesar{' '}
                  <span className="font-mono tabular-nums">{formatRupiah(summary.nextPeriodBalance)}</span>.
                </>
              )}
            </div>

            <SignatureBlock
              picName={metadata.picName}
              financeName={metadata.financeName}
            />
          </article>
        )}

        {visibleSubReports.map((sub) => (
          <SubReportSheets
            key={sub.groupKey}
            sub={sub}
            summary={summary}
            onAssignReceipt={onAssignReceipt}
            onClearReceipt={onClearReceipt}
            onInspectPhoto={handleInspectPhoto}
          />
        ))}
      </div>

      <ReceiptLightbox
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
        onReplace={onAssignReceipt}
        onRemove={onClearReceipt}
      />
    </section>
  );
};


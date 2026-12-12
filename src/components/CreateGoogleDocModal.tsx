import React from 'react';
import { CheckCircle2, Download, ExternalLink, Loader2, Printer, X } from 'lucide-react';
import type { UnifiedReportSummary } from '../types/report';
import { formatRupiah } from '../utils/expenseLogic';
import { downloadWordForGoogleDocs } from '../utils/wordExport';

interface CreateGoogleDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: UnifiedReportSummary;
  userEmail: string | null;
  status: 'confirm' | 'creating' | 'success' | 'error';
  progressText: string;
  errorMessage: string | null;
  createdDocUrl: string | null;
  onConfirmCreate: () => void;
}

export const CreateGoogleDocModal: React.FC<CreateGoogleDocModalProps> = ({
  isOpen,
  onClose,
  summary,
  userEmail,
  status,
  progressText,
  errorMessage,
  createdDocUrl,
  onConfirmCreate,
}) => {
  if (!isOpen) return null;

  const isKetMode = summary.groupingMode === 'ket';
  const isSingleOnly = Boolean(summary.singleReportOnly && summary.subReports.length === 1);
  const reportCountLabel = isSingleOnly
    ? `1 laporan khusus ${summary.subReports[0].groupLabel}`
    : isKetMode
      ? `${summary.subReports.length} laporan per KET + Rekap Total`
      : '3 laporan (Rekap Total, Proyek, dan Mes)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-doc-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="create-doc-modal-title" className="text-sm sm:text-base font-semibold text-slate-900">
            {status === 'success'
              ? 'Dokumen Google Docs Berhasil Dibuat'
              : 'Konfirmasi Pembuatan Google Docs'}
          </h2>
          {status !== 'creating' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-sm">
          {status === 'confirm' && (
            <>
              <p className="text-xs text-slate-600 leading-relaxed">
                Aplikasi akan membuat 1 file Google Docs baru di akun Google Anda (
                <span className="font-semibold text-slate-900">{userEmail ?? 'Terhubung'}</span>) yang berisi {reportCountLabel} lengkap beserta tabel kronologis, kolom tanda tangan, dan kotak lampiran foto nota.
              </p>

              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Judul Dokumen</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {summary.metadata.documentTitle}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Saldo Awal Kas (Dana Tetap)</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(summary.openingBalance)}
                  </span>
                </div>
                {summary.subReports.map((sub, idx) => (
                  <div key={sub.groupKey} className="flex justify-between gap-4">
                    <span className="text-slate-500">
                      {isKetMode
                        ? `Laporan ${sub.groupLabel}`
                        : `Laporan ${idx + 1} (${sub.groupLabel})`}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {sub.items.length} item · {formatRupiah(sub.totalExpense)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-slate-200 flex justify-between gap-4 font-semibold text-[#0F4C81]">
                  <span>Total Dibayarkan Bu Amel</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(summary.totalPaidByFinance)}
                  </span>
                </div>
                <div className="flex justify-between gap-4 text-slate-600">
                  <span>Saldo Kas Periode Selanjutnya</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatRupiah(summary.nextPeriodBalance)}
                  </span>
                </div>
                <div className="flex justify-between gap-4 text-slate-500">
                  <span>Kotak Lampiran Nota</span>
                  <span className="font-mono tabular-nums">
                    {summary.totalAttachmentBoxes} kotak (maks 2/halaman)
                  </span>
                </div>
              </div>

              {summary.totalWithReceiptImage > 0 && (
                <div className="p-3.5 bg-[#EBF4FC]/60 border border-[#0F4C81]/20 rounded-md text-xs text-slate-700 space-y-2">
                  <p>
                    <span className="font-semibold text-[#0F4C81]">
                      {summary.totalWithReceiptImage} foto nota terpasang di aplikasi.
                    </span>{' '}
                    Foto lokal tampil otomatis saat Anda mencetak PDF atau mengunduh file .DOC (lalu dibuka di Google Docs). Di Google Docs API langsung, kotak kosong disiapkan agar foto dapat disisipkan.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        downloadWordForGoogleDocs(summary);
                      }}
                      className="inline-flex items-center gap-1.5 text-[#0F4C81] font-semibold hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Unduh .DOC (Dengan Foto Nota)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setTimeout(() => window.print(), 100);
                      }}
                      className="inline-flex items-center gap-1.5 text-[#0F4C81] font-semibold hover:underline cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cetak / Simpan PDF</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {status === 'creating' && (
            <div className="py-6 flex flex-col items-center text-center gap-3">
              <Loader2 className="w-8 h-8 text-[#0F4C81] animate-spin" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">{progressText}</p>
              <p className="text-xs text-slate-500">
                Mohon tunggu sebentar, sedang memformat tabel dan lampiran A4 di Google Docs...
              </p>
            </div>
          )}

          {status === 'success' && createdDocUrl && (
            <div className="py-3 space-y-4">
              <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-md">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs text-emerald-950 space-y-1">
                  <p className="font-semibold">
                    {isSingleOnly
                      ? `Laporan ${summary.subReports[0].groupLabel} telah siap di Google Docs Anda.`
                      : 'Dokumen laporan telah siap di Google Docs Anda.'}
                  </p>
                  <p>
                    Silakan buka dokumen untuk meninjau hasil akhir dan menyisipkan foto nota ke dalam kotak lampiran yang tersedia.
                  </p>
                </div>
              </div>

              <a
                href={createdDocUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md transition-colors"
              >
                <span>Buka Dokumen di Google Docs</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => downloadWordForGoogleDocs(summary)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unduh Versi .DOC (Dengan Foto Nota Terpasang)</span>
              </button>
            </div>
          )}

          {status === 'error' && (
            <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-red-900 space-y-1">
              <p className="font-semibold">Gagal membuat dokumen Google Docs</p>
              <p>{errorMessage}</p>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5 sm:gap-3">
          {status === 'confirm' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirmCreate}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md cursor-pointer"
              >
                Buat Dokumen Sekarang
              </button>
            </>
          )}
          {(status === 'success' || status === 'error') && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

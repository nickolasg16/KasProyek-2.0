import React from 'react';
import type { UnifiedReportSummary } from '../types/report';
import { formatRupiah } from '../utils/expenseLogic';

interface SummaryStripProps {
  summary: UnifiedReportSummary;
}

export const SummaryStrip: React.FC<SummaryStripProps> = ({ summary }) => {
  const isKetMode = summary.groupingMode === 'ket';
  const totalAttachmentPages = summary.subReports.reduce(
    (sum, sub) => sum + sub.attachmentPages.length,
    0
  );

  return (
    <section
      id="ringkasan-section"
      aria-label={isKetMode ? 'Ringkasan Keuangan Per KET' : 'Ringkasan Keuangan 3-in-1'}
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4">
        <div className="p-3.5 sm:p-5 border-b border-r lg:border-b-0 border-slate-200">
          <div className="text-[11px] sm:text-xs font-medium text-slate-500">
            Saldo Awal Kas · Dana Tetap
          </div>
          <div
            data-testid="summary-opening-balance"
            className="mt-1 sm:mt-1.5 text-base sm:text-xl lg:text-2xl font-semibold font-mono tabular-nums text-slate-900 truncate"
          >
            {formatRupiah(summary.openingBalance)}
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 leading-snug">
            {summary.openingBalance === 0
              ? 'Nol Rupiah · Reimburse penuh'
              : `Saldo tetap ${formatRupiah(summary.nextPeriodBalance)}`}
          </p>
        </div>

        {isKetMode ? (
          <>
            <div className="p-3.5 sm:p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Laporan Terpisah · Per KET
              </div>
              <div
                data-testid="summary-ket-count"
                className="mt-1 sm:mt-1.5 text-base sm:text-xl lg:text-2xl font-semibold font-mono tabular-nums text-slate-900 truncate"
              >
                {summary.subReports.length} Laporan
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500 leading-snug">
                {summary.totalAttachmentBoxes} item · {totalAttachmentPages} hal. nota
              </p>
            </div>

            <div className="p-3.5 sm:p-5 border-r border-slate-200">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Total Pengeluaran ({summary.subReports.length} KET)
              </div>
              <div
                data-testid="summary-total-combined"
                className="mt-1 sm:mt-1.5 text-base sm:text-xl lg:text-2xl font-semibold font-mono tabular-nums text-slate-900 truncate"
              >
                {formatRupiah(summary.totalCombinedExpense)}
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500 leading-snug">
                {summary.totalWithReceiptImage}/{summary.totalAttachmentBoxes} foto nota terpasang
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="p-3.5 sm:p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Laporan 1 · Proyek
              </div>
              <div
                data-testid="summary-total-proyek"
                className="mt-1 sm:mt-1.5 text-base sm:text-xl lg:text-2xl font-semibold font-mono tabular-nums text-slate-900 truncate"
              >
                {formatRupiah(summary.totalProyek)}
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500 leading-snug">
                {summary.proyek.items.length} item · {summary.proyek.attachmentPages.length} hal. nota
              </p>
            </div>

            <div className="p-3.5 sm:p-5 border-r border-slate-200">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Laporan 2 · Di Luar Proyek
              </div>
              <div
                data-testid="summary-total-mes"
                className="mt-1 sm:mt-1.5 text-base sm:text-xl lg:text-2xl font-semibold font-mono tabular-nums text-slate-900 truncate"
              >
                {formatRupiah(summary.totalMes)}
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500 leading-snug">
                {summary.mes.items.length} item · {summary.mes.attachmentPages.length} hal. nota
              </p>
            </div>
          </>
        )}

        <div className="p-3.5 sm:p-5 bg-[#EBF4FC]/60">
          <div className="text-[11px] sm:text-xs font-semibold text-[#0F4C81] truncate">
            Dibayarkan {summary.metadata.financeName.split('(')[0].trim()}
          </div>
          <div
            data-testid="summary-total-reimburse"
            className="mt-1 sm:mt-1.5 text-base sm:text-xl lg:text-2xl font-bold font-mono tabular-nums text-[#0F4C81] truncate"
          >
            {formatRupiah(summary.totalPaidByFinance)}
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-700 leading-snug">
            {summary.openingBalance === 0
              ? 'Total reimburse ke kantor'
              : `Saldo tetap ${formatRupiah(summary.nextPeriodBalance)}`}
          </p>
        </div>
      </div>

      {isKetMode && summary.subReports.length > 0 && (
        <div
          data-testid="summary-ket-breakdown"
          className="border-t border-slate-200 bg-slate-50/70 px-3.5 sm:px-5 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-5 gap-y-1.5 text-xs"
        >
          <span className="text-[11px] font-semibold text-slate-500">
            Rincian Per KET:
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {summary.subReports.map((sub) => (
              <div key={sub.groupKey} className="inline-flex items-baseline gap-1.5">
                <span className="font-semibold text-slate-900">{sub.groupLabel}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500 font-mono tabular-nums">
                  {sub.items.length} item
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0F4C81]">
                  {formatRupiah(sub.totalExpense)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};


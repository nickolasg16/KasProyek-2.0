import React from 'react';
import type { ExpenseItem, ReportMetadata, PeriodMode } from '../types/report';
import { formatRupiah } from '../utils/expenseLogic';
import { computeAutoPeriodLabel } from '../utils/periodUtils';

interface ReportMetadataPanelProps {
  metadata: ReportMetadata;
  items: ExpenseItem[];
  groupingMode?: 'ket' | 'scope';
  subReportCount?: number;
  onChange: (updated: ReportMetadata) => void;
}

export const ReportMetadataPanel: React.FC<ReportMetadataPanelProps> = ({
  metadata,
  items,
  groupingMode = 'scope',
  subReportCount = 2,
  onChange,
}) => {
  const isKetMode = groupingMode === 'ket';
  const handleStringField = (
    field: Exclude<keyof ReportMetadata, 'openingBalance' | 'periodMode'>,
    value: string
  ) => {
    onChange({ ...metadata, [field]: value });
  };

  const handlePeriodModeChange = (mode: PeriodMode) => {
    if (mode === 'auto') {
      const autoLabel = computeAutoPeriodLabel(items);
      onChange({ ...metadata, periodMode: 'auto', periodLabel: autoLabel });
    } else {
      onChange({ ...metadata, periodMode: 'manual' });
    }
  };

  const handleOpeningBalanceChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    const numeric = digitsOnly ? Number.parseInt(digitsOnly, 10) : 0;
    onChange({ ...metadata, openingBalance: Number.isFinite(numeric) ? numeric : 0 });
  };

  return (
    <section
      id="informasi-laporan"
      aria-labelledby="informasi-laporan-heading"
      className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
        <div>
          <h2
            id="informasi-laporan-heading"
            className="text-base font-semibold text-slate-900"
          >
            {isKetMode
              ? 'Identitas Proyek, Saldo Kas & Penandatangan'
              : 'Identitas Proyek, Mes, Saldo Kas & Penandatangan'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isKetMode
              ? `Informasi ini tampil pada Halaman 1 Rekap Total dan seluruh ${subReportCount} laporan per kode KET (hanya tanda tangan Anda & Bu Amel).`
              : 'Informasi ini tampil pada Halaman 1 Rekap Total, Laporan Proyek, dan Laporan Mes (hanya tanda tangan Anda & Bu Amel).'}
          </p>
        </div>
        <span className="text-xs font-medium text-slate-700 font-mono tabular-nums">
          Saldo Kas Tetap: {formatRupiah(metadata.openingBalance)}
        </span>
      </div>

      <div className="mt-4 sm:mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="lg:col-span-2">
          <label
            htmlFor="meta-doc-title"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Judul Dokumen Google Docs
          </label>
          <input
            id="meta-doc-title"
            type="text"
            value={metadata.documentTitle}
            onChange={(e) => handleStringField('documentTitle', e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            placeholder="Laporan Pengeluaran Kas & Reimbursement Proyek + Mes"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label
              htmlFor="meta-period"
              className="block text-xs font-medium text-slate-700"
            >
              Periode Laporan
            </label>
            <div
              role="group"
              aria-label="Pilih mode periode laporan"
              className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded text-[11px]"
            >
              <button
                type="button"
                onClick={() => handlePeriodModeChange('auto')}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  metadata.periodMode === 'auto'
                    ? 'bg-[#0F4C81] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Otomatis
              </button>
              <button
                type="button"
                onClick={() => handlePeriodModeChange('manual')}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  metadata.periodMode === 'manual'
                    ? 'bg-[#0F4C81] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual
              </button>
            </div>
          </div>
          <input
            id="meta-period"
            type="text"
            value={metadata.periodLabel}
            disabled={metadata.periodMode === 'auto'}
            onChange={(e) => handleStringField('periodLabel', e.target.value)}
            className={`w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81] ${
              metadata.periodMode === 'auto'
                ? 'bg-slate-50 text-slate-700 font-medium border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-900 border-slate-300'
            }`}
            placeholder="01 Desember – 10 Desember 2026"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            {metadata.periodMode === 'auto'
              ? 'Periode dihitung otomatis dari tanggal transaksi terawal dan terbaru.'
              : 'Mode manual aktif. Ketik bebas label periode laporan.'}
          </p>
        </div>

        <div>
          <label
            htmlFor="meta-project-code"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Kode Proyek (Nama File PDF)
          </label>
          <input
            id="meta-project-code"
            type="text"
            value={metadata.projectCode ?? ''}
            onChange={(e) => handleStringField('projectCode', e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            placeholder="CRG"
          />
        </div>

        <div>
          <label
            htmlFor="meta-project-name"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            {isKetMode ? 'Nama Proyek' : 'Nama Proyek (Laporan 1)'}
          </label>
          <input
            id="meta-project-name"
            type="text"
            value={metadata.projectName}
            onChange={(e) => handleStringField('projectName', e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
          />
        </div>

        <div>
          <label
            htmlFor="meta-mes-location"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            {isKetMode
              ? 'Lokasi / Unit Mes (Mode Non-KET)'
              : 'Lokasi / Unit Mes (Laporan 2)'}
          </label>
          <input
            id="meta-mes-location"
            type="text"
            value={metadata.mesLocation}
            onChange={(e) => handleStringField('mesLocation', e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label
              htmlFor="meta-opening-balance"
              className="block text-xs font-medium text-slate-700"
            >
              Saldo Awal Kas (Rp)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ ...metadata, openingBalance: 2000000 })}
                className={`px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-[11px] font-mono rounded border cursor-pointer transition-colors ${
                  metadata.openingBalance === 2000000
                    ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                    : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                Rp 2 Juta
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...metadata, openingBalance: 0 })}
                className={`px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-[11px] font-mono rounded border cursor-pointer transition-colors ${
                  metadata.openingBalance === 0
                    ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                    : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                Rp 0
              </button>
            </div>
          </div>
          <input
            id="meta-opening-balance"
            type="number"
            min={0}
            step={1000}
            value={metadata.openingBalance}
            onChange={(e) => handleOpeningBalanceChange(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Pembayaran kantor tetap = total pengeluaran agar saldo periode selanjutnya tetap {formatRupiah(metadata.openingBalance)}.
          </p>
        </div>

        <div>
          <label
            htmlFor="meta-pic"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Dibuat Oleh — Saya (PIC / Pelapor)
          </label>
          <input
            id="meta-pic"
            type="text"
            value={metadata.picName}
            onChange={(e) => handleStringField('picName', e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="meta-finance"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Diperiksa & Dibayarkan Oleh — Finance Kantor
          </label>
          <input
            id="meta-finance"
            type="text"
            value={metadata.financeName}
            onChange={(e) => handleStringField('financeName', e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
          />
        </div>
      </div>
    </section>
  );
};

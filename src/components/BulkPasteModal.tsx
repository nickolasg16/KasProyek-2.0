import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { ExpenseItem } from '../types/report';
import { formatRupiah, formatTanggalIndo, parseBulkExpenses } from '../utils/expenseLogic';
import { SAMPLE_PASTE_TEXT } from '../data/sampleData';

interface BulkPasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (items: ExpenseItem[], mode: 'append' | 'replace') => void;
}

export const BulkPasteModal: React.FC<BulkPasteModalProps> = ({
  isOpen,
  onClose,
  onApply,
}) => {
  const [rawText, setRawText] = useState(SAMPLE_PASTE_TEXT);
  const [mode, setMode] = useState<'append' | 'replace'>('replace');

  const parsed = useMemo(() => parseBulkExpenses(rawText), [rawText]);

  const ketSummary = useMemo(() => {
    const groups = new Map<string, { count: number; total: number }>();
    for (const item of parsed.items) {
      const key = item.ketCode?.trim() || 'Tanpa KET';
      const existing = groups.get(key) ?? { count: 0, total: 0 };
      existing.count += 1;
      existing.total += item.amount;
      groups.set(key, existing);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === 'Tanpa KET') return 1;
      if (b === 'Tanpa KET') return -1;
      return a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });
    });
  }, [parsed.items]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (parsed.items.length === 0) return;
    onApply(parsed.items, mode);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-paste-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col shadow-xl">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-start sm:items-center justify-between gap-2">
          <div>
            <h2 id="bulk-paste-title" className="text-sm sm:text-base font-semibold text-slate-900">
              Tempel Daftar Rincian Transaksi (Excel / Notion / Teks Bebas)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mendukung langsung format tabel 7 kolom (<span className="font-mono">Date | Spending/Income | Category | Payment Method | Amount | Memo | KET</span>). Baris header dan ringkasan grup (<span className="font-mono">KET: ... / Jumlah / Sum / Count</span>) dilewati otomatis, dan setiap kode <span className="font-mono">KET</span> (mis. <span className="font-mono">K12</span>, <span className="font-mono">K13</span>, <span className="font-mono">K13 A &amp; K14</span>) dipisah menjadi laporan masing-masing.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela tempel transaksi"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="bulk-paste-textarea"
                className="block text-xs font-medium text-slate-700"
              >
                Tempel Data Tabel atau Catatan Transaksi di Sini
              </label>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setRawText(SAMPLE_PASTE_TEXT)}
                  className="text-[#0F4C81] hover:underline font-medium cursor-pointer"
                >
                  Muat Contoh Tabel K17 & K17 A
                </button>
                <button
                  type="button"
                  onClick={() => setRawText('')}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Kosongkan Teks
                </button>
              </div>
            </div>
            <textarea
              id="bulk-paste-textarea"
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Tempel langsung dari Notion / Excel / Google Sheets:\nDate\tSpending/Income\tCategory\tPayment Method\tAmount\tMemo\tKET\n06/11/2026\tSpending\tTools\tDebit card\tRp920.000\tservis pompa andakasa\tK12`}
              className="w-full px-3 py-2.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paste-mode"
                  checked={mode === 'replace'}
                  onChange={() => setMode('replace')}
                />
                <span>Ganti seluruh daftar dengan data ini</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paste-mode"
                  checked={mode === 'append'}
                  onChange={() => setMode('append')}
                />
                <span>Tambahkan ke daftar saat ini</span>
              </label>
            </div>

            <span className="text-xs font-medium text-slate-600 font-mono tabular-nums">
              Terbaca: {parsed.items.length} transaksi
              {parsed.skippedSummaryRows > 0
                ? ` · ${parsed.skippedSummaryRows} baris judul/ringkasan dilewati`
                : ''}
              {parsed.warnings.length > 0
                ? ` · ${parsed.warnings.length} baris perlu dicek`
                : ''}
            </span>
          </div>

          {parsed.items.length > 0 && (
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
                <span>Pratinjau Hasil Pembacaan Otomatis</span>
                {ketSummary.length > 0 && (
                  <span className="font-normal text-slate-600 font-mono tabular-nums">
                    {ketSummary
                      .map(([k, info]) => `${k}: ${info.count} (${formatRupiah(info.total)})`)
                      .join(' · ')}
                  </span>
                )}
              </div>
              <div className="max-h-56 overflow-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                      <th className="py-1.5 px-3">Tanggal</th>
                      <th className="py-1.5 px-3">KET (Laporan)</th>
                      <th className="py-1.5 px-3">Kategori</th>
                      <th className="py-1.5 px-3">Keterangan / Memo</th>
                      <th className="py-1.5 px-3 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsed.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-1.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {formatTanggalIndo(item.date)}
                        </td>
                        <td className="py-1.5 px-3 font-mono font-medium text-[#0F4C81] whitespace-nowrap">
                          {item.ketCode ?? (item.scope === 'proyek' ? 'Proyek' : 'Mes')}
                        </td>
                        <td className="py-1.5 px-3 text-slate-600 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-1.5 px-3 text-slate-900">{item.description}</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatRupiah(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {parsed.warnings.length > 0 && (
            <div className="border border-amber-200 bg-amber-50 rounded-md p-3 text-xs text-amber-900">
              <p className="font-semibold mb-1">
                Baris yang belum terbaca otomatis ({parsed.warnings.length}):
              </p>
              <ul className="space-y-0.5 list-disc pl-4">
                {parsed.warnings.map((w) => (
                  <li key={w.lineNumber}>
                    Baris {w.lineNumber}: "{w.rawLine}" — {w.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-200 flex items-center justify-end gap-2.5 sm:gap-3 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={parsed.items.length === 0}
            onClick={handleConfirm}
            className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] disabled:opacity-50 rounded-md cursor-pointer"
          >
            Proses & Terapkan ({parsed.items.length})
          </button>
        </div>
      </div>
    </div>
  );
};

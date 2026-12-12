import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  ClipboardPaste,
  Eye,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ExpenseItem, ExpenseScope } from '../types/report';
import {
  formatRupiah,
  formatTanggalIndo,
  getDistinctKetCodes,
  normalizeKetCode,
  sortTransactionsChronologically,
} from '../utils/expenseLogic';
import { compressReceiptImage } from '../utils/imageUtils';
import { ReceiptLightbox, type LightboxItemInfo } from './ReceiptLightbox';

interface ExpenseLedgerProps {
  items: ExpenseItem[];
  onAddItem: (item: Omit<ExpenseItem, 'id'>) => void;
  onUpdateItem: (id: string, patch: Partial<ExpenseItem>) => void;
  onDeleteItem: (id: string) => void;
  onAssignReceipt: (itemId: string, dataUrl: string, fileName: string) => void;
  onClearReceipt: (itemId: string) => void;
  onOpenBulkPaste: () => void;
  onOpenReceiptMatcher: () => void;
  onClearAll: () => void;
  onLoadSample: () => void;
}

const DEFAULT_CATEGORIES = [
  'Tools',
  'Material Proyek',
  'Operasional Proyek',
  'Transportasi & Logistik',
  'Upah & Jasa',
  'Keperluan Rumah Tangga',
  'Laundry',
  'Utilitas & Listrik',
  'Kebutuhan Harian Mes',
  'Perlengkapan & Kebersihan Mes',
  'Lain-lain',
];

export const ExpenseLedger: React.FC<ExpenseLedgerProps> = ({
  items,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onAssignReceipt,
  onClearReceipt,
  onOpenBulkPaste,
  onOpenReceiptMatcher,
  onClearAll,
  onLoadSample,
}) => {
  const [filterKey, setFilterKey] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxItemInfo | null>(null);

  // Inline new-item form state
  const [newDate, setNewDate] = useState('2026-12-09');
  const [newRef, setNewRef] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('Tools');
  const [newScope, setNewScope] = useState<ExpenseScope>('proyek');
  const [newKet, setNewKet] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const distinctKetCodes = useMemo(() => getDistinctKetCodes(items), [items]);
  const hasKetGrouping = distinctKetCodes.length > 0;
  const ungroupedCount = useMemo(
    () => items.filter((item) => !normalizeKetCode(item.ketCode)).length,
    [items]
  );

  useEffect(() => {
    if (filterKey.startsWith('ket:')) {
      const targetKet = filterKey.slice(4);
      if (!distinctKetCodes.includes(targetKet)) {
        setFilterKey('all');
      }
    } else if (filterKey === '__tanpa_ket__' && ungroupedCount === 0) {
      setFilterKey('all');
    } else if ((filterKey === 'proyek' || filterKey === 'mes') && hasKetGrouping) {
      setFilterKey('all');
    }
  }, [filterKey, distinctKetCodes, ungroupedCount, hasKetGrouping]);

  const sortedItems = useMemo(() => {
    const chrono = sortTransactionsChronologically(items);
    return chrono.filter((item) => {
      if (filterKey === 'proyek' && item.scope !== 'proyek') return false;
      if (filterKey === 'mes' && item.scope !== 'mes') return false;
      if (filterKey === '__tanpa_ket__' && normalizeKetCode(item.ketCode) !== '') return false;
      if (filterKey.startsWith('ket:')) {
        const targetKet = filterKey.slice(4);
        if (normalizeKetCode(item.ketCode) !== targetKet) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.description.toLowerCase().includes(q) ||
          item.referenceNo.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.ketCode ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, filterKey, searchQuery]);

  const handleScopeSelectForNew = (scope: ExpenseScope) => {
    setNewScope(scope);
    if (scope === 'mes' && (newCategory === 'Tools' || newCategory === 'Material Proyek')) {
      setNewCategory('Keperluan Rumah Tangga');
    } else if (scope === 'proyek' && newCategory === 'Keperluan Rumah Tangga') {
      setNewCategory('Tools');
    }
  };

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number.parseInt(newAmount.replace(/\D/g, ''), 10);
    if (!newDate) {
      setFormError('Tanggal transaksi wajib diisi.');
      return;
    }
    if (!newDesc.trim()) {
      setFormError('Keterangan pengeluaran wajib diisi.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Masukkan nominal pengeluaran lebih dari Rp 0.');
      return;
    }

    setFormError(null);
    const cleanedKet = normalizeKetCode(newKet).slice(0, 40);
    const refPrefix = cleanedKet
      ? cleanedKet.toUpperCase().replace(/\s+/g, '')
      : newScope === 'proyek'
        ? 'NT-PRY'
        : 'NT-MES';
    const refFallback =
      newRef.trim() || `${refPrefix}-${String(items.length + 1).padStart(3, '0')}`;

    onAddItem({
      date: newDate,
      referenceNo: refFallback,
      description: newDesc.trim(),
      category: newCategory,
      amount: numericAmount,
      scope: newScope,
      ketCode: cleanedKet || undefined,
    });

    setNewRef('');
    setNewDesc('');
    setNewAmount('');
  };

  const handleRowReceiptUpload = async (itemId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    try {
      const compressed = await compressReceiptImage(files[0]);
      onAssignReceipt(itemId, compressed.dataUrl, compressed.fileName);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah gambar nota.');
    }
  };

  const openItemLightbox = (item: ExpenseItem) => {
    if (!item.receiptImage) return;
    setLightboxPhoto({
      itemId: item.id,
      src: item.receiptImage,
      title: `${item.description} (${formatRupiah(item.amount)})`,
      subtitle: `${formatTanggalIndo(item.date)} · Ref: ${item.referenceNo}`,
    });
  };

  const proyekCount = items.filter((i) => i.scope === 'proyek').length;
  const mesCount = items.filter((i) => i.scope === 'mes').length;
  const attachedCount = items.filter((i) => Boolean(i.receiptImage)).length;

  return (
    <section
      id="daftar-transaksi"
      aria-labelledby="daftar-transaksi-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-4">
        <div>
          <h2
            id="daftar-transaksi-heading"
            className="text-base font-semibold text-slate-900"
          >
            Daftar Rincian Pengeluaran Kas
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 flex items-start sm:items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              Diurutkan kronologis · Mendukung tempel tabel Notion/Excel &amp; unggah foto nota langsung per transaksi
            </span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenBulkPaste}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F4C81] bg-[#EBF4FC] hover:bg-[#DCEBFA] border border-[#0F4C81]/20 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tempel Rincian Transaksi</span>
          </button>

          <button
            type="button"
            onClick={onOpenReceiptMatcher}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#0F4C81]" aria-hidden="true" />
            <span>Kelola Foto Nota ({attachedCount}/{items.length})</span>
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Kosongkan Daftar
            </button>
          )}
        </div>
      </div>

      {/* Add Transaction Inline Form */}
      <form
        onSubmit={handleSubmitNew}
        className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-200 space-y-3"
        aria-label="Tambah transaksi baru"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-2">
            <label htmlFor="new-date" className="block text-xs font-medium text-slate-700 mb-1">
              Tanggal
            </label>
            <input
              id="new-date"
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md font-mono"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="new-scope" className="block text-xs font-medium text-slate-700 mb-1">
              Kegunaan Laporan
            </label>
            <select
              id="new-scope"
              value={newScope}
              onChange={(e) => handleScopeSelectForNew(e.target.value as ExpenseScope)}
              className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md"
            >
              <option value="proyek">Keperluan Proyek</option>
              <option value="mes">Keperluan Mes</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="new-ref" className="block text-xs font-medium text-slate-700 mb-1">
              No. Nota / Ref
            </label>
            <input
              id="new-ref"
              type="text"
              value={newRef}
              onChange={(e) => setNewRef(e.target.value)}
              placeholder="Otomatis / K17-01"
              className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md font-mono"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="new-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Keterangan Pengeluaran / Memo
            </label>
            <input
              id="new-desc"
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Contoh: uang bensin avanza (k17) / listrik mes andakasa"
              className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="new-amount" className="block text-xs font-medium text-slate-700 mb-1">
              Nominal (Rp)
            </label>
            <input
              id="new-amount"
              type="text"
              inputMode="numeric"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="150000"
              className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="new-cat" className="text-xs font-medium text-slate-700 whitespace-nowrap">
                Kategori:
              </label>
              <select
                id="new-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
              >
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="new-ket" className="text-xs font-medium text-slate-700 whitespace-nowrap">
                KET (Opsional):
              </label>
              <input
                id="new-ket"
                type="text"
                maxLength={40}
                list="ledger-ket-options"
                value={newKet}
                onChange={(e) => setNewKet(e.target.value)}
                placeholder="Mis. K12 / K13"
                className="min-h-[44px] sm:min-h-0 w-36 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono text-slate-800"
              />
            </div>
            <datalist id="ledger-ket-options">
              {distinctKetCodes.map((ket) => (
                <option key={ket} value={ket} />
              ))}
            </datalist>
            {formError && (
              <p role="alert" className="text-xs font-medium text-red-700 sm:ml-2 w-full sm:w-auto">
                {formError}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="min-h-[44px] sm:min-h-0 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Transaksi</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Toolbar */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
        <div
          role="group"
          aria-label="Filter kelompok laporan pengeluaran"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start max-w-full overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setFilterKey('all')}
            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              filterKey === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua ({items.length})
          </button>
          {hasKetGrouping ? (
            <>
              {distinctKetCodes.map((ket) => {
                const key = `ket:${ket}`;
                const count = items.filter((it) => normalizeKetCode(it.ketCode) === ket).length;
                return (
                  <button
                    key={ket}
                    type="button"
                    onClick={() => setFilterKey(key)}
                    className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      filterKey === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ket} ({count})
                  </button>
                );
              })}
              {ungroupedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterKey('__tanpa_ket__')}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    filterKey === '__tanpa_ket__'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tanpa KET ({ungroupedCount})
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setFilterKey('proyek')}
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filterKey === 'proyek'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Proyek ({proyekCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterKey('mes')}
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filterKey === 'mes'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mes / Non-Proyek ({mesCount})
              </button>
            </>
          )}
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="ledger-search" className="sr-only">
            Cari keterangan atau nomor nota
          </label>
          <input
            id="ledger-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari memo, kategori, atau KET..."
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          />
        </div>
      </div>

      {uploadError && (
        <div role="alert" className="px-4 sm:px-6 py-2 bg-red-50 border-b border-red-200 text-xs text-red-800">
          {uploadError}
        </div>
      )}

      {/* Table / Mobile Card List or Empty State */}
      {items.length === 0 ? (
        <div className="p-8 sm:p-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            Belum ada rincian pengeluaran kas
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Tempel daftar transaksi dari Notion/Excel/WhatsApp, tambahkan satu per satu melalui formulir di atas, atau muat contoh data proyek dan Mes Andakasa.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenBulkPaste}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md cursor-pointer"
            >
              Tempel Daftar Transaksi
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Muat Contoh Data
            </button>
          </div>
        </div>
      ) : sortedItems.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          Tidak ada transaksi yang cocok dengan filter atau pencarian saat ini.
        </div>
      ) : (
        <>
          {/* Mobile Card Ledger (< md) */}
          <div className="md:hidden divide-y divide-slate-200">
            {sortedItems.map((item, idx) => (
              <div key={item.id} className="p-4 space-y-3 bg-white">
                {/* Top Meta Row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono font-semibold text-slate-500 shrink-0">
                      #{idx + 1}
                    </span>
                    <select
                      aria-label={`Kegunaan untuk ${item.description}`}
                      value={item.scope}
                      onChange={(e) =>
                        onUpdateItem(item.id, { scope: e.target.value as ExpenseScope })
                      }
                      className={`min-h-[38px] text-xs font-semibold bg-slate-50 border border-slate-200 rounded px-2 py-1 cursor-pointer ${
                        item.scope === 'proyek' ? 'text-[#0F4C81]' : 'text-amber-800'
                      }`}
                    >
                      <option value="proyek">Proyek{item.ketCode && item.scope === 'proyek' ? ` (${item.ketCode})` : ''}</option>
                      <option value="mes">Mes{item.ketCode && item.scope === 'mes' ? ` (${item.ketCode})` : ' (Non-Proyek)'}</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="date"
                      aria-label={`Tanggal untuk ${item.description}`}
                      value={item.date}
                      onChange={(e) => onUpdateItem(item.id, { date: e.target.value })}
                      className="min-h-[38px] font-mono text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Hapus transaksi ${item.description}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Editable Description */}
                <div>
                  <input
                    type="text"
                    aria-label={`Keterangan untuk ${item.referenceNo}`}
                    value={item.description}
                    onChange={(e) =>
                      onUpdateItem(item.id, { description: e.target.value })
                    }
                    className="w-full min-h-[42px] text-sm font-semibold text-slate-900 bg-slate-50/70 border border-slate-200 focus:border-[#0F4C81] focus:bg-white rounded-md px-2.5 py-1.5"
                  />
                </div>

                {/* Ref + Category + KET */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                      KET
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      list="ledger-ket-options"
                      aria-label={`Kode KET untuk ${item.description}`}
                      value={item.ketCode ?? ''}
                      placeholder="-"
                      onChange={(e) =>
                        onUpdateItem(item.id, {
                          ketCode: e.target.value ? e.target.value.slice(0, 40) : undefined,
                        })
                      }
                      className="w-full min-h-[38px] font-mono text-xs text-[#0F4C81] font-medium bg-white border border-slate-200 rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                      No. Nota / Ref
                    </label>
                    <input
                      type="text"
                      aria-label={`Nomor nota untuk ${item.description}`}
                      value={item.referenceNo}
                      onChange={(e) =>
                        onUpdateItem(item.id, { referenceNo: e.target.value })
                      }
                      className="w-full min-h-[38px] font-mono text-xs text-slate-700 bg-white border border-slate-200 rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                      Kategori
                    </label>
                    <input
                      type="text"
                      aria-label={`Kategori untuk ${item.description}`}
                      value={item.category}
                      onChange={(e) =>
                        onUpdateItem(item.id, { category: e.target.value })
                      }
                      className="w-full min-h-[38px] text-xs text-slate-700 bg-white border border-slate-200 rounded px-2 py-1"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-medium text-slate-500">
                      Nominal (Rp)
                    </label>
                    <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(item.amount)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    aria-label={`Nominal rupiah untuk ${item.description}`}
                    value={item.amount}
                    onChange={(e) =>
                      onUpdateItem(item.id, {
                        amount: Math.max(0, Number.parseInt(e.target.value || '0', 10)),
                      })
                    }
                    className="w-full min-h-[38px] text-right font-mono tabular-nums text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded px-2 py-1"
                  />
                </div>

                {/* Photo Nota Block — Big Preview + Direct Camera/Gallery Upload */}
                <div className="pt-1">
                  {item.receiptImage ? (
                    <div className="border border-slate-200 rounded-md overflow-hidden bg-slate-50">
                      <button
                        type="button"
                        onClick={() => openItemLightbox(item)}
                        className="w-full relative block bg-white cursor-pointer"
                        aria-label={`Lihat penuh foto nota untuk ${item.description}`}
                      >
                        <img
                          src={item.receiptImage}
                          alt={`Nota ${item.description}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-44 object-contain bg-white"
                        />
                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900/75 text-white text-[11px] font-medium">
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>Ketuk untuk perbesar</span>
                        </span>
                      </button>
                      <div className="p-2 border-t border-slate-200 bg-white grid grid-cols-3 gap-2">
                        <label className="min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-medium text-[#0F4C81] bg-[#EBF4FC] rounded cursor-pointer px-2">
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Kamera</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            aria-label={`Foto kamera baru untuk ${item.description}`}
                            onChange={(e) => {
                              void handleRowReceiptUpload(item.id, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <label className="min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded cursor-pointer px-2">
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Galeri</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            aria-label={`Ganti dari galeri untuk ${item.description}`}
                            onChange={(e) => {
                              void handleRowReceiptUpload(item.id, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => onClearReceipt(item.id)}
                          aria-label={`Lepas foto nota untuk ${item.description}`}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-medium text-red-700 bg-red-50/70 border border-red-200 rounded cursor-pointer px-2"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F4C81] bg-[#EBF4FC] border border-[#0F4C81]/25 rounded-md cursor-pointer">
                        <Camera className="w-4 h-4" aria-hidden="true" />
                        <span>Ambil Foto</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          aria-label={`Ambil foto kamera nota untuk ${item.description}`}
                          onChange={(e) => {
                            void handleRowReceiptUpload(item.id, e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <label className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-md cursor-pointer">
                        <ImagePlus className="w-4 h-4" aria-hidden="true" />
                        <span>Pilih Galeri</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          aria-label={`Upload foto nota dari galeri untuk ${item.description}`}
                          onChange={(e) => {
                            void handleRowReceiptUpload(item.id, e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Dense Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3 w-10 text-center">No</th>
                  <th className="py-2.5 px-2.5 w-32">Tanggal</th>
                  <th className="py-2.5 px-2.5 w-32">KET (Laporan)</th>
                  <th className="py-2.5 px-2.5 w-32">Kegunaan</th>
                  <th className="py-2.5 px-2.5 w-28">No. Nota/Ref</th>
                  <th className="py-2.5 px-2.5 min-w-[200px]">Keterangan / Memo</th>
                  <th className="py-2.5 px-2.5 w-36">Kategori</th>
                  <th className="py-2.5 px-3 w-32 text-right">Jumlah (Rp)</th>
                  <th className="py-2.5 px-3 w-40">Bukti Nota</th>
                  <th className="py-2.5 px-2.5 w-12 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {sortedItems.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono tabular-nums text-slate-700">
                      <input
                        type="date"
                        aria-label={`Tanggal untuk ${item.description}`}
                        value={item.date}
                        onChange={(e) => onUpdateItem(item.id, { date: e.target.value })}
                        className="bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F4C81] focus:bg-white rounded px-1.5 py-1 text-xs w-full"
                      />
                      <span className="sr-only">{formatTanggalIndo(item.date)}</span>
                    </td>
                    <td className="py-2.5 px-2.5">
                      <input
                        type="text"
                        maxLength={40}
                        list="ledger-ket-options"
                        aria-label={`Kode KET untuk ${item.description}`}
                        value={item.ketCode ?? ''}
                        placeholder="-"
                        onChange={(e) =>
                          onUpdateItem(item.id, {
                            ketCode: e.target.value ? e.target.value.slice(0, 40) : undefined,
                          })
                        }
                        className="font-mono text-xs font-medium bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F4C81] focus:bg-white rounded px-1.5 py-1 w-full text-[#0F4C81]"
                      />
                    </td>
                    <td className="py-2.5 px-2.5">
                      <select
                        aria-label={`Kegunaan untuk ${item.description}`}
                        value={item.scope}
                        onChange={(e) =>
                          onUpdateItem(item.id, { scope: e.target.value as ExpenseScope })
                        }
                        className={`text-xs font-medium bg-transparent border border-slate-200 rounded px-2 py-1 cursor-pointer w-full ${
                          item.scope === 'proyek' ? 'text-[#0F4C81]' : 'text-amber-800'
                        }`}
                      >
                        <option value="proyek">Proyek</option>
                        <option value="mes">Mes</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-2.5">
                      <input
                        type="text"
                        aria-label={`Nomor nota untuk ${item.description}`}
                        value={item.referenceNo}
                        onChange={(e) =>
                          onUpdateItem(item.id, { referenceNo: e.target.value })
                        }
                        className="font-mono text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F4C81] focus:bg-white rounded px-1.5 py-1 w-full text-slate-700"
                      />
                    </td>
                    <td className="py-2.5 px-2.5">
                      <input
                        type="text"
                        aria-label={`Keterangan untuk ${item.referenceNo}`}
                        value={item.description}
                        onChange={(e) =>
                          onUpdateItem(item.id, { description: e.target.value })
                        }
                        className="text-xs font-medium bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F4C81] focus:bg-white rounded px-1.5 py-1 w-full text-slate-900"
                      />
                    </td>
                    <td className="py-2.5 px-2.5">
                      <input
                        type="text"
                        aria-label={`Kategori untuk ${item.description}`}
                        value={item.category}
                        onChange={(e) =>
                          onUpdateItem(item.id, { category: e.target.value })
                        }
                        className="text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F4C81] focus:bg-white rounded px-1.5 py-1 w-full text-slate-600"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      <input
                        type="number"
                        min={0}
                        step={500}
                        aria-label={`Nominal rupiah untuk ${item.description}`}
                        value={item.amount}
                        onChange={(e) =>
                          onUpdateItem(item.id, {
                            amount: Math.max(0, Number.parseInt(e.target.value || '0', 10)),
                          })
                        }
                        className="text-right font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F4C81] focus:bg-white rounded px-1.5 py-1 w-24 text-slate-900"
                      />
                      <div className="text-[11px] text-slate-400 pr-1.5">
                        {formatRupiah(item.amount)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {item.receiptImage ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openItemLightbox(item)}
                            aria-label={`Lihat penuh foto nota untuk ${item.description}`}
                            className="shrink-0 rounded border border-slate-300 overflow-hidden bg-slate-100 hover:ring-2 hover:ring-[#0F4C81]/30 cursor-pointer"
                          >
                            <img
                              src={item.receiptImage}
                              alt={`Nota ${item.description}`}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 object-cover"
                            />
                          </button>
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => openItemLightbox(item)}
                              className="text-[11px] font-medium text-slate-700 hover:text-[#0F4C81] block truncate cursor-pointer"
                            >
                              Lihat
                            </button>
                            <label className="text-[11px] font-medium text-[#0F4C81] hover:underline cursor-pointer block truncate">
                              Ganti
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                aria-label={`Ganti foto nota untuk ${item.description}`}
                                onChange={(e) => {
                                  void handleRowReceiptUpload(item.id, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => onClearReceipt(item.id)}
                              aria-label={`Lepas foto nota untuk ${item.description}`}
                              className="text-[11px] text-slate-500 hover:text-red-700 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-[#EBF4FC] hover:text-[#0F4C81] border border-slate-200 rounded cursor-pointer whitespace-nowrap">
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload Nota</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            aria-label={`Upload foto nota untuk ${item.description}`}
                            onChange={(e) => {
                              void handleRowReceiptUpload(item.id, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`Hapus transaksi ${item.description}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ReceiptLightbox
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
        onReplace={onAssignReceipt}
        onRemove={onClearReceipt}
      />
    </section>
  );
};


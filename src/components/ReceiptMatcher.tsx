import React, { useMemo, useRef, useState } from 'react';
import { Camera, Eye, ImagePlus, Trash2, Upload, X } from 'lucide-react';
import type { ExpenseItem, UnmatchedReceiptPhoto } from '../types/report';
import {
  formatRupiah,
  formatTanggalIndo,
  getDistinctKetCodes,
  normalizeKetCode,
  sortTransactionsChronologically,
} from '../utils/expenseLogic';
import { compressReceiptImage } from '../utils/imageUtils';
import { ReceiptLightbox, type LightboxItemInfo } from './ReceiptLightbox';

interface ReceiptMatcherProps {
  items: ExpenseItem[];
  unmatchedPhotos: UnmatchedReceiptPhoto[];
  onAddUnmatchedPhotos: (photos: UnmatchedReceiptPhoto[]) => void;
  onRemoveUnmatchedPhoto: (photoId: string) => void;
  onAssignReceipt: (
    itemId: string,
    dataUrl: string,
    fileName: string,
    removeFromQueueId?: string
  ) => void;
  onClearReceipt: (itemId: string) => void;
}

type MatcherFilter = string;

export const ReceiptMatcher: React.FC<ReceiptMatcherProps> = ({
  items,
  unmatchedPhotos,
  onAddUnmatchedPhotos,
  onRemoveUnmatchedPhoto,
  onAssignReceipt,
  onClearReceipt,
}) => {
  const [filter, setFilter] = useState<MatcherFilter>('all');
  const [selectedQueuePhotoId, setSelectedQueuePhotoId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingBulk, setIsDraggingBulk] = useState(false);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxItemInfo | null>(null);

  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const cameraBulkInputRef = useRef<HTMLInputElement | null>(null);

  const distinctKetCodes = useMemo(() => getDistinctKetCodes(items), [items]);
  const hasKetGrouping = distinctKetCodes.length > 0;
  const sortedItems = useMemo(() => sortTransactionsChronologically(items), [items]);

  const filteredItems = useMemo(() => {
    return sortedItems.filter((item) => {
      if (filter === 'missing') return !item.receiptImage;
      if (filter === 'attached') return Boolean(item.receiptImage);
      if (filter === 'proyek') return item.scope === 'proyek';
      if (filter === 'mes') return item.scope === 'mes';
      if (filter.startsWith('ket:')) {
        const targetKet = filter.slice(4);
        return normalizeKetCode(item.ketCode) === targetKet;
      }
      return true;
    });
  }, [sortedItems, filter]);

  const attachedCount = items.filter((i) => Boolean(i.receiptImage)).length;
  const missingCount = items.length - attachedCount;

  const selectedQueuePhoto =
    unmatchedPhotos.find((p) => p.id === selectedQueuePhotoId) ?? null;

  const handleBulkFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const added: UnmatchedReceiptPhoto[] = [];

    for (const file of Array.from(fileList)) {
      try {
        const compressed = await compressReceiptImage(file);
        added.push({
          id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: compressed.fileName,
          dataUrl: compressed.dataUrl,
        });
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Gagal memproses salah satu gambar.'
        );
      }
    }

    if (added.length > 0) {
      onAddUnmatchedPhotos(added);
      setSelectedQueuePhotoId(added[0].id);
    }
  };

  const handleDirectFileForItem = async (itemId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    try {
      const compressed = await compressReceiptImage(files[0]);
      onAssignReceipt(itemId, compressed.dataUrl, compressed.fileName);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Gagal mengunggah gambar nota.'
      );
    }
  };

  const handlePasteOnCard = async (
    itemId: string,
    e: React.ClipboardEvent<HTMLDivElement>
  ) => {
    const clipItems = Array.from(e.clipboardData?.items ?? []);
    const imgItem = clipItems.find((ci) => ci.type.startsWith('image/'));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    try {
      const compressed = await compressReceiptImage(file);
      onAssignReceipt(itemId, compressed.dataUrl, compressed.fileName || 'nota-tempel.jpg');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Gagal memproses gambar dari clipboard.'
      );
    }
  };

  return (
    <section
      id="lampiran-foto-nota"
      aria-labelledby="lampiran-foto-heading"
      className="space-y-4 sm:space-y-6"
    >
      {/* Bulk Dropzone + Camera/Gallery Queue */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
          <div>
            <h2
              id="lampiran-foto-heading"
              className="text-base font-semibold text-slate-900"
            >
              Pasangkan Foto Nota & Kwitansi ke Transaksi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ambil foto dari kamera HP atau pilih banyak foto dari galeri ke antrean, lalu ketuk transaksi tujuan — atau langsung unggah pada kartu transaksi di bawah.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
            Terpasang: {attachedCount}/{items.length} nota
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingBulk(true);
          }}
          onDragLeave={() => setIsDraggingBulk(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingBulk(false);
            void handleBulkFiles(e.dataTransfer.files);
          }}
          className={`border border-dashed rounded-lg p-4 sm:p-6 text-center transition-colors ${
            isDraggingBulk
              ? 'border-[#0F4C81] bg-[#EBF4FC]/60'
              : 'border-slate-300 bg-slate-50/70'
          }`}
        >
          <input
            ref={bulkInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleBulkFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraBulkInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void handleBulkFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-800">
            Pilih banyak foto dari galeri atau ambil foto nota langsung lewat kamera
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Foto dikompresi otomatis agar tetap ringan, jelas terbaca, dan rapi saat dicetak A4.
          </p>
          <div className="mt-3.5 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => cameraBulkInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F4C81] bg-[#EBF4FC] hover:bg-[#dcebfa] border border-[#0F4C81]/25 rounded-md transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Ambil Foto Kamera</span>
            </button>
            <button
              type="button"
              onClick={() => bulkInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              <span>Pilih Foto Galeri (Bisa Banyak)</span>
            </button>
          </div>
        </div>

        {uploadError && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {uploadError}
          </p>
        )}

        {/* Unmatched Queue Tray */}
        {unmatchedPhotos.length > 0 && (
          <div className="space-y-2.5 pt-2 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h3 className="text-xs font-semibold text-slate-800">
                Antrean Foto Belum Dipasangkan ({unmatchedPhotos.length})
              </h3>
              {selectedQueuePhoto && (
                <span className="text-xs text-[#0F4C81] font-medium">
                  Dipilih: {selectedQueuePhoto.fileName} — ketuk &quot;Pasangkan ke Sini&quot; di transaksi tujuan
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5 sm:gap-3">
              {unmatchedPhotos.map((photo) => {
                const isSelected = photo.id === selectedQueuePhotoId;
                return (
                  <div
                    key={photo.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/queue-photo-id', photo.id);
                    }}
                    className={`relative border rounded-md overflow-hidden bg-white transition-all ${
                      isSelected
                        ? 'border-[#0F4C81] ring-2 ring-[#0F4C81]/25'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedQueuePhotoId(isSelected ? null : photo.id)
                      }
                      aria-label={`Pilih foto antrean ${photo.fileName}`}
                      className="w-full text-left cursor-pointer block"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.fileName}
                        referrerPolicy="no-referrer"
                        className="w-full h-28 sm:h-24 object-cover bg-slate-100"
                      />
                      <div className="px-2 py-1.5 text-[11px] sm:text-[10px] text-slate-700 truncate border-t border-slate-100">
                        {photo.fileName}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({
                          src: photo.dataUrl,
                          title: photo.fileName,
                          subtitle: 'Foto di antrean (belum dipasangkan)',
                        })
                      }
                      aria-label={`Perbesar foto antrean ${photo.fileName}`}
                      className="absolute top-1 left-1 min-w-[32px] min-h-[32px] flex items-center justify-center bg-slate-900/75 text-white rounded cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveUnmatchedPhoto(photo.id);
                        if (isSelected) setSelectedQueuePhotoId(null);
                      }}
                      aria-label={`Hapus foto antrean ${photo.fileName}`}
                      className="absolute top-1 right-1 min-w-[32px] min-h-[32px] flex items-center justify-center bg-white/95 hover:bg-red-50 text-slate-600 hover:text-red-700 rounded border border-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Filter Toolbar & Transaction Cards */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter status foto nota"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md max-w-full overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Semua ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('missing')}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'missing' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Belum Ada Nota ({missingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('attached')}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'attached' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Sudah Terpasang ({attachedCount})
            </button>
            {hasKetGrouping ? (
              distinctKetCodes.map((ket) => {
                const key = `ket:${ket}`;
                const count = items.filter((it) => normalizeKetCode(it.ketCode) === ket).length;
                return (
                  <button
                    key={ket}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      filter === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {ket} ({count})
                  </button>
                );
              })
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setFilter('proyek')}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    filter === 'proyek' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Proyek
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('mes')}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    filter === 'mes' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Mes
                </button>
              </>
            )}
          </div>
        </div>

        {/* Active Selected Queue Photo Banner */}
        {selectedQueuePhoto && (
          <div className="px-4 sm:px-6 py-2.5 bg-[#EBF4FC] border-b border-[#0F4C81]/20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={selectedQueuePhoto.dataUrl}
                alt={selectedQueuePhoto.fileName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 object-cover rounded border border-[#0F4C81]/30 shrink-0 bg-white"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F4C81] truncate">
                  Foto aktif: {selectedQueuePhoto.fileName}
                </p>
                <p className="text-[11px] text-slate-700">
                  Ketuk transaksi di bawah untuk memasangkan foto ini.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedQueuePhotoId(null)}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer shrink-0"
            >
              Batal
            </button>
          </div>
        )}

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Tidak ada transaksi pada filter ini.
          </div>
        ) : (
          <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredItems.map((item, idx) => {
              const isDragTarget = dragOverItemId === item.id;
              return (
                <div
                  key={item.id}
                  tabIndex={0}
                  onPaste={(e) => void handlePasteOnCard(item.id, e)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverItemId(item.id);
                  }}
                  onDragLeave={() => setDragOverItemId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverItemId(null);
                    const queuePhotoId = e.dataTransfer.getData('text/queue-photo-id');
                    if (queuePhotoId) {
                      const found = unmatchedPhotos.find((p) => p.id === queuePhotoId);
                      if (found) {
                        onAssignReceipt(item.id, found.dataUrl, found.fileName, found.id);
                        if (selectedQueuePhotoId === found.id) {
                          setSelectedQueuePhotoId(null);
                        }
                      }
                      return;
                    }
                    void handleDirectFileForItem(item.id, e.dataTransfer.files);
                  }}
                  className={`border rounded-lg p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 ${
                    isDragTarget
                      ? 'border-[#0F4C81] bg-[#EBF4FC]/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono">
                        #{idx + 1} · {formatTanggalIndo(item.date)}
                        {item.ketCode ? ` · ${item.ketCode}` : ''}
                      </span>
                      <span
                        className={`font-semibold ${
                          item.scope === 'proyek' ? 'text-[#0F4C81]' : 'text-amber-800'
                        }`}
                      >
                        {item.scope === 'proyek' ? 'Proyek' : 'Mes'}
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-sm font-semibold text-slate-900 leading-snug">
                      {item.description}
                    </h3>

                    <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
                      <span className="truncate">{item.category}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0 ml-2">
                        {formatRupiah(item.amount)}
                      </span>
                    </div>
                  </div>

                  {/* Attachment Slot */}
                  {item.receiptImage ? (
                    <div className="border border-slate-200 rounded-md overflow-hidden bg-slate-50">
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxPhoto({
                            itemId: item.id,
                            src: item.receiptImage!,
                            title: `${item.description} (${formatRupiah(item.amount)})`,
                            subtitle: `${formatTanggalIndo(item.date)} · Ref: ${item.referenceNo}`,
                          })
                        }
                        className="w-full relative block cursor-pointer bg-white"
                        aria-label={`Lihat penuh foto nota untuk ${item.description}`}
                      >
                        <img
                          src={item.receiptImage}
                          alt={`Foto nota ${item.description}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-48 sm:h-40 object-contain bg-white"
                        />
                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900/75 text-white text-[10px] font-medium">
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>Perbesar</span>
                        </span>
                      </button>
                      <div className="p-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white text-[11px]">
                        <span className="truncate text-slate-600 max-w-[120px]">
                          {item.receiptFileName ?? 'Nota terlampir'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 inline-flex items-center gap-1 text-[#0F4C81] bg-[#EBF4FC] rounded font-medium cursor-pointer">
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Kamera</span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => {
                                void handleDirectFileForItem(item.id, e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <label className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 inline-flex items-center gap-1 text-slate-700 bg-slate-100 rounded font-medium cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Galeri</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                void handleDirectFileForItem(item.id, e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => onClearReceipt(item.id)}
                            aria-label={`Hapus foto nota ${item.description}`}
                            className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-slate-300 rounded-md p-3 bg-slate-50/70 text-center space-y-2">
                      {selectedQueuePhoto ? (
                        <button
                          type="button"
                          onClick={() => {
                            onAssignReceipt(
                              item.id,
                              selectedQueuePhoto.dataUrl,
                              selectedQueuePhoto.fileName,
                              selectedQueuePhoto.id
                            );
                            setSelectedQueuePhotoId(null);
                          }}
                          className="w-full min-h-[44px] py-2 px-3 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded transition-colors cursor-pointer"
                        >
                          Pasangkan &quot;{selectedQueuePhoto.fileName}&quot; ke Sini
                        </button>
                      ) : (
                        <>
                          <p className="hidden sm:block text-[11px] text-slate-500">
                            Tarik foto ke sini, pilih kamera/galeri, atau Ctrl+V gambar
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-[#0F4C81] bg-[#EBF4FC] border border-[#0F4C81]/25 hover:bg-[#dcebfa] rounded cursor-pointer">
                              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Kamera</span>
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                aria-label={`Ambil foto kamera untuk ${item.description}`}
                                onChange={(e) => {
                                  void handleDirectFileForItem(item.id, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <label className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer">
                              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Galeri</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                aria-label={`Unggah foto nota untuk ${item.description}`}
                                onChange={(e) => {
                                  void handleDirectFileForItem(item.id, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ReceiptLightbox
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
        onReplace={(itemId, dataUrl, fileName) => onAssignReceipt(itemId, dataUrl, fileName)}
        onRemove={onClearReceipt}
      />
    </section>
  );
};


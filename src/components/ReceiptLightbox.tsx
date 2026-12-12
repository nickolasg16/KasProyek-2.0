import React from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';
import { compressReceiptImage } from '../utils/imageUtils';

export interface LightboxItemInfo {
  itemId?: string;
  src: string;
  title: string;
  subtitle?: string;
}

interface ReceiptLightboxProps {
  photo: LightboxItemInfo | null;
  onClose: () => void;
  onReplace?: (itemId: string, dataUrl: string, fileName: string) => void;
  onRemove?: (itemId: string) => void;
}

export const ReceiptLightbox: React.FC<ReceiptLightboxProps> = ({
  photo,
  onClose,
  onReplace,
  onRemove,
}) => {
  if (!photo) return null;

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0 || !photo.itemId || !onReplace) return;
    try {
      const compressed = await compressReceiptImage(files[0]);
      onReplace(photo.itemId, compressed.dataUrl, compressed.fileName);
      onClose();
    } catch {
      // Handled gracefully by leaving current preview open
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau foto nota"
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/75 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-lg max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
              {photo.title}
            </p>
            {photo.subtitle && (
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {photo.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau foto"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3 sm:p-4 bg-slate-100 flex-1 min-h-[200px] overflow-auto flex items-center justify-center">
          <img
            src={photo.src}
            alt={photo.title}
            referrerPolicy="no-referrer"
            className="max-h-[65vh] sm:max-h-[70vh] w-auto max-w-full object-contain rounded border border-slate-200 bg-white"
          />
        </div>

        {photo.itemId && (onReplace || onRemove) && (
          <div className="p-3 sm:px-4 border-t border-slate-200 bg-white grid grid-cols-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-2">
            {onReplace && (
              <>
                <label className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-[#0F4C81] bg-[#EBF4FC] hover:bg-[#dcebfa] border border-[#0F4C81]/20 rounded-md cursor-pointer whitespace-nowrap">
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Kamera</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      void handleFileChange(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap">
                  <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Galeri</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleFileChange(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </>
            )}

            {onRemove && (
              <button
                type="button"
                onClick={() => {
                  onRemove(photo.itemId!);
                  onClose();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-md cursor-pointer whitespace-nowrap sm:ml-auto"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { Camera, ClipboardList, FileText } from 'lucide-react';

export type WorkspaceSection = 'editor' | 'receipts' | 'preview';

interface TopBarProps {
  activeSection: WorkspaceSection;
  onNavigate: (section: WorkspaceSection, anchorId?: string) => void;
  isAuthenticated: boolean;
  isSigningIn: boolean;
  onGoogleSignIn: () => void;
  onOpenCreateDoc: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onNavigate,
  isAuthenticated,
  isSigningIn,
  onGoogleSignIn,
  onOpenCreateDoc,
}) => {
  return (
    <header className="no-print relative md:sticky md:top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-3.5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single text wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('editor', 'top');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          KasProyek
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigate('editor', 'ringkasan-section')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-slate-300 cursor-pointer"
          >
            Ringkasan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('editor', 'daftar-transaksi')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
              activeSection === 'editor'
                ? 'text-[#0F4C81] border-[#0F4C81] font-semibold'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Input Transaksi
          </button>
          <button
            type="button"
            onClick={() => onNavigate('receipts', 'lampiran-foto-nota')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
              activeSection === 'receipts'
                ? 'text-[#0F4C81] border-[#0F4C81] font-semibold'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Foto Nota
          </button>
          <button
            type="button"
            onClick={() => onNavigate('preview', 'pratinjau-dokumen')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
              activeSection === 'preview'
                ? 'text-[#0F4C81] border-[#0F4C81] font-semibold'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Pratinjau A4
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {!isAuthenticated ? (
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
              aria-label="Sign in with Google"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreateDoc}
              className="px-3 sm:px-4 py-2 min-h-[40px] sm:min-h-0 text-xs sm:text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buat Google Docs
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

interface MobileBottomNavProps {
  activeSection: WorkspaceSection;
  attachedCount: number;
  totalCount: number;
  totalPages: number;
  onNavigate: (section: WorkspaceSection) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  attachedCount,
  totalCount,
  totalPages,
  onNavigate,
}) => {
  return (
    <nav
      aria-label="Navigasi cepat seluler"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3"
    >
      <button
        type="button"
        onClick={() => onNavigate('editor')}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
          activeSection === 'editor' ? 'text-[#0F4C81] font-semibold' : 'text-slate-600'
        }`}
      >
        {activeSection === 'editor' && (
          <span className="absolute top-0 inset-x-5 h-0.5 bg-[#0F4C81]" aria-hidden="true" />
        )}
        <ClipboardList className="w-4 h-4" aria-hidden="true" />
        <span>Transaksi</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('receipts')}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
          activeSection === 'receipts' ? 'text-[#0F4C81] font-semibold' : 'text-slate-600'
        }`}
      >
        {activeSection === 'receipts' && (
          <span className="absolute top-0 inset-x-5 h-0.5 bg-[#0F4C81]" aria-hidden="true" />
        )}
        <Camera className="w-4 h-4" aria-hidden="true" />
        <span>
          Foto ({attachedCount}/{totalCount})
        </span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('preview')}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
          activeSection === 'preview' ? 'text-[#0F4C81] font-semibold' : 'text-slate-600'
        }`}
      >
        {activeSection === 'preview' && (
          <span className="absolute top-0 inset-x-5 h-0.5 bg-[#0F4C81]" aria-hidden="true" />
        )}
        <FileText className="w-4 h-4" aria-hidden="true" />
        <span>Pratinjau ({totalPages})</span>
      </button>
    </nav>
  );
};


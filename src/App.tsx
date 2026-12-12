import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudUpload,
  Copy,
  ExternalLink,
  LogOut,
  X,
} from 'lucide-react';
import { DEFAULT_METADATA, SAMPLE_EXPENSES } from './data/sampleData';
import type {
  CreatedGoogleDocRecord,
  ExpenseItem,
  ReportMetadata,
  UnifiedReportSummary,
  UnmatchedReceiptPhoto,
} from './types/report';
import { computeUnifiedReport, formatRupiah } from './utils/expenseLogic';
import { createGoogleDocsReport } from './utils/googleDocsBuilder';
import { diagnoseAuthError, type AuthDiagnostic } from './utils/authDiagnostics';
import { sanitizeFirestoreId } from './utils/cloudPayload';
import { withEffectivePeriod } from './utils/periodUtils';
import { loadDraft, saveDraft } from './utils/draftStorage';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
  requestGoogleDocsAccessToken,
} from './services/googleAuth';
import {
  clearCloudItemReceipt,
  createCloudItem,
  deleteCloudItem,
  replaceCloudItems,
  saveWorkspaceToCloud,
  subscribeToCloudReport,
  updateCloudItem,
  updateCloudItemReceipt,
  updateCloudReportMetadata,
} from './services/cloudSync';
import { MobileBottomNav, TopBar, type WorkspaceSection } from './components/TopBar';
import { SummaryStrip } from './components/SummaryStrip';
import { ReportMetadataPanel } from './components/ReportMetadataPanel';
import { ExpenseLedger } from './components/ExpenseLedger';
import { ReceiptMatcher } from './components/ReceiptMatcher';
import { BulkPasteModal } from './components/BulkPasteModal';
import { DocumentPreview } from './components/DocumentPreview';
import { CreateGoogleDocModal } from './components/CreateGoogleDocModal';

const LAST_GOOGLE_DOC_STORAGE_KEY = 'kasproyek:lastGoogleDoc';

function loadLastGoogleDoc(): CreatedGoogleDocRecord | null {
  try {
    const raw = window.localStorage.getItem(LAST_GOOGLE_DOC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CreatedGoogleDocRecord>;
    if (parsed.documentId && parsed.documentUrl && parsed.title && parsed.createdAt) {
      return parsed as CreatedGoogleDocRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [metadata, setMetadata] = useState<ReportMetadata>(DEFAULT_METADATA);
  const [items, setItems] = useState<ExpenseItem[]>(SAMPLE_EXPENSES);
  const [unmatchedPhotos, setUnmatchedPhotos] = useState<UnmatchedReceiptPhoto[]>([]);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('editor');

  const [isBulkPasteOpen, setIsBulkPasteOpen] = useState(false);

  // Google Auth & Cloud Sync State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthDiagnostic | null>(null);

  const [cloudState, setCloudState] = useState<
    'disconnected' | 'loading' | 'needs-save' | 'synced' | 'saving' | 'error'
  >('disconnected');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const itemsRef = useRef<ExpenseItem[]>(items);
  itemsRef.current = items;
  const cloudHasReportRef = useRef(false);
  const pendingCloudItemsRef = useRef<ExpenseItem[] | null>(null);
  const lastCloudMetaJsonRef = useRef('');
  const metaSaveTimerRef = useRef<number | null>(null);
  const itemSaveTimersRef = useRef<Map<string, number>>(new Map());

  // Google Docs Creation Modal State & Persistent Last Doc
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [docTargetSummary, setDocTargetSummary] = useState<UnifiedReportSummary | null>(null);
  const [createStatus, setCreateStatus] = useState<'confirm' | 'creating' | 'success' | 'error'>(
    'confirm'
  );
  const [createProgress, setCreateProgress] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdDocUrl, setCreatedDocUrl] = useState<string | null>(null);
  const [lastCreatedDoc, setLastCreatedDoc] = useState<CreatedGoogleDocRecord | null>(() =>
    loadLastGoogleDoc()
  );

  useEffect(() => {
    const unsubscribe = initAuth(({ authReady: ready, user: authedUser, accessToken: token }) => {
      setAuthReady(ready);
      setUser(authedUser);
      setAccessToken(token);
      if (authedUser) {
        setAuthError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to real-time Firestore cross-device sync once auth is ready & verified
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid) {
      cloudHasReportRef.current = false;
      pendingCloudItemsRef.current = null;
      setCloudState('disconnected');
      setCloudError(null);
      return;
    }

    if (!emailVerified) {
      cloudHasReportRef.current = false;
      setCloudState('error');
      setCloudError(
        'Email akun Google belum terverifikasi, sehingga sinkronisasi cloud dinonaktifkan.'
      );
      return;
    }

    setCloudState('loading');
    setCloudError(null);

    const unsubscribe = subscribeToCloudReport(
      uid,
      (cloudMeta) => {
        if (!cloudMeta) {
          cloudHasReportRef.current = false;
          setCloudState('needs-save');
          return;
        }
        cloudHasReportRef.current = true;
        lastCloudMetaJsonRef.current = JSON.stringify(cloudMeta);
        setMetadata(cloudMeta);
        if (pendingCloudItemsRef.current !== null) {
          setItems(pendingCloudItemsRef.current);
        }
        setCloudState('synced');
      },
      (cloudItems) => {
        pendingCloudItemsRef.current = cloudItems;
        if (cloudHasReportRef.current) {
          setItems(cloudItems);
        }
      },
      (errMessage) => {
        setCloudState('error');
        setCloudError(errMessage);
      }
    );

    return () => {
      unsubscribe();
      if (metaSaveTimerRef.current !== null) {
        window.clearTimeout(metaSaveTimerRef.current);
      }
      for (const timerId of itemSaveTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      itemSaveTimersRef.current.clear();
    };
  }, [authReady, uid, emailVerified]);

  // Restore work kept on this device, unless the cloud copy has already arrived.
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    void loadDraft().then((draft) => {
      if (draft && !cloudHasReportRef.current) {
        setMetadata(draft.metadata);
        setItems(draft.items);
        setUnmatchedPhotos(draft.unmatchedPhotos);
      }
      setDraftReady(true);
    });
  }, []);

  // Keep a copy on this device while the cloud does not hold the report.
  useEffect(() => {
    if (!draftReady || cloudHasReportRef.current) return;
    const timer = window.setTimeout(() => {
      void saveDraft({ metadata, items, unmatchedPhotos });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftReady, metadata, items, unmatchedPhotos]);

  const summary = useMemo(
    () => computeUnifiedReport(items, withEffectivePeriod(metadata, items)),
    [items, metadata]
  );

  const totalPreviewPages = useMemo(
    () =>
      1 +
      summary.subReports.reduce((acc, sub) => acc + 1 + sub.attachmentPages.length, 0),
    [summary.subReports]
  );

  const isAuthenticated = Boolean(user);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
    } catch (err: unknown) {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
      setAuthError(diagnoseAuthError(err, hostname));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setCloudState('disconnected');
  };

  const handleSaveInitialCloud = async () => {
    if (!user || !user.emailVerified) return;
    setCloudState('saving');
    setCloudError(null);
    try {
      const savedItems = await saveWorkspaceToCloud(user, metadata, itemsRef.current);
      cloudHasReportRef.current = true;
      lastCloudMetaJsonRef.current = JSON.stringify(metadata);
      setItems(savedItems);
      setCloudState('synced');
    } catch (err) {
      setCloudState('error');
      setCloudError(err instanceof Error ? err.message : 'Gagal menyimpan laporan ke cloud.');
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleNavigate = (section: WorkspaceSection, anchorId?: string) => {
    setActiveSection(section);
    if (anchorId && anchorId !== 'top') {
      requestAnimationFrame(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      });
    } else if (anchorId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleMetadataChange = (nextMetadata: ReportMetadata) => {
    setMetadata(nextMetadata);
    if (!uid || !cloudHasReportRef.current) return;

    if (metaSaveTimerRef.current !== null) {
      window.clearTimeout(metaSaveTimerRef.current);
    }
    metaSaveTimerRef.current = window.setTimeout(() => {
      const nextJson = JSON.stringify(nextMetadata);
      if (nextJson === lastCloudMetaJsonRef.current) return;
      lastCloudMetaJsonRef.current = nextJson;
      setCloudState('saving');
      void updateCloudReportMetadata(uid, nextMetadata)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal menyinkronkan info laporan.');
        });
    }, 1200);
  };

  const handleAddItem = (newItem: Omit<ExpenseItem, 'id'>) => {
    const id = sanitizeFirestoreId(
      `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      'item'
    );
    const created: ExpenseItem = { ...newItem, id };
    setItems((prev) => [...prev, created]);

    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void createCloudItem(uid, created)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke cloud.');
        });
    }
  };

  const handleUpdateItem = (id: string, patch: Partial<ExpenseItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

    if (!uid || !cloudHasReportRef.current) return;
    const existingTimer = itemSaveTimersRef.current.get(id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }
    const timer = window.setTimeout(() => {
      itemSaveTimersRef.current.delete(id);
      const latest = itemsRef.current.find((it) => it.id === id);
      if (!latest || !latest.description.trim() || !latest.category.trim() || latest.amount <= 0) {
        return;
      }
      setCloudState('saving');
      void updateCloudItem(uid, latest)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan item.');
        });
    }, 1000);
    itemSaveTimersRef.current.set(id, timer);
  };

  const handleDeleteItem = (id: string) => {
    const existingTimer = itemSaveTimersRef.current.get(id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      itemSaveTimersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((it) => it.id !== id));

    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void deleteCloudItem(uid, id)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal menghapus item dari cloud.');
        });
    }
  };

  const handleApplyBulkPaste = (parsedItems: ExpenseItem[], mode: 'append' | 'replace') => {
    const sanitizedParsed = parsedItems.map((it) => ({
      ...it,
      id: sanitizeFirestoreId(it.id, 'paste'),
    }));
    const nextList =
      mode === 'replace' ? sanitizedParsed : [...itemsRef.current, ...sanitizedParsed];
    setItems(nextList);

    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void replaceCloudItems(uid, nextList)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal menyinkronkan daftar transaksi.');
        });
    }
  };

  const handleClearAllItems = () => {
    setItems([]);
    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void replaceCloudItems(uid, [])
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal mengosongkan data cloud.');
        });
    }
  };

  const handleLoadSampleItems = () => {
    setItems(SAMPLE_EXPENSES);
    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void replaceCloudItems(uid, SAMPLE_EXPENSES)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal memuat contoh ke cloud.');
        });
    }
  };

  const handleAssignReceipt = (
    itemId: string,
    dataUrl: string,
    fileName: string,
    removeFromQueueId?: string
  ) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, receiptImage: dataUrl, receiptFileName: fileName } : it
      )
    );
    if (removeFromQueueId) {
      setUnmatchedPhotos((prev) => prev.filter((p) => p.id !== removeFromQueueId));
    }

    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void updateCloudItemReceipt(uid, itemId, dataUrl, fileName)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal mengunggah foto nota ke cloud.');
        });
    }
  };

  const handleClearReceipt = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? { ...it, receiptImage: undefined, receiptFileName: undefined }
          : it
      )
    );

    if (uid && cloudHasReportRef.current) {
      setCloudState('saving');
      void clearCloudItemReceipt(uid, itemId)
        .then(() => setCloudState('synced'))
        .catch((err) => {
          setCloudState('error');
          setCloudError(err instanceof Error ? err.message : 'Gagal menghapus foto nota di cloud.');
        });
    }
  };

  const persistLastCreatedDoc = (
    documentId: string,
    documentUrl: string,
    docTitle: string
  ) => {
    const record: CreatedGoogleDocRecord = {
      documentId,
      documentUrl,
      title: docTitle,
      createdAt: new Date().toISOString(),
    };
    setLastCreatedDoc(record);
    try {
      window.localStorage.setItem(LAST_GOOGLE_DOC_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota issues
    }
  };

  const executeCreateWithToken = async (
    token: string,
    activeTargetSummary: UnifiedReportSummary
  ) => {
    setCreateStatus('creating');
    setCreateProgress('Mempersiapkan dokumen Google Docs...');
    setCreateError(null);
    setCreatedDocUrl(null);
    setIsCreateModalOpen(true);

    try {
      const result = await createGoogleDocsReport(activeTargetSummary, token, (msg) =>
        setCreateProgress(msg)
      );
      setCreatedDocUrl(result.documentUrl);
      persistLastCreatedDoc(result.documentId, result.documentUrl, result.title);
      setCreateStatus('success');
    } catch (err: unknown) {
      setCreateStatus('error');
      setCreateError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat Google Docs.'
      );
    }
  };

  const handleOpenCreateDoc = (targetSummary?: UnifiedReportSummary) => {
    setDocTargetSummary(targetSummary ?? null);
    setCreateStatus('confirm');
    setCreateError(null);
    setCreatedDocUrl(null);
    setIsCreateModalOpen(true);
  };

  const handleConfirmCreateDoc = async () => {
    let token = await getAccessToken();
    if (!token) {
      try {
        const res = await requestGoogleDocsAccessToken();
        token = res.accessToken;
        setUser(res.user);
        setAccessToken(res.accessToken);
      } catch (err) {
        const diag = diagnoseAuthError(
          err,
          typeof window !== 'undefined' ? window.location.hostname : ''
        );
        setCreateStatus('error');
        setCreateError(`${diag.title}: ${diag.explanation} ${diag.suggestion}`);
        return;
      }
    }

    await executeCreateWithToken(token, docTargetSummary ?? summary);
  };

  const handleQuickOpenGoogleDocs = async (targetSummary?: UnifiedReportSummary) => {
    const activeTarget = targetSummary ?? summary;
    setDocTargetSummary(targetSummary ?? null);
    setAuthError(null);
    let token = accessToken || (await getAccessToken());

    if (!token) {
      setIsSigningIn(true);
      try {
        const res = await requestGoogleDocsAccessToken();
        token = res.accessToken;
        setUser(res.user);
        setAccessToken(res.accessToken);
      } catch (err: unknown) {
        setAuthError(
          diagnoseAuthError(err, typeof window !== 'undefined' ? window.location.hostname : '')
        );
        return;
      } finally {
        setIsSigningIn(false);
      }
    }

    await executeCreateWithToken(token, activeTarget);
  };

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        isAuthenticated={isAuthenticated}
        isSigningIn={isSigningIn}
        onGoogleSignIn={handleGoogleSignIn}
        onOpenCreateDoc={handleOpenCreateDoc}
      />

      <main className="max-w-[1360px] mx-auto px-3.5 sm:px-8 pt-5 pb-24 sm:py-8 space-y-4 sm:space-y-6">
        {/* Hero / Workspace Header */}
        <div className="no-print flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Penyusun Laporan Pengeluaran Kas & Reimbursement
            </h1>
            <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              {summary.groupingMode === 'ket' ? (
                <>
                  Susun {summary.subReports.length} laporan terpisah berdasarkan kode KET + Rekap Total Pembayaran{' '}
                  <span className="font-semibold text-slate-900">
                    {metadata.financeName.split('(')[0].trim()}
                  </span>{' '}
                  — lengkap dengan kotak lampiran foto nota maksimal 2 per halaman.
                </>
              ) : (
                <>
                  Susun 3 laporan dalam 1 dokumen Google Docs: Rekap Total Pembayaran{' '}
                  <span className="font-semibold text-slate-900">
                    {metadata.financeName.split('(')[0].trim()}
                  </span>
                  , Laporan Keperluan Proyek, dan Laporan Keperluan Mes — lengkap dengan kotak lampiran foto nota maksimal 2 per halaman.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Mode tampilan kerja"
              className="hidden md:inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md"
            >
              <button
                type="button"
                onClick={() => setActiveSection('editor')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  activeSection === 'editor'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Editor & Rincian
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('receipts')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  activeSection === 'receipts'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Foto Nota ({summary.totalWithReceiptImage}/{items.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('preview')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  activeSection === 'preview'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pratinjau A4 ({totalPreviewPages} hal)
              </button>
            </div>

            {isAuthenticated && (
              <div className="flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-3 py-1.5">
                <span className="truncate max-w-[200px]">{user?.email}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar dari akun Google"
                  className="text-slate-400 hover:text-red-700 cursor-pointer p-1"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="no-print p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-red-950">{authError.title}</span>
                    {authError.code !== 'unknown' && (
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-red-100 text-red-800">
                        {authError.code}
                      </span>
                    )}
                  </div>
                  <p className="text-red-900 leading-relaxed">{authError.explanation}</p>
                  <p className="text-red-800/90 leading-relaxed">{authError.suggestion}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label="Tutup pesan error login"
                className="p-1 text-red-500 hover:text-red-800 rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-6">
              {authError.recommendNewTab && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#top'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md"
                >
                  <span>Buka App di Tab Baru</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={isSigningIn}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-300 hover:bg-red-100/60 rounded-md cursor-pointer"
              >
                <span>{isSigningIn ? 'Menghubungkan...' : 'Coba Login Lagi'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Cross-Device Cloud Sync Bar */}
        {isAuthenticated && (
          <div className="no-print p-3.5 sm:px-5 sm:py-3.5 bg-white border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-700">
              <Cloud
                className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
                  cloudState === 'error' ? 'text-red-600' : 'text-[#0F4C81]'
                }`}
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                {cloudState === 'needs-save' ? (
                  <p>
                    <span className="font-semibold text-slate-900">Akun Google terhubung.</span>{' '}
                    Simpan laporan ini ke cloud agar bisa dibuka &amp; ditambah foto nota dari HP Anda.
                  </p>
                ) : cloudState === 'loading' ? (
                  <p className="text-slate-600">Memuat data laporan tersimpan dari akun Anda...</p>
                ) : cloudState === 'error' ? (
                  <p className="text-red-700">{cloudError || 'Sinkronisasi cloud terkendala.'}</p>
                ) : (
                  <p>
                    <span className="font-semibold text-slate-900">
                      {cloudState === 'saving'
                        ? 'Menyimpan perubahan ke cloud...'
                        : 'Sinkronisasi Cloud Aktif.'}
                    </span>{' '}
                    Buka halaman ini di HP dengan akun Google yang sama untuk langsung memotret &amp; mengunggah nota.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {cloudState === 'needs-save' ? (
                <button
                  type="button"
                  onClick={() => void handleSaveInitialCloud()}
                  className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Simpan Laporan ke Cloud</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-800">Link Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#0F4C81]" aria-hidden="true" />
                      <span>Salin Link untuk HP</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* KPI Summary Strip */}
        <div className="no-print">
          <SummaryStrip summary={summary} />
        </div>

        {/* Main Workspace Content */}
        {activeSection === 'editor' && (
          <div className="space-y-6">
            <ReportMetadataPanel
              metadata={summary.metadata}
              items={items}
              groupingMode={summary.groupingMode}
              subReportCount={summary.subReports.length}
              onChange={handleMetadataChange}
            />
            <ExpenseLedger
              items={items}
              onAddItem={handleAddItem}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
              onAssignReceipt={(itemId, dataUrl, fileName) =>
                handleAssignReceipt(itemId, dataUrl, fileName)
              }
              onClearReceipt={handleClearReceipt}
              onOpenBulkPaste={() => setIsBulkPasteOpen(true)}
              onOpenReceiptMatcher={() => handleNavigate('receipts', 'lampiran-foto-nota')}
              onClearAll={handleClearAllItems}
              onLoadSample={handleLoadSampleItems}
            />
            <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-slate-200 rounded-lg p-4 sm:p-5">
              <div className="text-xs text-slate-600 leading-relaxed">
                Total {summary.totalAttachmentBoxes} transaksi ({summary.totalWithReceiptImage} foto nota terpasang) · Saldo Awal Kas {formatRupiah(summary.openingBalance)} (saldo selanjutnya tetap {formatRupiah(summary.nextPeriodBalance)} setelah di-reimburse).
              </div>
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => handleNavigate('receipts', 'lampiran-foto-nota')}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                >
                  Lampirkan Foto Nota
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('preview', 'pratinjau-dokumen')}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                >
                  Lihat Pratinjau A4
                </button>
                <button
                  type="button"
                  onClick={() => void handleQuickOpenGoogleDocs()}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0B3A63] rounded-md cursor-pointer whitespace-nowrap"
                >
                  {isAuthenticated
                    ? 'Buat Dokumen ke Google Docs'
                    : 'Sign in & Buat Google Docs'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'receipts' && (
          <ReceiptMatcher
            items={items}
            unmatchedPhotos={unmatchedPhotos}
            onAddUnmatchedPhotos={(photos) =>
              setUnmatchedPhotos((prev) => [...prev, ...photos])
            }
            onRemoveUnmatchedPhoto={(photoId) =>
              setUnmatchedPhotos((prev) => prev.filter((p) => p.id !== photoId))
            }
            onAssignReceipt={handleAssignReceipt}
            onClearReceipt={handleClearReceipt}
          />
        )}

        {activeSection === 'preview' && (
          <DocumentPreview
            summary={summary}
            lastCreatedDoc={lastCreatedDoc}
            isCreatingDoc={createStatus === 'creating' || isSigningIn}
            onOpenInGoogleDocs={(targetSummary) => void handleQuickOpenGoogleDocs(targetSummary)}
            onAssignReceipt={(itemId, dataUrl, fileName) =>
              handleAssignReceipt(itemId, dataUrl, fileName)
            }
            onClearReceipt={handleClearReceipt}
          />
        )}
      </main>

      <BulkPasteModal
        isOpen={isBulkPasteOpen}
        onClose={() => setIsBulkPasteOpen(false)}
        onApply={handleApplyBulkPaste}
      />

      <CreateGoogleDocModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setDocTargetSummary(null);
        }}
        summary={docTargetSummary ?? summary}
        userEmail={user?.email ?? null}
        status={createStatus}
        progressText={createProgress}
        errorMessage={createError}
        createdDocUrl={createdDocUrl}
        onConfirmCreate={handleConfirmCreateDoc}
      />
      <MobileBottomNav
        activeSection={activeSection}
        attachedCount={summary.totalWithReceiptImage}
        totalCount={items.length}
        totalPages={totalPreviewPages}
        onNavigate={(section) => handleNavigate(section, 'top')}
      />
    </div>
  );
}

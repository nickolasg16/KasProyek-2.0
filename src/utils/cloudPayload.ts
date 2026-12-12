import type { ExpenseItem, ExpenseScope, ReportMetadata } from '../types/report';

/**
 * Schema constants mirrored verbatim from firebase-blueprint.json
 * to enforce defensive payload constraints before Firestore mutations.
 */
export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  ID_MAX: 128,
  EMAIL_MAX: 320,
  DISPLAY_NAME_MAX: 120,
  DOC_TITLE_MAX: 200,
  PROJECT_NAME_MAX: 200,
  MES_LOCATION_MAX: 200,
  PERIOD_LABEL_MAX: 120,
  PERSON_NAME_MAX: 120,
  REF_NO_MAX: 80,
  DESCRIPTION_MAX: 300,
  CATEGORY_MAX: 100,
  KET_CODE_MAX: 40,
  PAYMENT_METHOD_MAX: 60,
  RECEIPT_IMAGE_MAX: 450000,
  RECEIPT_FILE_NAME_MAX: 160,
  MAX_MONEY: 10000000000,
} as const;

export function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  if (!str && fallback) return fallback.slice(0, maxLen);
  return str.slice(0, maxLen);
}

export function sanitizeFirestoreId(rawId: string, fallbackPrefix = 'id'): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  if (cleaned.length >= 1 && BLUEPRINT_LIMITS.ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function normalizeIsoDate(rawDate: string): string {
  const trimmed = rawDate.trim();
  if (BLUEPRINT_LIMITS.DATE_REGEX.test(trimmed)) {
    return trimmed;
  }
  return new Date().toISOString().slice(0, 10);
}

export function normalizePositiveAmount(rawAmount: number): number {
  const num = Number(rawAmount);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return Math.min(Math.round(num), BLUEPRINT_LIMITS.MAX_MONEY);
}

export function normalizeNonNegativeBalance(rawBalance: number): number {
  const num = Number(rawBalance);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(Math.round(num), BLUEPRINT_LIMITS.MAX_MONEY);
}

export function normalizeScope(rawScope: string): ExpenseScope {
  return rawScope === 'mes' ? 'mes' : 'proyek';
}

export function buildReportFields(metadata: ReportMetadata) {
  return {
    documentTitle: clampString(metadata.documentTitle, BLUEPRINT_LIMITS.DOC_TITLE_MAX, 'Laporan Pengeluaran Kas'),
    projectName: clampString(metadata.projectName, BLUEPRINT_LIMITS.PROJECT_NAME_MAX, 'Proyek'),
    mesLocation: clampString(metadata.mesLocation, BLUEPRINT_LIMITS.MES_LOCATION_MAX, 'Mes Karyawan'),
    periodLabel: clampString(metadata.periodLabel, BLUEPRINT_LIMITS.PERIOD_LABEL_MAX, '-'),
    picName: clampString(metadata.picName, BLUEPRINT_LIMITS.PERSON_NAME_MAX, 'PIC Proyek'),
    financeName: clampString(metadata.financeName, BLUEPRINT_LIMITS.PERSON_NAME_MAX, 'Finance'),
    openingBalance: normalizeNonNegativeBalance(metadata.openingBalance),
    ...(metadata.periodMode ? { periodMode: metadata.periodMode } : {}),
  };
}

export function buildItemFields(item: Omit<ExpenseItem, 'id'> & { id?: string }) {
  const base: {
    date: string;
    referenceNo: string;
    description: string;
    category: string;
    amount: number;
    scope: ExpenseScope;
    ketCode?: string;
    paymentMethod?: string;
    receiptImage?: string;
    receiptFileName?: string;
  } = {
    date: normalizeIsoDate(item.date),
    referenceNo: clampString(item.referenceNo, BLUEPRINT_LIMITS.REF_NO_MAX, ''),
    description: clampString(item.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX, 'Pengeluaran Kas'),
    category: clampString(item.category, BLUEPRINT_LIMITS.CATEGORY_MAX, 'Lainnya'),
    amount: normalizePositiveAmount(item.amount),
    scope: normalizeScope(item.scope),
  };

  if (item.ketCode && item.ketCode.trim()) {
    base.ketCode = clampString(item.ketCode, BLUEPRINT_LIMITS.KET_CODE_MAX);
  }
  if (item.paymentMethod && item.paymentMethod.trim()) {
    base.paymentMethod = clampString(item.paymentMethod, BLUEPRINT_LIMITS.PAYMENT_METHOD_MAX);
  }
  if (
    item.receiptImage &&
    item.receiptImage.startsWith('data:image/') &&
    item.receiptImage.length >= 22 &&
    item.receiptImage.length <= BLUEPRINT_LIMITS.RECEIPT_IMAGE_MAX
  ) {
    base.receiptImage = item.receiptImage;
  }
  if (item.receiptFileName && item.receiptFileName.trim()) {
    base.receiptFileName = clampString(item.receiptFileName, BLUEPRINT_LIMITS.RECEIPT_FILE_NAME_MAX);
  }

  return base;
}

export function hasValidReceiptImagePayload(dataUrl: string): boolean {
  return (
    typeof dataUrl === 'string' &&
    dataUrl.startsWith('data:image/') &&
    dataUrl.length >= 22 &&
    dataUrl.length <= BLUEPRINT_LIMITS.RECEIPT_IMAGE_MAX
  );
}

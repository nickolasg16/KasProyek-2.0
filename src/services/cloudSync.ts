import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import type { ExpenseItem, ReportMetadata } from '../types/report';
import {
  BLUEPRINT_LIMITS,
  buildItemFields,
  buildReportFields,
  clampString,
  hasValidReceiptImagePayload,
  sanitizeFirestoreId,
} from '../utils/cloudPayload';
import { db, handleFirestoreError, OperationType } from './firebase';

export const DEFAULT_REPORT_ID = 'utama';

interface BatchCommitUnit {
  run: (batch: WriteBatch) => void;
}

async function commitInChunks(units: BatchCommitUnit[], path: string): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < units.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = units.slice(i, i + CHUNK_SIZE);
    for (const unit of slice) {
      unit.run(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export function subscribeToCloudReport(
  uid: string,
  onReportData: (metadata: ReportMetadata | null) => void,
  onItemsData: (items: ExpenseItem[]) => void,
  onError: (message: string) => void
): () => void {
  const reportPath = `users/${uid}/reports/${DEFAULT_REPORT_ID}`;
  const itemsPath = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items`;

  const unsubReport = onSnapshot(
    doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID),
    (snapshot) => {
      if (!snapshot.exists()) {
        onReportData(null);
        return;
      }
      const data = snapshot.data();
      onReportData({
        documentTitle: String(data.documentTitle ?? ''),
        projectName: String(data.projectName ?? ''),
        mesLocation: String(data.mesLocation ?? ''),
        periodLabel: String(data.periodLabel ?? ''),
        picName: String(data.picName ?? ''),
        financeName: String(data.financeName ?? ''),
        openingBalance: Number(data.openingBalance ?? 2000000),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, reportPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    }
  );

  const itemsQuery = query(
    collection(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items'),
    where('ownerId', '==', uid),
    limit(200)
  );

  const unsubItems = onSnapshot(
    itemsQuery,
    (snapshot) => {
      const nextItems: ExpenseItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const item: ExpenseItem = {
          id: docSnap.id,
          date: String(d.date ?? ''),
          referenceNo: String(d.referenceNo ?? ''),
          description: String(d.description ?? ''),
          category: String(d.category ?? ''),
          amount: Number(d.amount ?? 0),
          scope: d.scope === 'mes' ? 'mes' : 'proyek',
        };
        if (typeof d.ketCode === 'string' && d.ketCode) item.ketCode = d.ketCode;
        if (typeof d.paymentMethod === 'string' && d.paymentMethod) {
          item.paymentMethod = d.paymentMethod;
        }
        if (typeof d.receiptImage === 'string' && d.receiptImage) {
          item.receiptImage = d.receiptImage;
        }
        if (typeof d.receiptFileName === 'string' && d.receiptFileName) {
          item.receiptFileName = d.receiptFileName;
        }
        return item;
      });
      onItemsData(nextItems);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    }
  );

  return () => {
    unsubReport();
    unsubItems();
  };
}

export async function saveWorkspaceToCloud(
  user: User,
  metadata: ReportMetadata,
  items: ExpenseItem[]
): Promise<ExpenseItem[]> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const reportRef = doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID);
  const itemsCol = collection(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items');

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let reportSnap;
  try {
    reportSnap = await getDoc(reportRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/reports/${DEFAULT_REPORT_ID}`);
  }

  let existingItemsSnap;
  try {
    existingItemsSnap = await getDocs(
      query(itemsCol, where('ownerId', '==', uid), limit(200))
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `users/${uid}/reports/${DEFAULT_REPORT_ID}/items`
    );
  }

  const units: BatchCommitUnit[] = [];
  const cleanEmail = clampString(user.email, BLUEPRINT_LIMITS.EMAIL_MAX, 'user@example.com');
  const cleanDisplayName = clampString(
    user.displayName ?? cleanEmail.split('@')[0],
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );

  if (!userSnap.exists()) {
    units.push({
      run: (batch) =>
        batch.set(userRef, {
          uid,
          email: cleanEmail,
          displayName: cleanDisplayName,
          activeReportId: DEFAULT_REPORT_ID,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
    });
  } else {
    units.push({
      run: (batch) =>
        batch.update(userRef, {
          displayName: cleanDisplayName,
          activeReportId: DEFAULT_REPORT_ID,
          updatedAt: serverTimestamp(),
        }),
    });
  }

  const reportFields = buildReportFields(metadata);
  if (!reportSnap.exists()) {
    units.push({
      run: (batch) =>
        batch.set(reportRef, {
          id: DEFAULT_REPORT_ID,
          ownerId: uid,
          ...reportFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
    });
  } else {
    units.push({
      run: (batch) =>
        batch.update(reportRef, {
          ...reportFields,
          updatedAt: serverTimestamp(),
        }),
    });
  }

  const normalizedItems: ExpenseItem[] = items.slice(0, 200).map((it) => ({
    ...it,
    id: sanitizeFirestoreId(it.id, 'item'),
  }));
  const nextIds = new Set(normalizedItems.map((it) => it.id));
  const existingIds = new Set(existingItemsSnap.docs.map((d) => d.id));

  for (const existingDoc of existingItemsSnap.docs) {
    if (!nextIds.has(existingDoc.id)) {
      units.push({
        run: (batch) => batch.delete(existingDoc.ref),
      });
    }
  }

  for (const item of normalizedItems) {
    const itemRef = doc(itemsCol, item.id);
    const fields = buildItemFields(item);
    if (existingIds.has(item.id)) {
      units.push({
        run: (batch) =>
          batch.update(itemRef, {
            ...fields,
            ketCode: fields.ketCode ?? deleteField(),
            paymentMethod: fields.paymentMethod ?? deleteField(),
            receiptImage: fields.receiptImage ?? deleteField(),
            receiptFileName: fields.receiptFileName ?? deleteField(),
            updatedAt: serverTimestamp(),
          }),
      });
    } else {
      units.push({
        run: (batch) =>
          batch.set(itemRef, {
            id: item.id,
            ownerId: uid,
            reportId: DEFAULT_REPORT_ID,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
      });
    }
  }

  await commitInChunks(units, `users/${uid}/reports/${DEFAULT_REPORT_ID}`);
  return normalizedItems;
}

export async function updateCloudReportMetadata(
  uid: string,
  metadata: ReportMetadata
): Promise<void> {
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID), {
      ...buildReportFields(metadata),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudItem(uid: string, item: ExpenseItem): Promise<void> {
  const safeId = sanitizeFirestoreId(item.id, 'item');
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items', safeId), {
      id: safeId,
      ownerId: uid,
      reportId: DEFAULT_REPORT_ID,
      ...buildItemFields(item),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudItem(uid: string, item: ExpenseItem): Promise<void> {
  const safeId = sanitizeFirestoreId(item.id, 'item');
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items/${safeId}`;
  const fields = buildItemFields(item);
  try {
    await updateDoc(doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items', safeId), {
      ...fields,
      ketCode: fields.ketCode ?? deleteField(),
      paymentMethod: fields.paymentMethod ?? deleteField(),
      receiptImage: fields.receiptImage ?? deleteField(),
      receiptFileName: fields.receiptFileName ?? deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudItemReceipt(
  uid: string,
  itemId: string,
  dataUrl: string,
  fileName: string
): Promise<void> {
  if (!hasValidReceiptImagePayload(dataUrl)) {
    throw new Error('Ukuran foto nota terlalu besar untuk disinkronkan. Gunakan foto yang lebih kecil.');
  }
  const safeId = sanitizeFirestoreId(itemId, 'item');
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items', safeId), {
      receiptImage: dataUrl,
      receiptFileName: clampString(fileName, BLUEPRINT_LIMITS.RECEIPT_FILE_NAME_MAX, 'nota.jpg'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearCloudItemReceipt(uid: string, itemId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(itemId, 'item');
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items', safeId), {
      receiptImage: deleteField(),
      receiptFileName: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudItem(uid: string, itemId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(itemId, 'item');
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function replaceCloudItems(uid: string, items: ExpenseItem[]): Promise<void> {
  const itemsCol = collection(db, 'users', uid, 'reports', DEFAULT_REPORT_ID, 'items');
  const path = `users/${uid}/reports/${DEFAULT_REPORT_ID}/items`;

  let existingSnap;
  try {
    existingSnap = await getDocs(query(itemsCol, where('ownerId', '==', uid), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const normalized = items.slice(0, 200).map((it) => ({
    ...it,
    id: sanitizeFirestoreId(it.id, 'item'),
  }));
  const nextIds = new Set(normalized.map((it) => it.id));
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));

  const units: BatchCommitUnit[] = [];
  for (const docSnap of existingSnap.docs) {
    if (!nextIds.has(docSnap.id)) {
      units.push({ run: (batch) => batch.delete(docSnap.ref) });
    }
  }
  for (const item of normalized) {
    const itemRef = doc(itemsCol, item.id);
    const fields = buildItemFields(item);
    if (existingIds.has(item.id)) {
      units.push({
        run: (batch) =>
          batch.update(itemRef, {
            ...fields,
            ketCode: fields.ketCode ?? deleteField(),
            paymentMethod: fields.paymentMethod ?? deleteField(),
            receiptImage: fields.receiptImage ?? deleteField(),
            receiptFileName: fields.receiptFileName ?? deleteField(),
            updatedAt: serverTimestamp(),
          }),
      });
    } else {
      units.push({
        run: (batch) =>
          batch.set(itemRef, {
            id: item.id,
            ownerId: uid,
            reportId: DEFAULT_REPORT_ID,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
      });
    }
  }

  await commitInChunks(units, path);
}

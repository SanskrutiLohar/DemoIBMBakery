import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BakeryBudget,
  BakeryProfile,
  BakeryTransaction,
  CurrencyCode,
  ExpenseCategory,
  FIELD_LIMITS,
  getTodayISO,
  shiftMonth,
  TransactionDraft,
  validateTransactionDraft,
} from '../types/bakery';

const PROFILES_COLLECTION = 'bakeryProfiles';
const TRANSACTIONS_COLLECTION = 'bakeryTransactions';
const BUDGETS_COLLECTION = 'bakeryBudgets';

function sanitizeString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

export async function ensureBakeryProfile(uid: string, displayName?: string | null): Promise<BakeryProfile> {
  const path = `${PROFILES_COLLECTION}/${uid}`;
  const ref = doc(db, PROFILES_COLLECTION, uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as BakeryProfile;
    }
    const defaultName = displayName
      ? sanitizeString(`${displayName.split(' ')[0]}'s Bakery`, FIELD_LIMITS.BAKERY_NAME_MAX)
      : 'My Artisan Bakery';
    const newProfile = {
      ownerId: uid,
      bakeryName: defaultName,
      currency: 'USD' as CurrencyCode,
      monthlyTargetRevenue: 12000,
      monthlyExpenseBudget: 6500,
      sampleDataSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    return {
      ...newProfile,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToProfile(
  uid: string,
  onData: (profile: BakeryProfile | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = `${PROFILES_COLLECTION}/${uid}`;
  const ref = doc(db, PROFILES_COLLECTION, uid);
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as BakeryProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToTransactions(
  uid: string,
  onData: (transactions: BakeryTransaction[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, TRANSACTIONS_COLLECTION),
    where('ownerId', '==', uid),
    limit(250)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: BakeryTransaction[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BakeryTransaction, 'id'>),
      }));
      rows.sort((a, b) => {
        if (b.transactionDate !== a.transactionDate) {
          return b.transactionDate.localeCompare(a.transactionDate);
        }
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, TRANSACTIONS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToBudgets(
  uid: string,
  onData: (budgets: BakeryBudget[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, BUDGETS_COLLECTION),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: BakeryBudget[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BakeryBudget, 'id'>),
      }));
      rows.sort((a, b) => a.category.localeCompare(b.category));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, BUDGETS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function updateBakerySettings(
  uid: string,
  updates: {
    bakeryName: string;
    currency: CurrencyCode;
    monthlyTargetRevenue: number;
    monthlyExpenseBudget: number;
  }
): Promise<void> {
  const path = `${PROFILES_COLLECTION}/${uid}`;
  const cleanName = sanitizeString(updates.bakeryName, FIELD_LIMITS.BAKERY_NAME_MAX);
  if (cleanName.length < 1) {
    throw new Error('Bakery name cannot be empty.');
  }
  const targetRev = Number(updates.monthlyTargetRevenue);
  const targetExp = Number(updates.monthlyExpenseBudget);
  if (!Number.isFinite(targetRev) || targetRev < 0 || targetRev > FIELD_LIMITS.BUDGET_MAX) {
    throw new Error('Enter a valid monthly revenue target.');
  }
  if (!Number.isFinite(targetExp) || targetExp < 0 || targetExp > FIELD_LIMITS.BUDGET_MAX) {
    throw new Error('Enter a valid monthly expense budget.');
  }
  try {
    await updateDoc(doc(db, PROFILES_COLLECTION, uid), {
      bakeryName: cleanName,
      currency: updates.currency,
      monthlyTargetRevenue: Math.round(targetRev * 100) / 100,
      monthlyExpenseBudget: Math.round(targetExp * 100) / 100,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTransaction(uid: string, draft: TransactionDraft): Promise<void> {
  const validationError = validateTransactionDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }
  const id = generateId('tx');
  const path = `${TRANSACTIONS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, TRANSACTIONS_COLLECTION, id), {
      ownerId: uid,
      type: draft.type,
      amount: Math.round(Number(draft.amount) * 100) / 100,
      category: draft.category,
      description: sanitizeString(draft.description, FIELD_LIMITS.DESCRIPTION_MAX),
      vendorOrCustomer: sanitizeString(draft.vendorOrCustomer, FIELD_LIMITS.VENDOR_MAX),
      paymentMethod: draft.paymentMethod,
      transactionDate: draft.transactionDate,
      referenceNo: sanitizeString(draft.referenceNo, FIELD_LIMITS.REFERENCE_MAX),
      notes: sanitizeString(draft.notes, FIELD_LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  id: string,
  draft: TransactionDraft
): Promise<void> {
  const validationError = validateTransactionDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }
  const path = `${TRANSACTIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, TRANSACTIONS_COLLECTION, id), {
      type: draft.type,
      amount: Math.round(Number(draft.amount) * 100) / 100,
      category: draft.category,
      description: sanitizeString(draft.description, FIELD_LIMITS.DESCRIPTION_MAX),
      vendorOrCustomer: sanitizeString(draft.vendorOrCustomer, FIELD_LIMITS.VENDOR_MAX),
      paymentMethod: draft.paymentMethod,
      transactionDate: draft.transactionDate,
      referenceNo: sanitizeString(draft.referenceNo, FIELD_LIMITS.REFERENCE_MAX),
      notes: sanitizeString(draft.notes, FIELD_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(id: string): Promise<void> {
  const path = `${TRANSACTIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, TRANSACTIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertBudget(
  uid: string,
  category: ExpenseCategory,
  monthKey: string,
  monthlyLimit: number,
  existingId?: string
): Promise<void> {
  if (!FIELD_LIMITS.MONTH_PATTERN.test(monthKey)) {
    throw new Error('Select a valid month (YYYY-MM).');
  }
  const amount = Math.round(Number(monthlyLimit) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error(`Budget limit must be between 0.01 and ${FIELD_LIMITS.AMOUNT_MAX.toLocaleString()}.`);
  }
  if (existingId) {
    const path = `${BUDGETS_COLLECTION}/${existingId}`;
    try {
      await updateDoc(doc(db, BUDGETS_COLLECTION, existingId), {
        monthlyLimit: amount,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }
  const id = `bud_${monthKey.replace('-', '')}_${category.toLowerCase().replace(/[^a-z0-9]/g, '')}`.slice(0, 64);
  const path = `${BUDGETS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, BUDGETS_COLLECTION, id), {
      ownerId: uid,
      category,
      monthlyLimit: amount,
      monthKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBudget(id: string): Promise<void> {
  const path = `${BUDGETS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, BUDGETS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function clampDay(monthKey: string, day: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), lastDay);
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

export async function loadSampleBakeryData(uid: string): Promise<void> {
  const profilePath = `${PROFILES_COLLECTION}/${uid}`;
  const today = getTodayISO();
  const thisMonth = today.slice(0, 7);
  const lastMonth = shiftMonth(thisMonth, -1);
  const twoMonthsAgo = shiftMonth(thisMonth, -2);
  const currentDay = Number(today.slice(8, 10));

  const samples: Array<{
    type: 'income' | 'expense';
    amount: number;
    category: string;
    description: string;
    vendorOrCustomer: string;
    paymentMethod: 'Cash' | 'Card' | 'Bank Transfer' | 'Check' | 'Digital Wallet';
    transactionDate: string;
    referenceNo: string;
    notes: string;
  }> = [
    {
      type: 'income',
      amount: 1485.5,
      category: 'Counter Sales',
      description: 'Weekend sourdough & viennoiserie counter close',
      vendorOrCustomer: 'Walk-in Customers',
      paymentMethod: 'Card',
      transactionDate: clampDay(thisMonth, Math.max(1, currentDay - 1)),
      referenceNo: 'POS-4102',
      notes: 'Country loaves, laminated croissants, and cardamom buns sold out by 13:30.',
    },
    {
      type: 'income',
      amount: 920.0,
      category: 'Wholesale',
      description: 'Weekly bread delivery — 3 partner cafes',
      vendorOrCustomer: 'Mercer Coffee Co.',
      paymentMethod: 'Bank Transfer',
      transactionDate: clampDay(thisMonth, Math.max(1, currentDay - 3)),
      referenceNo: 'INV-2084',
      notes: '120 sourdough loaves and 90 brioche burger buns.',
    },
    {
      type: 'expense',
      amount: 615.4,
      category: 'Ingredients',
      description: 'Organic stone-milled bread flour & rye pallets',
      vendorOrCustomer: 'Heartland Grain Mill',
      paymentMethod: 'Bank Transfer',
      transactionDate: clampDay(thisMonth, Math.max(1, currentDay - 4)),
      referenceNo: 'PO-9018',
      notes: '20 sacks T65 wheat flour, 6 sacks dark rye, 10 kg sea salt.',
    },
    {
      type: 'expense',
      amount: 284.75,
      category: 'Dairy & Eggs',
      description: 'Cultured European butter & pasture eggs',
      vendorOrCustomer: 'Valley Creamery',
      paymentMethod: 'Card',
      transactionDate: clampDay(thisMonth, Math.max(1, currentDay - 2)),
      referenceNo: 'INV-7712',
      notes: 'Lamination butter blocks (84% fat) for croissant batches.',
    },
    {
      type: 'income',
      amount: 640.0,
      category: 'Custom Cakes',
      description: 'Three-tier lemon elderflower celebration cake',
      vendorOrCustomer: 'Priya & Daniel Patel',
      paymentMethod: 'Digital Wallet',
      transactionDate: clampDay(thisMonth, Math.max(1, currentDay - 5)),
      referenceNo: 'CAKE-319',
      notes: 'Final balance settled on delivery.',
    },
    {
      type: 'expense',
      amount: 148.2,
      category: 'Packaging',
      description: 'Kraft pastry boxes & greaseproof loaf bags',
      vendorOrCustomer: 'PackCraft Supplies',
      paymentMethod: 'Card',
      transactionDate: clampDay(thisMonth, Math.max(1, currentDay - 6)),
      referenceNo: 'ORD-5521',
      notes: '500 windowed pastry boxes and twine spools.',
    },
    {
      type: 'income',
      amount: 3250.0,
      category: 'Counter Sales',
      description: 'Mid-month retail register & morning pastry run',
      vendorOrCustomer: 'Walk-in Customers',
      paymentMethod: 'Card',
      transactionDate: clampDay(lastMonth, 18),
      referenceNo: 'POS-3980',
      notes: 'Combined weekend register settlement.',
    },
    {
      type: 'expense',
      amount: 1850.0,
      category: 'Staff Wages',
      description: 'Baker & front-of-house payroll settlement',
      vendorOrCustomer: 'Team Payroll',
      paymentMethod: 'Bank Transfer',
      transactionDate: clampDay(lastMonth, 25),
      referenceNo: 'PAY-1102',
      notes: 'Bi-weekly wages for morning bake crew.',
    },
    {
      type: 'income',
      amount: 2140.0,
      category: 'Catering',
      description: 'Corporate breakfast pastry boxes (85 guests)',
      vendorOrCustomer: 'Northside Design Studio',
      paymentMethod: 'Bank Transfer',
      transactionDate: clampDay(twoMonthsAgo, 14),
      referenceNo: 'INV-1998',
      notes: 'Includes almond croissants, scones, and batch brew.',
    },
    {
      type: 'expense',
      amount: 1200.0,
      category: 'Rent & Lease',
      description: 'Commercial bakery kitchen & storefront lease',
      vendorOrCustomer: 'Market Street Properties',
      paymentMethod: 'Bank Transfer',
      transactionDate: clampDay(twoMonthsAgo, 1),
      referenceNo: 'RENT-0926',
      notes: 'Monthly lease payment.',
    },
  ];

  try {
    const batch = writeBatch(db);
    samples.forEach((entry, index) => {
      const id = `seed_${uid.slice(0, 6)}_${index + 1}`;
      batch.set(doc(db, TRANSACTIONS_COLLECTION, id), {
        ownerId: uid,
        ...entry,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    batch.update(doc(db, PROFILES_COLLECTION, uid), {
      sampleDataSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

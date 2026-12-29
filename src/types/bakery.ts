import { Timestamp } from 'firebase/firestore';

export type TransactionType = 'income' | 'expense';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'INR';

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'INR',
] as const;

export const INCOME_CATEGORIES = [
  'Counter Sales',
  'Custom Cakes',
  'Wholesale',
  'Catering',
  'Coffee & Drinks',
  'Pastry Boxes',
  'Other Income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Ingredients',
  'Dairy & Eggs',
  'Packaging',
  'Staff Wages',
  'Rent & Lease',
  'Utilities',
  'Equipment',
  'Marketing',
  'Delivery',
  'Other Expense',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type BakeryCategory = IncomeCategory | ExpenseCategory;

export const PAYMENT_METHODS = [
  'Cash',
  'Card',
  'Bank Transfer',
  'Check',
  'Digital Wallet',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

// Verbatim validation constants synced with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  BAKERY_NAME_MIN: 1,
  BAKERY_NAME_MAX: 80,
  DESCRIPTION_MIN: 1,
  DESCRIPTION_MAX: 120,
  VENDOR_MAX: 80,
  REFERENCE_MAX: 32,
  NOTES_MAX: 400,
  AMOUNT_MAX: 10000000,
  BUDGET_MAX: 100000000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  MONTH_PATTERN: /^\d{4}-\d{2}$/,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
} as const;

export interface BakeryProfile {
  ownerId: string;
  bakeryName: string;
  currency: CurrencyCode;
  monthlyTargetRevenue: number;
  monthlyExpenseBudget: number;
  sampleDataSeeded: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BakeryTransaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  category: BakeryCategory;
  description: string;
  vendorOrCustomer: string;
  paymentMethod: PaymentMethod;
  transactionDate: string; // YYYY-MM-DD
  referenceNo: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TransactionDraft {
  type: TransactionType;
  amount: string;
  category: BakeryCategory;
  description: string;
  vendorOrCustomer: string;
  paymentMethod: PaymentMethod;
  transactionDate: string;
  referenceNo: string;
  notes: string;
}

export interface BakeryBudget {
  id: string;
  ownerId: string;
  category: ExpenseCategory;
  monthlyLimit: number;
  monthKey: string; // YYYY-MM
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type ActiveTab = 'overview' | 'ledger' | 'budgets' | 'settings';

export type PeriodFilter = 'current_month' | 'last_month' | 'last_3_months' | 'year_to_date' | 'all_time';

export const PERIOD_LABELS: Record<PeriodFilter, string> = {
  current_month: 'This Month',
  last_month: 'Last Month',
  last_3_months: 'Last 3 Months',
  year_to_date: 'Year to Date',
  all_time: 'All Entries',
};

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  CAD: 'en-CA',
  AUD: 'en-AU',
  INR: 'en-IN',
};

export function formatCurrency(amount: number, currency: CurrencyCode, compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(CURRENCY_LOCALES[currency] || 'en-US', {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 1 : 2,
  }).format(safe);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateISO: string): string {
  return dateISO.slice(0, 7);
}

export function getCurrentMonthKey(): string {
  return getMonthKey(getTodayISO());
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function formatShortMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short' });
}

export function formatDateDisplay(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function isDateInPeriod(dateISO: string, period: PeriodFilter, refMonthKey: string): boolean {
  if (period === 'all_time') return true;
  const txMonth = dateISO.slice(0, 7);
  if (period === 'current_month') {
    return txMonth === refMonthKey;
  }
  if (period === 'last_month') {
    return txMonth === shiftMonth(refMonthKey, -1);
  }
  if (period === 'last_3_months') {
    const start = shiftMonth(refMonthKey, -2);
    return txMonth >= start && txMonth <= refMonthKey;
  }
  if (period === 'year_to_date') {
    const year = refMonthKey.slice(0, 4);
    return dateISO.slice(0, 4) === year && txMonth <= refMonthKey;
  }
  return true;
}

export function getCategoriesForType(type: TransactionType): readonly BakeryCategory[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function validateTransactionDraft(draft: TransactionDraft): string | null {
  const amount = Number(draft.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > FIELD_LIMITS.AMOUNT_MAX) {
    return `Enter a valid amount between 0.01 and ${FIELD_LIMITS.AMOUNT_MAX.toLocaleString()}.`;
  }
  const desc = draft.description.trim();
  if (desc.length < FIELD_LIMITS.DESCRIPTION_MIN || desc.length > FIELD_LIMITS.DESCRIPTION_MAX) {
    return `Description must be between ${FIELD_LIMITS.DESCRIPTION_MIN} and ${FIELD_LIMITS.DESCRIPTION_MAX} characters.`;
  }
  if (draft.vendorOrCustomer.trim().length > FIELD_LIMITS.VENDOR_MAX) {
    return `Customer/Supplier must be ${FIELD_LIMITS.VENDOR_MAX} characters or fewer.`;
  }
  if (draft.referenceNo.trim().length > FIELD_LIMITS.REFERENCE_MAX) {
    return `Reference number must be ${FIELD_LIMITS.REFERENCE_MAX} characters or fewer.`;
  }
  if (draft.notes.trim().length > FIELD_LIMITS.NOTES_MAX) {
    return `Notes must be ${FIELD_LIMITS.NOTES_MAX} characters or fewer.`;
  }
  if (!FIELD_LIMITS.DATE_PATTERN.test(draft.transactionDate)) {
    return 'Select a valid transaction date (YYYY-MM-DD).';
  }
  const allowedCategories = getCategoriesForType(draft.type);
  if (!allowedCategories.includes(draft.category)) {
    return 'Select a valid category for this entry type.';
  }
  if (!PAYMENT_METHODS.includes(draft.paymentMethod)) {
    return 'Select a valid payment method.';
  }
  return null;
}

export function csvEscape(value: string | number): string {
  const raw = String(value ?? '');
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function exportTransactionsToCsv(
  transactions: BakeryTransaction[],
  currency: CurrencyCode,
  filename: string
): void {
  const header = [
    'Date',
    'Type',
    'Category',
    'Description',
    'Customer / Supplier',
    'Payment Method',
    'Reference',
    `Amount (${currency})`,
    'Notes',
  ];
  const rows = transactions.map((tx) => [
    csvEscape(tx.transactionDate),
    csvEscape(tx.type === 'income' ? 'Income' : 'Expense'),
    csvEscape(tx.category),
    csvEscape(tx.description),
    csvEscape(tx.vendorOrCustomer),
    csvEscape(tx.paymentMethod),
    csvEscape(tx.referenceNo),
    csvEscape((tx.type === 'expense' ? -tx.amount : tx.amount).toFixed(2)),
    csvEscape(tx.notes),
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

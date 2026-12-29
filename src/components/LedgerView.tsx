import { useMemo, useState } from 'react';
import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import {
  BakeryProfile,
  BakeryTransaction,
  EXPENSE_CATEGORIES,
  exportTransactionsToCsv,
  formatCurrency,
  formatDateDisplay,
  getCurrentMonthKey,
  INCOME_CATEGORIES,
  isDateInPeriod,
  PeriodFilter,
} from '../types/bakery';

interface LedgerViewProps {
  profile: BakeryProfile;
  transactions: BakeryTransaction[];
  period: PeriodFilter;
  onEdit: (tx: BakeryTransaction) => void;
  onDelete: (id: string) => Promise<void>;
  onRecordEntry: (type: 'income' | 'expense') => void;
}

type TypeFilter = 'all' | 'income' | 'expense';

export function LedgerView({
  profile,
  transactions,
  period,
  onEdit,
  onDelete,
  onRecordEntry,
}: LedgerViewProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const currentMonthKey = getCurrentMonthKey();

  const categoryOptions = useMemo(() => {
    if (typeFilter === 'income') return [...INCOME_CATEGORIES];
    if (typeFilter === 'expense') return [...EXPENSE_CATEGORIES];
    return [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];
  }, [typeFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (!isDateInPeriod(tx.transactionDate, period, currentMonthKey)) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (q) {
        const haystack = [
          tx.description,
          tx.category,
          tx.vendorOrCustomer,
          tx.referenceNo,
          tx.notes,
          tx.paymentMethod,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, period, currentMonthKey, typeFilter, categoryFilter, searchQuery]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const handleExportCsv = () => {
    const safeName = profile.bakeryName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'bakery';
    exportTransactionsToCsv(
      filtered,
      profile.currency,
      `${safeName}-ledger-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            {(
              [
                ['all', 'All'],
                ['income', 'Income'],
                ['expense', 'Expenses'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setTypeFilter(val);
                  setCategoryFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === val
                    ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
          >
            <option value="all">All Categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description, supplier, ref..."
              className="w-full pl-9 pr-3 py-2 text-xs text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-xs text-[#475569] font-mono-num hidden sm:block">
            {filtered.length} {filtered.length === 1 ? 'row' : 'rows'} &middot; Net{' '}
            <span className={totals.net >= 0 ? 'text-[#15803D] font-medium' : 'text-[#B91C1C] font-medium'}>
              {totals.net >= 0 ? '+' : ''}
              {formatCurrency(totals.net, profile.currency)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F7F8FA] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Ledger Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-3.5 flex items-baseline justify-between">
          <span className="text-xs font-medium text-[#64748B]">Filtered Income</span>
          <span className="font-mono-num text-base font-semibold text-[#15803D]">
            +{formatCurrency(totals.income, profile.currency)}
          </span>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-3.5 flex items-baseline justify-between">
          <span className="text-xs font-medium text-[#64748B]">Filtered Expenses</span>
          <span className="font-mono-num text-base font-semibold text-[#B91C1C]">
            -{formatCurrency(totals.expense, profile.currency)}
          </span>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-3.5 flex items-baseline justify-between">
          <span className="text-xs font-medium text-[#64748B]">Filtered Net</span>
          <span
            className={`font-mono-num text-base font-semibold ${
              totals.net >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {totals.net >= 0 ? '+' : ''}
            {formatCurrency(totals.net, profile.currency)}
          </span>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No matching ledger entries</p>
            <p className="text-xs text-[#64748B] mt-1">
              Try clearing your filters or record a new income or expense entry.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {(typeFilter !== 'all' || categoryFilter !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setCategoryFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F7F8FA] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => onRecordEntry(typeFilter === 'expense' ? 'expense' : 'income')}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer whitespace-nowrap shrink-0"
              >
                Record Entry
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-5 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Description</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Customer / Supplier</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Payment</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Type</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-2.5 px-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-5 font-mono-num text-xs text-[#475569] whitespace-nowrap">
                      {formatDateDisplay(tx.transactionDate)}
                    </td>
                    <td className="py-3 px-4 max-w-[260px]">
                      <p className="text-[#0F172A] font-medium truncate">{tx.description}</p>
                      {tx.referenceNo && (
                        <p className="font-mono-num text-[11px] text-[#64748B] truncate mt-0.5">
                          Ref {tx.referenceNo}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569] max-w-[160px] truncate">
                      {tx.vendorOrCustomer || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#64748B] whitespace-nowrap">
                      {tx.paymentMethod}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {tx.type === 'income' ? 'Income' : 'Expense'}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono-num font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, profile.currency)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === tx.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === tx.id}
                            onClick={() => void handleConfirmDelete(tx.id)}
                            className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            {deletingId === tx.id ? 'Removing...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            aria-label={`Delete ${tx.description}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

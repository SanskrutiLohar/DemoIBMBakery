import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import {
  BakeryBudget,
  BakeryProfile,
  BakeryTransaction,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonth,
} from '../types/bakery';

interface BudgetsViewProps {
  profile: BakeryProfile;
  transactions: BakeryTransaction[];
  budgets: BakeryBudget[];
  onSaveBudget: (
    category: ExpenseCategory,
    monthKey: string,
    monthlyLimit: number,
    existingId?: string
  ) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
}

export function BudgetsView({
  profile,
  transactions,
  budgets,
  onSaveBudget,
  onDeleteBudget,
}: BudgetsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [category, setCategory] = useState<ExpenseCategory>('Ingredients');
  const [limitInput, setLimitInput] = useState<string>('1500');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthStats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    const byCategory = new Map<ExpenseCategory, number>();
    for (const tx of transactions) {
      if (!tx.transactionDate.startsWith(selectedMonth)) continue;
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
        const cat = tx.category as ExpenseCategory;
        byCategory.set(cat, (byCategory.get(cat) ?? 0) + tx.amount);
      }
    }
    return { totalIncome, totalExpense, byCategory };
  }, [transactions, selectedMonth]);

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.monthKey === selectedMonth),
    [budgets, selectedMonth]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(limitInput);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Enter a positive spending limit.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const existing = monthBudgets.find((b) => b.category === category);
      await onSaveBudget(category, selectedMonth, val, existing?.id);
      setLimitInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const revRatio =
    profile.monthlyTargetRevenue > 0
      ? (monthStats.totalIncome / profile.monthlyTargetRevenue) * 100
      : 0;
  const expRatio =
    profile.monthlyExpenseBudget > 0
      ? (monthStats.totalExpense / profile.monthlyExpenseBudget) * 100
      : 0;

  return (
    <div className="space-y-6">
      {/* Month Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Monthly Budgets &amp; Targets
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Track spending limits by ingredient and operating category
          </p>
        </div>
        <div className="inline-flex items-center gap-1 bg-white border border-[#E2E8F0] rounded-md p-1">
          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
            aria-label="Previous month"
            className="p-1.5 text-[#475569] hover:text-[#0F172A] rounded hover:bg-[#F1F5F9] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-xs font-mono-num font-medium text-[#0F172A] whitespace-nowrap">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
            aria-label="Next month"
            className="p-1.5 text-[#475569] hover:text-[#0F172A] rounded hover:bg-[#F1F5F9] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Overall Monthly Goals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <span className="text-xs font-medium text-[#64748B]">Monthly Revenue Target</span>
            <span className="font-mono-num text-xs font-medium text-[#15803D]">
              {revRatio.toFixed(0)}% reached
            </span>
          </div>
          <p className="font-mono-num text-xl font-semibold text-[#0F172A]">
            {formatCurrency(monthStats.totalIncome, profile.currency)}
            <span className="text-sm font-normal text-[#64748B]">
              {' '}
              / {formatCurrency(profile.monthlyTargetRevenue, profile.currency)}
            </span>
          </p>
          <div className="w-full h-2.5 bg-[#F1F5F9] rounded-sm overflow-hidden mt-4">
            <div
              className="h-full bg-[#15803D] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, revRatio))}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <span className="text-xs font-medium text-[#64748B]">Monthly Expense Budget</span>
            <span
              className={`font-mono-num text-xs font-medium ${
                expRatio > 100
                  ? 'text-[#B91C1C]'
                  : expRatio >= 85
                  ? 'text-[#B45309]'
                  : 'text-[#475569]'
              }`}
            >
              {expRatio > 100 ? 'Over budget' : `${expRatio.toFixed(0)}% used`}
            </span>
          </div>
          <p className="font-mono-num text-xl font-semibold text-[#0F172A]">
            {formatCurrency(monthStats.totalExpense, profile.currency)}
            <span className="text-sm font-normal text-[#64748B]">
              {' '}
              / {formatCurrency(profile.monthlyExpenseBudget, profile.currency)}
            </span>
          </p>
          <div className="w-full h-2.5 bg-[#F1F5F9] rounded-sm overflow-hidden mt-4">
            <div
              className={`h-full transition-all duration-300 ${
                expRatio > 100
                  ? 'bg-[#B91C1C]'
                  : expRatio >= 85
                  ? 'bg-[#B45309]'
                  : 'bg-[#0F172A]'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, expRatio))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Cap Form + Active List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4 h-fit"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Set Category Cap
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Applies to {formatMonthLabel(selectedMonth)}
            </p>
          </div>

          <div>
            <label htmlFor="bud-cat" className="block text-xs font-medium text-[#475569] mb-1.5">
              Expense Category
            </label>
            <select
              id="bud-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bud-limit" className="block text-xs font-medium text-[#475569] mb-1.5">
              Monthly Limit ({profile.currency})
            </label>
            <input
              id="bud-limit"
              type="number"
              step="0.01"
              min="1"
              required
              placeholder="e.g. 1500"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          {error && (
            <p className="text-xs text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 px-4 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Budget Cap'}
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0]">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Category Caps ({formatMonthLabel(selectedMonth)})
            </h3>
          </div>

          {monthBudgets.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-[#475569]">
                No category caps set for {formatMonthLabel(selectedMonth)}.
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                Add caps for Ingredients, Dairy &amp; Eggs, or Staff Wages to monitor spending against limits.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {monthBudgets.map((b) => {
                const spent = monthStats.byCategory.get(b.category) ?? 0;
                const pct = b.monthlyLimit > 0 ? (spent / b.monthlyLimit) * 100 : 0;
                const statusLabel =
                  pct > 100 ? 'Over limit' : pct >= 85 ? 'Near limit' : 'Within limit';
                const statusColor =
                  pct > 100
                    ? 'text-[#B91C1C]'
                    : pct >= 85
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]';
                const barColor =
                  pct > 100
                    ? 'bg-[#B91C1C]'
                    : pct >= 85
                    ? 'bg-[#B45309]'
                    : 'bg-[#0F172A]';
                return (
                  <div key={b.id} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {b.category}
                        </p>
                        <p className={`text-xs font-medium mt-0.5 ${statusColor}`}>
                          {statusLabel} &middot; {pct.toFixed(0)}% used
                        </p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <span className="font-mono-num text-sm text-[#0F172A]">
                          {formatCurrency(spent, profile.currency)}{' '}
                          <span className="text-xs text-[#64748B]">
                            / {formatCurrency(b.monthlyLimit, profile.currency)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void onDeleteBudget(b.id)}
                          aria-label={`Remove ${b.category} budget`}
                          className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded hover:bg-[#FEE2E2]/60 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-[#F1F5F9] rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all duration-300`}
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import {
  BakeryProfile,
  BakeryTransaction,
  formatCurrency,
  formatDateDisplay,
  formatShortMonth,
  getCurrentMonthKey,
  isDateInPeriod,
  PERIOD_LABELS,
  PeriodFilter,
  shiftMonth,
} from '../types/bakery';

interface OverviewViewProps {
  profile: BakeryProfile;
  transactions: BakeryTransaction[];
  period: PeriodFilter;
  loading: boolean;
  seeding: boolean;
  onRecordEntry: (type: 'income' | 'expense') => void;
  onLoadSampleData: () => Promise<void>;
  onOpenLedger: () => void;
  onEditTransaction: (tx: BakeryTransaction) => void;
}

export function OverviewView({
  profile,
  transactions,
  period,
  loading,
  seeding,
  onRecordEntry,
  onLoadSampleData,
  onOpenLedger,
  onEditTransaction,
}: OverviewViewProps) {
  const [breakdownType, setBreakdownType] = useState<'income' | 'expense'>('expense');
  const currentMonthKey = getCurrentMonthKey();

  const filtered = useMemo(
    () => transactions.filter((tx) => isDateInPeriod(tx.transactionDate, period, currentMonthKey)),
    [transactions, period, currentMonthKey]
  );

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') {
        income += tx.amount;
        incomeCount += 1;
      } else {
        expense += tx.amount;
        expenseCount += 1;
      }
    }
    const net = income - expense;
    const margin = income > 0 ? (net / income) * 100 : 0;
    return { income, expense, net, margin, incomeCount, expenseCount };
  }, [filtered]);

  const sixMonthSeries = useMemo(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      months.push(shiftMonth(currentMonthKey, -i));
    }
    return months.map((monthKey) => {
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (tx.transactionDate.startsWith(monthKey)) {
          if (tx.type === 'income') income += tx.amount;
          else expense += tx.amount;
        }
      }
      return {
        monthKey,
        label: formatShortMonth(monthKey),
        income: Math.round(income * 100) / 100,
        expense: Math.round(expense * 100) / 100,
      };
    });
  }, [transactions, currentMonthKey]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of filtered) {
      if (tx.type === breakdownType) {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
        total += tx.amount;
      }
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        share: total > 0 ? (amount / total) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [filtered, breakdownType]);

  const recentEntries = useMemo(() => filtered.slice(0, 7), [filtered]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
          <div className="lg:col-span-5 h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 sm:p-14 text-center max-w-2xl mx-auto mt-6">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] mb-3">
          Start tracking your bakery ledger
        </h2>
        <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed mb-8 max-w-md mx-auto">
          Record your first counter sale or ingredient purchase, or load 10 realistic bakery sample entries to explore the charts and budget tracker right away.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onRecordEntry('income')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Record First Entry
          </button>
          {!profile.sampleDataSeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onLoadSampleData()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F7F8FA] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const periodLabel = PERIOD_LABELS[period];
  const revenueGoalPct =
    period === 'current_month' && profile.monthlyTargetRevenue > 0
      ? Math.round((stats.income / profile.monthlyTargetRevenue) * 100)
      : null;
  const expenseBudgetPct =
    period === 'current_month' && profile.monthlyExpenseBudget > 0
      ? Math.round((stats.expense / profile.monthlyExpenseBudget) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Total Income</span>
            <span className="text-[11px] font-medium text-[#15803D]">{periodLabel}</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[#0F172A] mt-2 tracking-tight">
            {formatCurrency(stats.income, profile.currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-2 font-mono-num">
            {stats.incomeCount} {stats.incomeCount === 1 ? 'entry' : 'entries'}
            {revenueGoalPct !== null && ` · ${revenueGoalPct}% of monthly target`}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Total Expenses</span>
            <span className="text-[11px] font-medium text-[#B91C1C]">{periodLabel}</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[#0F172A] mt-2 tracking-tight">
            {formatCurrency(stats.expense, profile.currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-2 font-mono-num">
            {stats.expenseCount} {stats.expenseCount === 1 ? 'entry' : 'entries'}
            {expenseBudgetPct !== null && ` · ${expenseBudgetPct}% of monthly budget`}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Net Profit</span>
            <span
              className={`text-[11px] font-medium ${
                stats.net >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              {stats.net >= 0 ? 'Surplus' : 'Deficit'}
            </span>
          </div>
          <p
            className={`font-mono-num text-2xl font-semibold mt-2 tracking-tight ${
              stats.net >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {stats.net >= 0 ? '+' : ''}
            {formatCurrency(stats.net, profile.currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            Income minus expenses
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Profit Margin</span>
            <span className="text-[11px] font-medium text-[#64748B]">{periodLabel}</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[#0F172A] mt-2 tracking-tight">
            {stats.income > 0 ? `${stats.margin.toFixed(1)}%` : '0.0%'}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {stats.income > 0
              ? stats.margin >= 25
                ? 'Healthy bakery margin'
                : 'Watch ingredient & labor ratios'
              : 'Add income to calculate'}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Income vs. Expenses
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Six-month cash flow comparison ({profile.currency})
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#15803D]" aria-hidden="true" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#B91C1C]" aria-hidden="true" />
                Expenses
              </span>
            </div>
          </div>

          <div className="h-[268px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sixMonthSeries}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v) => formatCurrency(Number(v), profile.currency, true)}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value), profile.currency),
                    name === 'income' ? 'Income' : 'Expenses',
                  ]}
                />
                <Bar dataKey="income" fill="#15803D" radius={[3, 3, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" fill="#B91C1C" radius={[3, 3, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Category Breakdown
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">{periodLabel}</p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md shrink-0">
              <button
                type="button"
                onClick={() => setBreakdownType('expense')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  breakdownType === 'expense'
                    ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Expenses
              </button>
              <button
                type="button"
                onClick={() => setBreakdownType('income')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  breakdownType === 'income'
                    ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <p className="text-sm text-[#64748B]">
                No {breakdownType === 'income' ? 'income' : 'expense'} entries in {periodLabel.toLowerCase()}.
              </p>
              <button
                type="button"
                onClick={() => onRecordEntry(breakdownType)}
                className="mt-3 text-xs font-medium text-[#0F172A] underline underline-offset-4 cursor-pointer"
              >
                Add {breakdownType === 'income' ? 'income' : 'expense'} entry
              </button>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {categoryBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-baseline justify-between gap-2 text-sm mb-1.5">
                    <span className="font-medium text-[#0F172A] truncate">{item.category}</span>
                    <span className="font-mono-num text-xs text-[#475569] shrink-0">
                      {formatCurrency(item.amount, profile.currency)} &middot; {item.share.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F1F5F9] rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        breakdownType === 'income' ? 'bg-[#15803D]' : 'bg-[#B91C1C]'
                      }`}
                      style={{ width: `${Math.max(2, Math.min(100, item.share))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Ledger Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">Recent Entries</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Latest activity for {periodLabel.toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLedger}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Full Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#64748B]">
            No entries match the selected period ({periodLabel}).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-6 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Description</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Type</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {recentEntries.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => onEditTransaction(tx)}
                    className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-6 font-mono-num text-xs text-[#475569] whitespace-nowrap">
                      {formatDateDisplay(tx.transactionDate)}
                    </td>
                    <td className="py-3 px-4 text-[#0F172A] max-w-[280px] truncate">
                      {tx.description}
                    </td>
                    <td className="py-3 px-4 text-[#475569] whitespace-nowrap text-xs">
                      {tx.category}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {tx.type === 'income' ? 'Income' : 'Expense'}
                    </td>
                    <td
                      className={`py-3 px-6 text-right font-mono-num font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, profile.currency)}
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

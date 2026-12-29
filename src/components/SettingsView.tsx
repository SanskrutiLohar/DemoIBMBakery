import React, { useEffect, useState } from 'react';
import {
  BakeryProfile,
  CURRENCY_CODES,
  CurrencyCode,
  FIELD_LIMITS,
} from '../types/bakery';

interface SettingsViewProps {
  profile: BakeryProfile;
  onSaveSettings: (updates: {
    bakeryName: string;
    currency: CurrencyCode;
    monthlyTargetRevenue: number;
    monthlyExpenseBudget: number;
  }) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  seeding: boolean;
}

export function SettingsView({
  profile,
  onSaveSettings,
  onLoadSampleData,
  seeding,
}: SettingsViewProps) {
  const [bakeryName, setBakeryName] = useState(profile.bakeryName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthlyTargetRevenue, setMonthlyTargetRevenue] = useState(
    String(profile.monthlyTargetRevenue)
  );
  const [monthlyExpenseBudget, setMonthlyExpenseBudget] = useState(
    String(profile.monthlyExpenseBudget)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setBakeryName(profile.bakeryName);
    setCurrency(profile.currency);
    setMonthlyTargetRevenue(String(profile.monthlyTargetRevenue));
    setMonthlyExpenseBudget(String(profile.monthlyExpenseBudget));
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await onSaveSettings({
        bakeryName,
        currency,
        monthlyTargetRevenue: Number(monthlyTargetRevenue),
        monthlyExpenseBudget: Number(monthlyExpenseBudget),
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 space-y-6"
      >
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">Bakery Settings</h2>
          <p className="text-xs text-[#64748B] mt-1">
            Configure your business name, display currency, and default monthly targets.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label htmlFor="set-name" className="block text-xs font-medium text-[#475569] mb-1.5">
              Bakery Name
            </label>
            <input
              id="set-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.BAKERY_NAME_MAX}
              value={bakeryName}
              onChange={(e) => setBakeryName(e.target.value)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-[#475569] mb-1.5">
              Currency
            </label>
            <select
              id="set-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden sm:block" />

          <div>
            <label htmlFor="set-rev" className="block text-xs font-medium text-[#475569] mb-1.5">
              Monthly Revenue Target ({currency})
            </label>
            <input
              id="set-rev"
              type="number"
              min="0"
              step="0.01"
              required
              value={monthlyTargetRevenue}
              onChange={(e) => setMonthlyTargetRevenue(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <div>
            <label htmlFor="set-exp" className="block text-xs font-medium text-[#475569] mb-1.5">
              Monthly Expense Budget ({currency})
            </label>
            <input
              id="set-exp"
              type="number"
              min="0"
              step="0.01"
              required
              value={monthlyExpenseBudget}
              onChange={(e) => setMonthlyExpenseBudget(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            />
          </div>
        </div>

        {error && (
          <p className="text-sm text-[#B91C1C]" role="alert">
            {error}
          </p>
        )}
        {savedNotice && (
          <p className="text-sm text-[#15803D]" role="status">
            Bakery settings saved.
          </p>
        )}

        <div className="pt-2 border-t border-[#E2E8F0] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {!profile.sampleDataSeeded && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0F172A]">Sample Ledger Data</h3>
            <p className="text-xs text-[#64748B] mt-1">
              Adds 10 example bakery income and expense entries across the past three months.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void onLoadSampleData()}
            className="px-4 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {seeding ? 'Loading...' : 'Load Sample Data'}
          </button>
        </div>
      )}
    </div>
  );
}

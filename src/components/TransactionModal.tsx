import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BakeryCategory,
  BakeryTransaction,
  CurrencyCode,
  FIELD_LIMITS,
  getCategoriesForType,
  getTodayISO,
  PAYMENT_METHODS,
  PaymentMethod,
  TransactionDraft,
  TransactionType,
  validateTransactionDraft,
} from '../types/bakery';

interface TransactionModalProps {
  isOpen: boolean;
  initialType?: TransactionType;
  editingTransaction: BakeryTransaction | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSubmit: (draft: TransactionDraft, editingId?: string) => Promise<void>;
}

function buildInitialDraft(
  editing: BakeryTransaction | null,
  initialType: TransactionType
): TransactionDraft {
  if (editing) {
    return {
      type: editing.type,
      amount: editing.amount.toString(),
      category: editing.category,
      description: editing.description,
      vendorOrCustomer: editing.vendorOrCustomer,
      paymentMethod: editing.paymentMethod,
      transactionDate: editing.transactionDate,
      referenceNo: editing.referenceNo,
      notes: editing.notes,
    };
  }
  return {
    type: initialType,
    amount: '',
    category: getCategoriesForType(initialType)[0],
    description: '',
    vendorOrCustomer: '',
    paymentMethod: 'Card',
    transactionDate: getTodayISO(),
    referenceNo: '',
    notes: '',
  };
}

export function TransactionModal({
  isOpen,
  initialType = 'income',
  editingTransaction,
  currency,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [draft, setDraft] = useState<TransactionDraft>(() =>
    buildInitialDraft(editingTransaction, initialType)
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(buildInitialDraft(editingTransaction, initialType));
      setError(null);
      setSaving(false);
    }
  }, [isOpen, editingTransaction, initialType]);

  if (!isOpen) return null;

  const categories = getCategoriesForType(draft.type);

  const handleTypeSwitch = (nextType: TransactionType) => {
    const nextCats = getCategoriesForType(nextType);
    setDraft((prev) => ({
      ...prev,
      type: nextType,
      category: nextCats.includes(prev.category) ? prev.category : nextCats[0],
    }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateTransactionDraft(draft);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(draft, editingTransaction?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-modal-title"
        className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-lg max-h-[92vh] overflow-y-auto"
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between sticky top-0 bg-white">
          <h2 id="tx-modal-title" className="font-display text-xl font-semibold text-[#0F172A]">
            {editingTransaction ? 'Edit Ledger Entry' : 'Record Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          <div>
            <span className="block text-xs font-medium text-[#475569] mb-2">Entry Type</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-md">
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`py-2 text-sm font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.type === 'income'
                    ? 'bg-white text-[#15803D] border border-[#E2E8F0]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Income
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`py-2 text-sm font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.type === 'expense'
                    ? 'bg-white text-[#B91C1C] border border-[#E2E8F0]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Expense
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-xs font-medium text-[#475569] mb-1.5">
                Amount ({currency})
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={FIELD_LIMITS.AMOUNT_MAX}
                required
                placeholder="0.00"
                value={draft.amount}
                onChange={(e) => setDraft((prev) => ({ ...prev, amount: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono-num text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-[#475569] mb-1.5">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={draft.transactionDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, transactionDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono-num text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-category" className="block text-xs font-medium text-[#475569] mb-1.5">
                Category
              </label>
              <select
                id="tx-category"
                value={draft.category}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, category: e.target.value as BakeryCategory }))
                }
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-method" className="block text-xs font-medium text-[#475569] mb-1.5">
                Payment Method
              </label>
              <select
                id="tx-method"
                value={draft.paymentMethod}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, paymentMethod: e.target.value as PaymentMethod }))
                }
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-desc" className="block text-xs font-medium text-[#475569] mb-1.5">
              Description
            </label>
            <input
              id="tx-desc"
              type="text"
              required
              maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
              placeholder={
                draft.type === 'income'
                  ? 'e.g. Saturday counter sales close'
                  : 'e.g. 10 sacks organic bread flour'
              }
              value={draft.description}
              onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-vendor" className="block text-xs font-medium text-[#475569] mb-1.5">
                {draft.type === 'income' ? 'Customer (Optional)' : 'Supplier (Optional)'}
              </label>
              <input
                id="tx-vendor"
                type="text"
                maxLength={FIELD_LIMITS.VENDOR_MAX}
                placeholder={draft.type === 'income' ? 'e.g. Mercer Coffee' : 'e.g. Heartland Mill'}
                value={draft.vendorOrCustomer}
                onChange={(e) => setDraft((prev) => ({ ...prev, vendorOrCustomer: e.target.value }))}
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <div>
              <label htmlFor="tx-ref" className="block text-xs font-medium text-[#475569] mb-1.5">
                Invoice / Ref (Optional)
              </label>
              <input
                id="tx-ref"
                type="text"
                maxLength={FIELD_LIMITS.REFERENCE_MAX}
                placeholder="e.g. INV-2091"
                value={draft.referenceNo}
                onChange={(e) => setDraft((prev) => ({ ...prev, referenceNo: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono-num text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="block text-xs font-medium text-[#475569] mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={FIELD_LIMITS.NOTES_MAX}
              placeholder="Batch yield, delivery memo, or receipt details..."
              value={draft.notes}
              onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A] resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? 'Saving...' : editingTransaction ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

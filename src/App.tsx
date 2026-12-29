import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Menu, Plus } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createTransaction,
  deleteBudget,
  deleteTransaction,
  ensureBakeryProfile,
  loadSampleBakeryData,
  subscribeToBudgets,
  subscribeToProfile,
  subscribeToTransactions,
  updateBakerySettings,
  updateTransaction,
  upsertBudget,
} from './services/bakeryService';
import {
  ActiveTab,
  BakeryBudget,
  BakeryProfile,
  BakeryTransaction,
  CurrencyCode,
  ExpenseCategory,
  PERIOD_LABELS,
  PeriodFilter,
  TransactionDraft,
  TransactionType,
} from './types/bakery';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { BudgetsView } from './components/BudgetsView';
import { SettingsView } from './components/SettingsView';
import { TransactionModal } from './components/TransactionModal';

const TAB_TITLES: Record<ActiveTab, string> = {
  overview: 'Overview',
  ledger: 'Ledger',
  budgets: 'Budgets',
  settings: 'Settings',
};

function BakeryApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signInBusy, setSignInBusy] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const [profile, setProfile] = useState<BakeryProfile | null>(null);
  const [transactions, setTransactions] = useState<BakeryTransaction[]>([]);
  const [budgets, setBudgets] = useState<BakeryBudget[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [period, setPeriod] = useState<PeriodFilter>('all_time');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<TransactionType>('income');
  const [editingTx, setEditingTx] = useState<BakeryTransaction | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'neutral' | 'error' } | null>(null);

  if (runtimeError) {
    throw runtimeError;
  }

  const showToast = (message: string, tone: 'neutral' | 'error' = 'neutral') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const displayName = user?.displayName ?? null;

  useEffect(() => {
    if (!authReady || !uid) {
      setProfile(null);
      setTransactions([]);
      setBudgets([]);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    setDataLoading(true);

    let unsubProfile: (() => void) | null = null;
    let unsubTx: (() => void) | null = null;
    let unsubBudgets: (() => void) | null = null;

    void (async () => {
      try {
        const ensured = await ensureBakeryProfile(uid, displayName);
        if (cancelled) return;
        setProfile(ensured);

        unsubProfile = subscribeToProfile(
          uid,
          (nextProfile) => {
            if (nextProfile) setProfile(nextProfile);
          },
          (err) => setRuntimeError(err)
        );

        unsubTx = subscribeToTransactions(
          uid,
          (rows) => {
            setTransactions(rows);
            setDataLoading(false);
          },
          (err) => setRuntimeError(err)
        );

        unsubBudgets = subscribeToBudgets(
          uid,
          (rows) => setBudgets(rows),
          (err) => setRuntimeError(err)
        );
      } catch (err) {
        if (!cancelled) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return () => {
      cancelled = true;
      unsubProfile?.();
      unsubTx?.();
      unsubBudgets?.();
    };
  }, [authReady, uid, displayName]);

  const handleSignIn = async () => {
    setSignInBusy(true);
    setSignInError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setSignInError(
        msg.includes('popup-closed')
          ? 'Sign-in popup was closed before completing.'
          : msg
      );
    } finally {
      setSignInBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleOpenNewEntry = (type: TransactionType = 'income') => {
    setEditingTx(null);
    setModalType(type);
    setModalOpen(true);
  };

  const handleOpenEditEntry = (tx: BakeryTransaction) => {
    setEditingTx(tx);
    setModalType(tx.type);
    setModalOpen(true);
  };

  const handleSaveTransaction = async (draft: TransactionDraft, editingId?: string) => {
    if (!uid) return;
    if (editingId) {
      await updateTransaction(editingId, draft);
      showToast('Ledger entry updated.');
    } else {
      await createTransaction(uid, draft);
      showToast(draft.type === 'income' ? 'Income entry recorded.' : 'Expense entry recorded.');
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    try {
      await deleteTransaction(id);
      showToast('Ledger entry deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete entry.', 'error');
    }
  };

  const handleSaveBudget = async (
    category: ExpenseCategory,
    monthKey: string,
    monthlyLimit: number,
    existingId?: string
  ) => {
    if (!uid) return;
    await upsertBudget(uid, category, monthKey, monthlyLimit, existingId);
    showToast(`${category} budget saved.`);
  };

  const handleDeleteBudget = async (id: string) => {
    try {
      await deleteBudget(id);
      showToast('Budget cap removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove budget.', 'error');
    }
  };

  const handleSaveSettings = async (updates: {
    bakeryName: string;
    currency: CurrencyCode;
    monthlyTargetRevenue: number;
    monthlyExpenseBudget: number;
  }) => {
    if (!uid) return;
    await updateBakerySettings(uid, updates);
    showToast('Bakery settings updated.');
  };

  const handleLoadSampleData = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await loadSampleBakeryData(uid);
      showToast('Loaded 10 sample bakery transactions.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <p className="text-sm text-[#64748B]">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <SignInView onSignIn={handleSignIn} error={signInError} busy={signInBusy} />;
  }

  const activeProfile: BakeryProfile = profile ?? {
    ownerId: user.uid,
    bakeryName: 'My Artisan Bakery',
    currency: 'USD',
    monthlyTargetRevenue: 12000,
    monthlyExpenseBudget: 6500,
    sampleDataSeeded: false,
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        bakeryName={activeProfile.bakeryName}
        userEmail={user.email}
        userDisplayName={user.displayName}
        userPhotoUrl={user.photoURL}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] truncate hidden sm:inline">
                {activeProfile.bakeryName}
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#0F172A] whitespace-nowrap shrink-0">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {(activeTab === 'overview' || activeTab === 'ledger') && (
              <select
                aria-label="Select time period"
                value={period}
                onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
                className="px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F172A]"
              >
                {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((key) => (
                  <option key={key} value={key}>
                    {PERIOD_LABELS[key]}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => handleOpenNewEntry('income')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Entry</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1320px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              profile={activeProfile}
              transactions={transactions}
              period={period}
              loading={dataLoading}
              seeding={seeding}
              onRecordEntry={handleOpenNewEntry}
              onLoadSampleData={handleLoadSampleData}
              onOpenLedger={() => setActiveTab('ledger')}
              onEditTransaction={handleOpenEditEntry}
            />
          )}

          {activeTab === 'ledger' && (
            <LedgerView
              profile={activeProfile}
              transactions={transactions}
              period={period}
              onEdit={handleOpenEditEntry}
              onDelete={handleDeleteTransaction}
              onRecordEntry={handleOpenNewEntry}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              profile={activeProfile}
              transactions={transactions}
              budgets={budgets}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              profile={activeProfile}
              onSaveSettings={handleSaveSettings}
              onLoadSampleData={handleLoadSampleData}
              seeding={seeding}
            />
          )}
        </main>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        initialType={modalType}
        editingTransaction={editingTx}
        currency={activeProfile.currency}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSaveTransaction}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md text-xs font-medium border ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              : 'bg-[#0F172A] text-white border-[#0F172A]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BakeryApp />
    </ErrorBoundary>
  );
}

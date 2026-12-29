import { useState } from 'react';
import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  PieChart,
  Settings,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types/bakery';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  bakeryName: string;
  userEmail: string | null;
  userDisplayName: string | null;
  userPhotoUrl: string | null;
  onSignOut: () => Promise<void>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const EMBLEM_IMAGE = '/src/assets/images/bakery_emblem_mark_1798525308989.jpg';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'ledger', label: 'Ledger', icon: BookOpen },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  bakeryName,
  userEmail,
  userDisplayName,
  userPhotoUrl,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const initials = (userDisplayName || userEmail || 'B')
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const content = (
    <div className="flex flex-col h-full w-64 bg-white border-r border-[#E2E8F0]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {!emblemFailed ? (
            <img
              src={EMBLEM_IMAGE}
              alt="Bakery loaf mark"
              referrerPolicy="no-referrer"
              onError={() => setEmblemFailed(true)}
              className="w-8 h-8 rounded-md object-cover border border-[#E2E8F0] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-md bg-[#E2E8F0] flex items-center justify-center text-[11px] font-semibold text-[#0F172A] shrink-0">
              C&amp;L
            </div>
          )}
          <span className="font-display text-[17px] font-semibold tracking-tight text-[#0F172A] truncate">
            Crumb &amp; Ledger
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-5 pt-5 pb-3">
        <p className="text-[11px] font-medium text-[#64748B]">Active Bakery</p>
        <p className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">{bakeryName}</p>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectTab(id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E2E8F0] space-y-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {userPhotoUrl && !avatarFailed ? (
            <img
              src={userPhotoUrl}
              alt={userDisplayName || 'Owner avatar'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-xs font-semibold text-[#0F172A] shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#0F172A] truncate">
              {userDisplayName || 'Bakery Owner'}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">{userEmail || ''}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] bg-[#F7F8FA] border border-[#E2E8F0] rounded-md hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{content}</aside>
        </div>
      )}
    </>
  );
}

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  error: string | null;
  busy: boolean;
}

const HERO_IMAGE = '/src/assets/images/bakery_hero_counter_1798525299020.jpg';
const EMBLEM_IMAGE = '/src/assets/images/bakery_emblem_mark_1798525308989.jpg';

export function SignInView({ onSignIn, error, busy }: SignInViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F8FA] grid lg:grid-cols-12">
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-16 bg-white border-r border-[#E2E8F0]">
        <div className="flex items-center gap-3">
          {!emblemFailed ? (
            <img
              src={EMBLEM_IMAGE}
              alt="Scored sourdough loaf"
              referrerPolicy="no-referrer"
              onError={() => setEmblemFailed(true)}
              className="w-9 h-9 rounded-md object-cover border border-[#E2E8F0]"
            />
          ) : (
            <div className="w-9 h-9 rounded-md bg-[#E2E8F0] flex items-center justify-center text-xs font-semibold text-[#0F172A]">
              C&amp;L
            </div>
          )}
          <span className="font-display text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            Crumb &amp; Ledger
          </span>
        </div>

        <div className="my-12 max-w-md">
          <p className="text-xs font-medium text-[#64748B] mb-3">
            Bakery Financial Ledger
          </p>
          <h1 className="font-display text-4xl sm:text-[42px] leading-[1.12] font-semibold tracking-tight text-[#0F172A] mb-5">
            Every loaf sold and every sack bought, accounted for.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#475569] mb-8">
            Record daily counter sales, wholesale deliveries, ingredient purchases, and operating costs in one calm ledger synced to your cloud workspace.
          </p>

          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={busy}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            {busy ? (
              <span>Signing in...</span>
            ) : (
              <>
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {error && (
            <p className="mt-4 text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="mt-10 pt-8 border-t border-[#E2E8F0] grid grid-cols-3 gap-6">
            <div>
              <p className="font-mono-num text-sm font-semibold text-[#0F172A]">Income</p>
              <p className="text-xs text-[#64748B] mt-1">Counter, cakes &amp; wholesale</p>
            </div>
            <div>
              <p className="font-mono-num text-sm font-semibold text-[#0F172A]">Expenses</p>
              <p className="text-xs text-[#64748B] mt-1">Flour, dairy, rent &amp; payroll</p>
            </div>
            <div>
              <p className="font-mono-num text-sm font-semibold text-[#0F172A]">Reports</p>
              <p className="text-xs text-[#64748B] mt-1">Profit margins &amp; CSV export</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#64748B]">
          Crumb &amp; Ledger &middot; Private owner-scoped accounting
        </p>
      </div>

      <div className="hidden lg:block lg:col-span-6 xl:col-span-7 relative min-h-[540px] bg-[#1E293B] overflow-hidden">
        {!heroFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Artisan bakery counter with sourdough loaves lined along oak shelves in morning light"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#334155] flex items-center justify-center p-12">
            <span className="font-display text-3xl text-white/80">Crumb &amp; Ledger</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-12">
          <div className="max-w-lg text-white">
            <p className="font-display text-2xl leading-snug font-medium">
              Clarity on ingredients, labor, and daily register margin before the next morning bake.
            </p>
            <p className="text-xs text-white/80 mt-3">
              Multi-currency support &middot; Monthly category caps &middot; Instant cloud sync
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import { Crown, Globe, ShieldCheck, Sparkles, Table2 } from 'lucide-react';
import { APP_NAME } from '../config';
import type { Language, TranslationKeys } from '../i18n/translations';
import type { StoredLicense } from '../lib/license';

interface HeaderProps {
  lang: Language;
  onToggleLang: (lang: Language) => void;
  t: (key: TranslationKeys) => string;
  license: StoredLicense | null;
  onOpenUpgrade: () => void;
}

export function Header({
  lang,
  onToggleLang,
  t,
  license,
  onOpenUpgrade,
}: HeaderProps) {
  const isPro = Boolean(license);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-inner">
            <Table2 className="h-5 w-5" strokeWidth={2.25} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                {APP_NAME}
              </span>
              {isPro ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-inset ring-amber-400/30">
                  <Crown className="h-3 w-3" />
                  PRO
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300 ring-1 ring-inset ring-slate-700">
                  {t('freePlan')}
                </span>
              )}
            </div>
            <p className="hidden text-xs text-slate-400 sm:block">{t('appTagline')}</p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Privacy Shield Badge */}
          <div
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-500/30"
            title="All parsing, cleaning, merging, and reconciliation run strictly in browser memory."
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{t('privacyBadge')}</span>
          </div>

          {/* Bilingual EN / VI Switcher */}
          <div className="inline-flex items-center rounded-lg bg-slate-800 p-0.5 text-xs ring-1 ring-slate-700">
            <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                lang === 'en'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('vi')}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                lang === 'vi'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              VI
            </button>
          </div>

          {/* Pro / Upgrade CTA */}
          {isPro ? (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/30 transition hover:bg-slate-700"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>{t('manageLicense')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-900"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t('unlockPro')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

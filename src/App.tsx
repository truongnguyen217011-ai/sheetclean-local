import {
  BookMarked,
  CheckCircle2,
  Crown,
  GitCompareArrows,
  Layers,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CleanTab } from './components/CleanTab';
import { Header } from './components/Header';
import { MergeTab } from './components/MergeTab';
import { RecipesTab } from './components/RecipesTab';
import { ReconcileTab } from './components/ReconcileTab';
import { UpgradeModal } from './components/UpgradeModal';
import { APP_NAME, APP_VERSION } from './config';
import { createDefaultCleaningConfig } from './engine/cleaner';
import type { CleaningConfig, ParsedSheet } from './engine/types';
import { type Language, type TranslationKeys, translations } from './i18n/translations';
import { loadStoredLicense, type StoredLicense } from './lib/license';

type WorkspaceTab = 'clean' | 'merge' | 'reconcile' | 'recipes';

const LANG_STORAGE_KEY = 'sheetclean_local_lang';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'vi' ? 'vi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('clean');
  const [license, setLicense] = useState<StoredLicense | null>(() => loadStoredLicense());
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  // Shared Clean + Recipes state
  const [rawSheet, setRawSheet] = useState<ParsedSheet | null>(null);
  const [isCleanDemo, setIsCleanDemo] = useState(false);
  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>(
    createDefaultCleaningConfig
  );

  // Ephemeral toast notification
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleToggleLang = (next: Language) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const t = useCallback((key: TranslationKeys) => translations[lang][key], [lang]);
  const isPro = Boolean(license);

  const tabs: Array<{
    id: WorkspaceTab;
    labelKey: TranslationKeys;
    icon: typeof Wand2;
    proBadge?: boolean;
  }> = [
    { id: 'clean', labelKey: 'tabClean', icon: Wand2 },
    { id: 'merge', labelKey: 'tabMerge', icon: Layers, proBadge: true },
    { id: 'reconcile', labelKey: 'tabReconcile', icon: GitCompareArrows, proBadge: true },
    { id: 'recipes', labelKey: 'tabRecipes', icon: BookMarked, proBadge: true },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        lang={lang}
        onToggleLang={handleToggleLang}
        t={t}
        license={license}
        onOpenUpgrade={() => setUpgradeOpen(true)}
      />

      {/* Workspace Tab Navigation */}
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t(tab.labelKey)}</span>
                {tab.proBadge && !isPro && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    <Crown className="h-2.5 w-2.5" />
                    {t('proBadge')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'clean' && (
          <CleanTab
            rawSheet={rawSheet}
            isDemo={isCleanDemo}
            config={cleaningConfig}
            isPro={isPro}
            onSheetLoaded={(sheet, demo, nextCfg) => {
              setRawSheet(sheet);
              setIsCleanDemo(demo);
              if (nextCfg) setCleaningConfig(nextCfg);
            }}
            onConfigChange={setCleaningConfig}
            onReset={() => {
              setRawSheet(null);
              setIsCleanDemo(false);
              setCleaningConfig(createDefaultCleaningConfig());
            }}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onNotify={notify}
            t={t}
          />
        )}

        {activeTab === 'merge' && (
          <MergeTab
            isPro={isPro}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onNotify={notify}
            t={t}
          />
        )}

        {activeTab === 'reconcile' && (
          <ReconcileTab
            isPro={isPro}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onNotify={notify}
            t={t}
          />
        )}

        {activeTab === 'recipes' && (
          <RecipesTab
            rawSheet={rawSheet}
            isDemo={isCleanDemo}
            config={cleaningConfig}
            isPro={isPro}
            onApplyRecipe={(nextCfg) => {
              setCleaningConfig(nextCfg);
              if (rawSheet) setActiveTab('clean');
            }}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onNotify={notify}
            t={t}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              <strong>{APP_NAME}</strong> v{APP_VERSION} · Offline-First Browser Engine · 0 Bytes
              Uploaded
            </span>
          </div>
          <span>CSV (UTF-8 BOM) · Excel (.xlsx / .xls) · Financial Reconciliation</span>
        </div>
      </footer>

      {/* Upgrade & License Modal */}
      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        license={license}
        onLicenseChange={setLicense}
        t={t}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl ring-1 ring-slate-700">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

import { Sparkles } from 'lucide-react';
import type { TranslationKeys } from '../i18n/translations';

interface DemoBannerProps {
  message: string;
  showUpgradeCta?: boolean;
  onUpgrade?: () => void;
  t: (key: TranslationKeys) => string;
}

export function DemoBanner({
  message,
  showUpgradeCta = true,
  onUpgrade,
  t,
}: DemoBannerProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/90 px-4 py-2.5 text-sm text-indigo-950">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <span className="font-medium">{message}</span>
      </div>
      {showUpgradeCta && onUpgrade && (
        <button
          type="button"
          onClick={onUpgrade}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          {t('unlockPro')}
        </button>
      )}
    </div>
  );
}

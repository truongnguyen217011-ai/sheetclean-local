import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { GUMROAD_CHECKOUT_URL } from '../config';
import type { TranslationKeys } from '../i18n/translations';
import {
  clearStoredLicense,
  setDevProPreview,
  type StoredLicense,
  verifyGumroadLicenseKey,
} from '../lib/license';

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  license: StoredLicense | null;
  onLicenseChange: (license: StoredLicense | null) => void;
  t: (key: TranslationKeys) => string;
}

export function UpgradeModal({
  open,
  onClose,
  license,
  onLicenseChange,
  t,
}: UpgradeModalProps) {
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  if (!open) return null;

  const isPro = Boolean(license);
  const isDevBuild = import.meta.env.DEV;

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    const outcome = await verifyGumroadLicenseKey(licenseKey);
    setLoading(false);

    if (outcome.ok && outcome.license) {
      onLicenseChange(outcome.license);
      setLicenseKey('');
      setFeedback({ type: 'success', text: outcome.message });
    } else {
      setFeedback({ type: 'error', text: outcome.message });
    }
  };

  const handleDeactivate = () => {
    clearStoredLicense();
    onLicenseChange(null);
    setFeedback(null);
  };

  const handleToggleDevPreview = () => {
    const nextEnabled = !(license?.source === 'dev-preview');
    const updated = setDevProPreview(nextEnabled);
    onLicenseChange(updated);
    setFeedback(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-900 px-6 py-5 text-white">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/30">
              <Crown className="h-3.5 w-3.5" />
              {t('proPlan')}
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight">{t('upgradeTitle')}</h2>
            <p className="mt-0.5 text-xs text-slate-300">{t('upgradeSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Active License Card */}
          {isPro && license && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div className="text-sm">
                  <p className="font-semibold text-emerald-950">
                    {t('manageLicense')} ({license.licenseKeyMasked})
                  </p>
                  <p className="text-xs text-emerald-800">
                    {license.email ? `${license.email} · ` : ''}
                    {license.source === 'dev-preview'
                      ? 'Local Dev Preview Mode'
                      : 'Verified via Gumroad'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDeactivate}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
              >
                {t('deactivateBtn')}
              </button>
            </div>
          )}

          {/* Free vs Pro Comparison */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-sm font-bold text-slate-800">{t('freeTierHeading')}</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                {(['freeFeature1', 'freeFeature2', 'freeFeature3', 'freeFeature4'] as const).map(
                  (k) => (
                    <li key={k} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{t(k)}</span>
                    </li>
                  )
                )}
              </ul>
            </div>

            <div className="rounded-xl border-2 border-indigo-500 bg-indigo-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-indigo-950">{t('proTierHeading')}</h3>
                <Crown className="h-4 w-4 text-amber-500" />
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-800">
                {(
                  [
                    'proFeature1',
                    'proFeature2',
                    'proFeature3',
                    'proFeature4',
                    'proFeature5',
                  ] as const
                ).map((k) => (
                  <li key={k} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="font-medium">{t(k)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Gumroad Purchase CTA */}
          {!isPro && (
            <a
              href={GUMROAD_CHECKOUT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <span>{t('buyOnGumroad')}</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          )}

          {/* License Key Input Form */}
          <form
            onSubmit={handleActivate}
            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
              {t('alreadyHaveKey')}
            </label>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder={t('licensePlaceholder')}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? t('verifyingBtn') : t('activateBtn')}
              </button>
            </div>

            {feedback && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-lg p-2.5 text-xs ${
                  feedback.type === 'success'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>{t('licensePrivacyNote')}</span>
            </p>
          </form>

          {/* DEV-ONLY Local Preview Toggle (completely stripped in production builds) */}
          {isDevBuild && (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-amber-900">
                <Wrench className="h-4 w-4 text-amber-600" />
                <span className="font-semibold">{t('devModeLabel')}</span>
                <span className="text-amber-700">(import.meta.env.DEV only)</span>
              </div>
              <button
                type="button"
                onClick={handleToggleDevPreview}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
              >
                {license?.source === 'dev-preview'
                  ? t('devModeToggleOn')
                  : t('devModeToggleOff')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

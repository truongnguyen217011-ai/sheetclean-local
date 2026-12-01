import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Crown,
  Download,
  FileSpreadsheet,
  GitCompareArrows,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { downloadReconcileXlsx } from '../engine/exporter';
import { parseFile } from '../engine/parser';
import { reconcileSheets } from '../engine/reconciler';
import { getDemoReconcilePair } from '../engine/sampleData';
import type { ParsedSheet, ReconcileConfig } from '../engine/types';
import type { TranslationKeys } from '../i18n/translations';
import { DemoBanner } from './DemoBanner';
import { FileDropzone } from './FileDropzone';

interface ReconcileTabProps {
  isPro: boolean;
  onOpenUpgrade: () => void;
  onNotify: (msg: string) => void;
  t: (key: TranslationKeys) => string;
}

type ResultSubTab = 'mismatch' | 'onlyLeft' | 'onlyRight' | 'matched';

function formatMoney(val: number | null): string {
  if (val === null) return '—';
  return val.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ReconcileTab({
  isPro,
  onOpenUpgrade,
  onNotify,
  t,
}: ReconcileTabProps) {
  const [leftSheet, setLeftSheet] = useState<ParsedSheet | null>(null);
  const [rightSheet, setRightSheet] = useState<ParsedSheet | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<ResultSubTab>('mismatch');
  const [error, setError] = useState<string | null>(null);

  const [config, setConfig] = useState<ReconcileConfig>({
    leftKeyColumn: '',
    rightKeyColumn: '',
    leftAmountColumn: '',
    rightAmountColumn: '',
    tolerance: 0.01,
    caseInsensitiveKeys: true,
  });

  const handleLoadDemo = () => {
    setError(null);
    const demo = getDemoReconcilePair();
    setLeftSheet(demo.leftSheet);
    setRightSheet(demo.rightSheet);
    setConfig(demo.recommendedConfig);
    setIsDemo(true);
    setActiveSubTab('mismatch');
    onNotify('Demo Orders vs Payouts loaded — 3 financial discrepancies detected!');
  };

  const handleSelectSide = async (side: 'left' | 'right', files: File[]) => {
    if (!isPro) {
      onOpenUpgrade();
      return;
    }
    const file = files[0];
    if (!file) return;
    setError(null);
    try {
      const parsed = await parseFile(file);
      if (isDemo) {
        // Switching from demo to custom files clears the other demo side
        if (side === 'left') {
          setLeftSheet(parsed);
          setRightSheet(null);
        } else {
          setRightSheet(parsed);
          setLeftSheet(null);
        }
        setIsDemo(false);
      } else {
        if (side === 'left') setLeftSheet(parsed);
        else setRightSheet(parsed);
      }

      const defaultKey =
        parsed.headers.find((h) => /id|order|ref|invoice|code|mã/i.test(h)) ??
        parsed.headers[0] ??
        '';
      const defaultAmt =
        parsed.headers.find((h) => /amount|total|payout|net|gross|tiền|price/i.test(h)) ?? '';

      setConfig((prev) =>
        side === 'left'
          ? { ...prev, leftKeyColumn: defaultKey, leftAmountColumn: defaultAmt }
          : { ...prev, rightKeyColumn: defaultKey, rightAmountColumn: defaultAmt }
      );
      onNotify(`Loaded ${side === 'left' ? 'Table A' : 'Table B'}: ${parsed.fileName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse spreadsheet.');
    }
  };

  const result = useMemo(() => {
    if (!leftSheet || !rightSheet || !config.leftKeyColumn || !config.rightKeyColumn) {
      return null;
    }
    return reconcileSheets(leftSheet, rightSheet, {
      ...config,
      leftAmountColumn: config.leftAmountColumn || undefined,
      rightAmountColumn: config.rightAmountColumn || undefined,
    });
  }, [leftSheet, rightSheet, config]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {t('reconcileTitle')}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              <Crown className="h-3 w-3" />
              {t('proBadge')}
            </span>
          </div>
          <p className="text-sm text-slate-500">{t('reconcileSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Sparkles className="h-4 w-4" />
            {t('loadDemoReconcile')}
          </button>
          {(leftSheet || rightSheet) && (
            <button
              type="button"
              onClick={() => {
                setLeftSheet(null);
                setRightSheet(null);
                setIsDemo(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('clearFile')}
            </button>
          )}
        </div>
      </div>

      {/* Demo Banner */}
      {isDemo && !isPro && (
        <DemoBanner
          message={t('demoPreviewBadge')}
          showUpgradeCta
          onUpgrade={onOpenUpgrade}
          t={t}
        />
      )}

      {/* Dual Dropzones */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">{t('tableALabel')}</p>
          {leftSheet ? (
            <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center gap-2.5 truncate">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-indigo-600" />
                <div className="truncate">
                  <p className="truncate text-xs font-bold text-slate-900">{leftSheet.fileName}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {leftSheet.rows.length.toLocaleString()} {t('rows')} ·{' '}
                    {leftSheet.headers.length} {t('columns')}
                  </p>
                </div>
              </div>
              {isPro && (
                <button
                  type="button"
                  onClick={() => setLeftSheet(null)}
                  className="text-xs font-medium text-slate-400 hover:text-rose-600"
                >
                  Change
                </button>
              )}
            </div>
          ) : (
            <FileDropzone
              title={isPro ? t('dropSingleTitle') : t('proLockedReconcileTitle')}
              subtitle={isPro ? t('dropSingleSub') : t('proLockedReconcileDesc')}
              browseLabel={t('browseFiles')}
              locked={!isPro}
              lockedLabel={t('unlockPro')}
              compact
              onFilesSelected={(f) => handleSelectSide('left', f)}
              onLockedClick={onOpenUpgrade}
            />
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">{t('tableBLabel')}</p>
          {rightSheet ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center gap-2.5 truncate">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600" />
                <div className="truncate">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {rightSheet.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {rightSheet.rows.length.toLocaleString()} {t('rows')} ·{' '}
                    {rightSheet.headers.length} {t('columns')}
                  </p>
                </div>
              </div>
              {isPro && (
                <button
                  type="button"
                  onClick={() => setRightSheet(null)}
                  className="text-xs font-medium text-slate-400 hover:text-rose-600"
                >
                  Change
                </button>
              )}
            </div>
          ) : (
            <FileDropzone
              title={isPro ? t('dropSingleTitle') : t('proLockedReconcileTitle')}
              subtitle={isPro ? t('dropSingleSub') : t('proLockedReconcileDesc')}
              browseLabel={t('browseFiles')}
              locked={!isPro}
              lockedLabel={t('unlockPro')}
              compact
              onFilesSelected={(f) => handleSelectSide('right', f)}
              onLockedClick={onOpenUpgrade}
            />
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Mapping Controls */}
      {leftSheet && rightSheet && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <GitCompareArrows className="h-4 w-4 text-indigo-600" />
              <span>Column Mapping &amp; Tolerance</span>
            </div>
            {result && (
              <button
                type="button"
                onClick={() => {
                  if (!isPro && !isDemo) {
                    onOpenUpgrade();
                    return;
                  }
                  downloadReconcileXlsx(result, 'sheetclean_reconciliation_report.xlsx');
                  onNotify('Exported 5-sheet Excel Reconciliation Report (.xlsx)');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-600"
              >
                <Download className="h-3.5 w-3.5" />
                {t('exportReconcileXlsx')}
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                {t('keyColA')}
              </label>
              <select
                value={config.leftKeyColumn}
                onChange={(e) => setConfig({ ...config, leftKeyColumn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {leftSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                {t('keyColB')}
              </label>
              <select
                value={config.rightKeyColumn}
                onChange={(e) => setConfig({ ...config, rightKeyColumn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {rightSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                {t('amountColA')}
              </label>
              <select
                value={config.leftAmountColumn ?? ''}
                onChange={(e) => setConfig({ ...config, leftAmountColumn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">{t('noneKeyOnly')}</option>
                {leftSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                {t('amountColB')}
              </label>
              <select
                value={config.rightAmountColumn ?? ''}
                onChange={(e) => setConfig({ ...config, rightAmountColumn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">{t('noneKeyOnly')}</option>
                {rightSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                {t('toleranceLabel')}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={config.tolerance}
                onChange={(e) =>
                  setConfig({ ...config, tolerance: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={config.caseInsensitiveKeys}
              onChange={(e) =>
                setConfig({ ...config, caseInsensitiveKeys: e.target.checked })
              }
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
            />
            {t('caseInsensitiveKeys')}
          </label>
        </div>
      )}

      {/* Reconciliation Results Dashboard */}
      {result && (
        <div className="space-y-4">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveSubTab('matched')}
              className={`rounded-xl border p-4 text-left shadow-sm transition ${
                activeSubTab === 'matched'
                  ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                  : 'border-slate-200 bg-white hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-800">
                  {t('summaryMatched')}
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-emerald-950 tabular-nums">
                {result.summary.matchedCount.toLocaleString()}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-emerald-700 tabular-nums">
                Total: {formatMoney(result.summary.matchedTotalAmount)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('mismatch')}
              className={`rounded-xl border p-4 text-left shadow-sm transition ${
                activeSubTab === 'mismatch'
                  ? 'border-amber-500 bg-amber-50/80 ring-1 ring-amber-500'
                  : 'border-slate-200 bg-white hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-800">
                  {t('summaryMismatch')}
                </span>
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-amber-950 tabular-nums">
                {result.summary.amountMismatchCount.toLocaleString()}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-amber-800 tabular-nums">
                Net Diff (A-B): {result.summary.mismatchNetDiff >= 0 ? '+' : ''}
                {formatMoney(result.summary.mismatchNetDiff)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('onlyLeft')}
              className={`rounded-xl border p-4 text-left shadow-sm transition ${
                activeSubTab === 'onlyLeft'
                  ? 'border-rose-500 bg-rose-50/80 ring-1 ring-rose-500'
                  : 'border-slate-200 bg-white hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-800">
                  {t('summaryOnlyLeft')}
                </span>
                <AlertCircle className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-rose-950 tabular-nums">
                {result.summary.onlyInLeftCount.toLocaleString()}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-rose-700 tabular-nums">
                Missing: {formatMoney(result.summary.onlyInLeftTotalAmount)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('onlyRight')}
              className={`rounded-xl border p-4 text-left shadow-sm transition ${
                activeSubTab === 'onlyRight'
                  ? 'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-800">
                  {t('summaryOnlyRight')}
                </span>
                <AlertCircle className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-indigo-950 tabular-nums">
                {result.summary.onlyInRightCount.toLocaleString()}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-indigo-700 tabular-nums">
                Extra: {formatMoney(result.summary.onlyInRightTotalAmount)}
              </p>
            </button>
          </div>

          {/* Duplicate Warnings */}
          {result.duplicateWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                {t('duplicateWarningsTitle')} ({result.duplicateWarnings.length})
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {result.duplicateWarnings.slice(0, 12).map((w, i) => (
                  <span
                    key={i}
                    className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] ring-1 ring-amber-300"
                  >
                    {w.side === 'left' ? 'Table A' : 'Table B'}: {w.key} (×{w.count})
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Categorized Results Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap border-b border-slate-200 bg-slate-50 px-3 pt-2 text-xs font-semibold">
              {(
                [
                  ['mismatch', `${t('subtabMismatch')} (${result.amountMismatch.length})`],
                  ['onlyLeft', `${t('subtabOnlyLeft')} (${result.onlyInLeft.length})`],
                  ['onlyRight', `${t('subtabOnlyRight')} (${result.onlyInRight.length})`],
                  ['matched', `${t('subtabMatched')} (${result.matched.length})`],
                ] as [ResultSubTab, string][]
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveSubTab(tabKey)}
                  className={`border-b-2 px-3.5 py-2.5 transition ${
                    activeSubTab === tabKey
                      ? 'border-indigo-600 text-indigo-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="max-h-[420px] overflow-auto">
              {activeSubTab === 'mismatch' && (
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2.5">Key</th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">
                        Table A Amount
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">
                        Table B Amount
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">
                        Diff (A - B)
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.amountMismatch.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                          No amount mismatches found.
                        </td>
                      </tr>
                    ) : (
                      result.amountMismatch.map((item, idx) => (
                        <tr key={`${item.key}-${idx}`} className="hover:bg-amber-50/40">
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                            {item.key}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatMoney(item.leftAmount)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatMoney(item.rightAmount)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-rose-600 tabular-nums">
                            {item.diff >= 0 ? '+' : ''}
                            {formatMoney(item.diff)}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">{item.reason}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {activeSubTab === 'onlyLeft' && (
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2.5">Key</th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">Amount</th>
                      {result.leftHeaders.map((h) => (
                        <th key={h} className="border-b border-slate-200 px-3 py-2.5">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.onlyInLeft.length === 0 ? (
                      <tr>
                        <td
                          colSpan={result.leftHeaders.length + 2}
                          className="px-4 py-8 text-center text-slate-400"
                        >
                          Every Table A record was found in Table B.
                        </td>
                      </tr>
                    ) : (
                      result.onlyInLeft.map((item, idx) => (
                        <tr key={`${item.key}-${idx}`} className="hover:bg-rose-50/40">
                          <td className="px-3 py-2.5 font-mono font-semibold text-rose-700">
                            {item.key}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-700 tabular-nums">
                            {formatMoney(item.amount)}
                          </td>
                          {result.leftHeaders.map((h) => (
                            <td key={h} className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                              {item.row[h] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {activeSubTab === 'onlyRight' && (
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2.5">Key</th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">Amount</th>
                      {result.rightHeaders.map((h) => (
                        <th key={h} className="border-b border-slate-200 px-3 py-2.5">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.onlyInRight.length === 0 ? (
                      <tr>
                        <td
                          colSpan={result.rightHeaders.length + 2}
                          className="px-4 py-8 text-center text-slate-400"
                        >
                          No unexpected entries found in Table B.
                        </td>
                      </tr>
                    ) : (
                      result.onlyInRight.map((item, idx) => (
                        <tr key={`${item.key}-${idx}`} className="hover:bg-indigo-50/40">
                          <td className="px-3 py-2.5 font-mono font-semibold text-indigo-700">
                            {item.key}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-indigo-700 tabular-nums">
                            {formatMoney(item.amount)}
                          </td>
                          {result.rightHeaders.map((h) => (
                            <td key={h} className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                              {item.row[h] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {activeSubTab === 'matched' && (
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2.5">Key</th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">
                        Table A Amount
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">
                        Table B Amount
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right">Diff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.matched.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                          No matched records yet.
                        </td>
                      </tr>
                    ) : (
                      result.matched.map((item, idx) => (
                        <tr key={`${item.key}-${idx}`} className="hover:bg-emerald-50/40">
                          <td className="px-3 py-2.5 font-mono font-semibold text-emerald-800">
                            {item.key}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatMoney(item.leftAmount)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatMoney(item.rightAmount)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                            {formatMoney(item.diff)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

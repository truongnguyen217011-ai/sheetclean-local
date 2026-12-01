import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Crown,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FREE_ROW_LIMIT } from '../config';
import { autoDetectColumns, cleanSheet } from '../engine/cleaner';
import { downloadCsvWithBom, downloadXlsx } from '../engine/exporter';
import { parseFile } from '../engine/parser';
import { getDemoDirtyOrders } from '../engine/sampleData';
import type { CleaningConfig, ParsedSheet, TextCaseMode } from '../engine/types';
import type { TranslationKeys } from '../i18n/translations';
import { isRowLimitExceeded } from '../lib/license';
import { DataPreviewTable } from './DataPreviewTable';
import { DemoBanner } from './DemoBanner';
import { FileDropzone } from './FileDropzone';

interface CleanTabProps {
  rawSheet: ParsedSheet | null;
  isDemo: boolean;
  config: CleaningConfig;
  isPro: boolean;
  onSheetLoaded: (sheet: ParsedSheet, isDemo: boolean, nextConfig?: CleaningConfig) => void;
  onConfigChange: (config: CleaningConfig) => void;
  onReset: () => void;
  onOpenUpgrade: () => void;
  onNotify: (msg: string) => void;
  t: (key: TranslationKeys) => string;
}

function ColumnChipPicker({
  headers,
  selected,
  onToggle,
}: {
  headers: string[];
  selected: string[];
  onToggle: (col: string) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {headers.map((col) => {
        const active = selected.includes(col);
        return (
          <button
            key={col}
            type="button"
            onClick={() => onToggle(col)}
            className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
              active
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {col.trim() || '(blank)'}
          </button>
        );
      })}
    </div>
  );
}

export function CleanTab({
  rawSheet,
  isDemo,
  config,
  isPro,
  onSheetLoaded,
  onConfigChange,
  onReset,
  onOpenUpgrade,
  onNotify,
  t,
}: CleanTabProps) {
  const [viewMode, setViewMode] = useState<'cleaned' | 'raw'>('cleaned');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  const isTruncated = Boolean(
    rawSheet && isRowLimitExceeded(rawSheet.rows.length, isPro, isDemo)
  );

  const effectiveInputSheet = useMemo<ParsedSheet | null>(() => {
    if (!rawSheet) return null;
    if (!isTruncated) return rawSheet;
    return {
      ...rawSheet,
      rows: rawSheet.rows.slice(0, FREE_ROW_LIMIT),
    };
  }, [rawSheet, isTruncated]);

  const cleaningResult = useMemo(() => {
    if (!effectiveInputSheet) return null;
    return cleanSheet(effectiveInputSheet, config);
  }, [effectiveInputSheet, config]);

  const handleFileUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setParseError(null);
    setParsing(true);
    try {
      const parsed = await parseFile(file);
      const detected = autoDetectColumns(parsed);
      const suggestedConfig: CleaningConfig = {
        ...config,
        dateColumns: detected.dateColumns,
        numberColumns: detected.numberColumns,
        emailColumns: detected.emailColumns,
        phoneColumns: detected.phoneColumns,
        textCasingColumns: [],
        dedupeColumns: [],
      };
      onSheetLoaded(parsed, false, suggestedConfig);
      setViewMode('cleaned');
      onNotify(`Loaded ${parsed.fileName} (${parsed.rows.length.toLocaleString()} rows)`);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      setParsing(false);
    }
  };

  const handleLoadDemo = () => {
    setParseError(null);
    const { sheet, recommendedConfig } = getDemoDirtyOrders();
    onSheetLoaded(sheet, true, recommendedConfig);
    setViewMode('cleaned');
    onNotify('Demo dirty e-commerce dataset loaded — 8 rules applied live!');
  };

  const toggleColumnIn = (
    key:
      | 'dedupeColumns'
      | 'dateColumns'
      | 'numberColumns'
      | 'textCasingColumns'
      | 'emailColumns'
      | 'phoneColumns',
    col: string
  ) => {
    const current = config[key];
    const next = current.includes(col)
      ? current.filter((c) => c !== col)
      : [...current, col];
    onConfigChange({ ...config, [key]: next });
  };

  const handleExportCsv = () => {
    if (!cleaningResult) return;
    downloadCsvWithBom(cleaningResult.sheet);
    onNotify('Exported UTF-8 BOM CSV (Excel-ready)');
  };

  const handleExportXlsx = () => {
    if (!cleaningResult) return;
    if (!isPro && !isDemo) {
      onOpenUpgrade();
      return;
    }
    downloadXlsx(cleaningResult.sheet, cleaningResult.sheet.fileName, 'Cleaned Data');
    onNotify('Exported styled .xlsx workbook');
  };

  const stats = cleaningResult?.stats;
  const totalCellsFixed = stats
    ? stats.cellsTrimmed +
      stats.datesNormalized +
      stats.numbersNormalized +
      stats.casingUpdated +
      stats.emailsNormalized +
      stats.phonesNormalized
    : 0;

  return (
    <div className="space-y-5">
      {/* Top Hero / Empty State */}
      {!rawSheet ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                {t('cleanTitle')}
              </h1>
              <p className="text-sm text-slate-500">{t('cleanSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Sparkles className="h-4 w-4" />
              {t('loadDemo')}
            </button>
          </div>

          <FileDropzone
            title={parsing ? 'Parsing locally...' : t('dropSingleTitle')}
            subtitle={t('dropSingleSub')}
            browseLabel={t('browseFiles')}
            onFilesSelected={handleFileUpload}
          />

          {!isPro && (
            <p className="text-center text-xs text-slate-500">{t('freeRowLimitNotice')}</p>
          )}

          {parseError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{parseError}</span>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Demo Banner */}
          {isDemo && (
            <DemoBanner
              message={t('demoCleanBadge')}
              showUpgradeCta={!isPro}
              onUpgrade={onOpenUpgrade}
              t={t}
            />
          )}

          {/* Free Row Limit Banner */}
          {isTruncated && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {t('truncatedBanner')}{' '}
                  <strong>{rawSheet.rows.length.toLocaleString()}</strong> {t('rows')}.
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white transition hover:bg-amber-700"
              >
                {t('unlockPro')}
              </button>
            </div>
          )}

          {/* File Header + Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{rawSheet.fileName}</span>
                  {rawSheet.detectedDelimiter && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      delim:{rawSheet.detectedDelimiter === '\t' ? 'TAB' : rawSheet.detectedDelimiter}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {rawSheet.rows.length.toLocaleString()} {t('rows')} · {rawSheet.headers.length}{' '}
                  {t('columns')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                {t('exportCsv')}
              </button>

              <button
                type="button"
                onClick={handleExportXlsx}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-600"
              >
                {!isPro && !isDemo && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                <Download className="h-3.5 w-3.5" />
                {t('exportXlsx')}
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('clearFile')}
              </button>
            </div>
          </div>

          {/* Parser Warnings */}
          {rawSheet.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
              {rawSheet.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Live Before / After KPI Cards */}
          {stats && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">{t('rowsBefore')}</p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {stats.rowsBefore.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-emerald-800">{t('rowsAfter')}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <ArrowRight className="h-4 w-4 text-emerald-600" />
                  <p className="text-xl font-bold text-emerald-900 tabular-nums">
                    {stats.rowsAfter.toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">{t('removedTotal')}</p>
                <p className="mt-1 text-xl font-bold text-rose-600 tabular-nums">
                  {(stats.emptyRowsRemoved + stats.duplicatesRemoved).toLocaleString()}
                </p>
                <p className="text-[10px] text-slate-400">
                  {stats.emptyRowsRemoved} empty · {stats.duplicatesRemoved} dupes
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">{t('cellsFixed')}</p>
                <p className="mt-1 text-xl font-bold text-indigo-600 tabular-nums">
                  {totalCellsFixed.toLocaleString()}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {stats.datesNormalized} dates · {stats.numbersNormalized} nums
                </p>
              </div>
              <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:col-span-1">
                <p className="text-[11px] font-medium text-slate-500">{t('headersFixed')}</p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {stats.headersCleaned.toLocaleString()}
                </p>
                <p className="text-[10px] text-slate-400">
                  {stats.emailsNormalized} mail · {stats.phonesNormalized} tel
                </p>
              </div>
            </div>
          )}

          {/* Split Workspace: 8 Modular Cleaning Rules + Live Data Table */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left Sidebar: 8 Modular Cleaning Rules */}
            <aside className="space-y-3 lg:col-span-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Wand2 className="h-3.5 w-3.5 text-indigo-600" />
                <span>8 Cleaning Rules</span>
              </div>

              <div className="space-y-2.5">
                {/* Rule 1 */}
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-indigo-300">
                  <input
                    type="checkbox"
                    checked={config.trimWhitespace}
                    onChange={(e) =>
                      onConfigChange({ ...config, trimWhitespace: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {t('rule1Title')}
                      </span>
                      {stats && stats.cellsTrimmed > 0 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          {stats.cellsTrimmed}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{t('rule1Desc')}</p>
                  </div>
                </label>

                {/* Rule 2 */}
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-indigo-300">
                  <input
                    type="checkbox"
                    checked={config.removeEmptyRows}
                    onChange={(e) =>
                      onConfigChange({ ...config, removeEmptyRows: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {t('rule2Title')}
                      </span>
                      {stats && stats.emptyRowsRemoved > 0 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          -{stats.emptyRowsRemoved}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{t('rule2Desc')}</p>
                  </div>
                </label>

                {/* Rule 3 */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={config.deduplicate}
                      onChange={(e) =>
                        onConfigChange({ ...config, deduplicate: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {t('rule3Title')}
                        </span>
                        {stats && stats.duplicatesRemoved > 0 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            -{stats.duplicatesRemoved}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{t('rule3Desc')}</p>
                    </div>
                  </label>
                  {config.deduplicate && (
                    <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        {t('allColumnsIfEmpty')}
                      </p>
                      <ColumnChipPicker
                        headers={rawSheet.headers}
                        selected={config.dedupeColumns}
                        onToggle={(col) => toggleColumnIn('dedupeColumns', col)}
                      />
                    </div>
                  )}
                </div>

                {/* Rule 4: Dates */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={config.normalizeDates}
                      onChange={(e) =>
                        onConfigChange({ ...config, normalizeDates: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {t('rule4Title')}
                        </span>
                        {stats && stats.datesNormalized > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {stats.datesNormalized}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{t('rule4Desc')}</p>
                    </div>
                  </label>
                  {config.normalizeDates && (
                    <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">{t('dateOrderLabel')}:</span>
                        <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-[11px]">
                          {(['DMY', 'MDY'] as const).map((ord) => (
                            <button
                              key={ord}
                              type="button"
                              onClick={() => onConfigChange({ ...config, dateInputOrder: ord })}
                              className={`rounded px-2 py-0.5 font-semibold ${
                                config.dateInputOrder === ord
                                  ? 'bg-white text-indigo-700 shadow-sm'
                                  : 'text-slate-500'
                              }`}
                            >
                              {ord}
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-[11px] font-medium text-slate-500">
                        {t('selectColumns')}
                      </p>
                      <ColumnChipPicker
                        headers={rawSheet.headers}
                        selected={config.dateColumns}
                        onToggle={(col) => toggleColumnIn('dateColumns', col)}
                      />
                    </div>
                  )}
                </div>

                {/* Rule 5: Currency / Numbers */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={config.normalizeNumbers}
                      onChange={(e) =>
                        onConfigChange({ ...config, normalizeNumbers: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {t('rule5Title')}
                        </span>
                        {stats && stats.numbersNormalized > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {stats.numbersNormalized}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{t('rule5Desc')}</p>
                    </div>
                  </label>
                  {config.normalizeNumbers && (
                    <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        {t('selectColumns')}
                      </p>
                      <ColumnChipPicker
                        headers={rawSheet.headers}
                        selected={config.numberColumns}
                        onToggle={(col) => toggleColumnIn('numberColumns', col)}
                      />
                    </div>
                  )}
                </div>

                {/* Rule 6: Text Casing */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{t('rule6Title')}</span>
                    {stats && stats.casingUpdated > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        {stats.casingUpdated}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">{t('rule6Desc')}</p>

                  <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 text-[11px]">
                    {(
                      [
                        ['none', 'casingNone'],
                        ['title', 'casingTitle'],
                        ['upper', 'casingUpper'],
                        ['lower', 'casingLower'],
                      ] as [TextCaseMode, TranslationKeys][]
                    ).map(([mode, labelKey]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onConfigChange({ ...config, textCasing: mode })}
                        className={`rounded-md px-1.5 py-1 font-semibold transition ${
                          config.textCasing === mode
                            ? 'bg-white text-indigo-700 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t(labelKey)}
                      </button>
                    ))}
                  </div>

                  {config.textCasing !== 'none' && (
                    <div className="mt-2.5 border-t border-slate-100 pt-2">
                      <p className="text-[11px] font-medium text-slate-500">
                        {t('selectColumns')}
                      </p>
                      <ColumnChipPicker
                        headers={rawSheet.headers}
                        selected={config.textCasingColumns}
                        onToggle={(col) => toggleColumnIn('textCasingColumns', col)}
                      />
                    </div>
                  )}
                </div>

                {/* Rule 7: Email & Phone */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <span className="text-xs font-semibold text-slate-900">{t('rule7Title')}</span>
                  <p className="mt-0.5 text-[11px] text-slate-500">{t('rule7Desc')}</p>

                  <div className="mt-2.5 space-y-2.5 border-t border-slate-100 pt-2.5">
                    <div>
                      <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={config.normalizeEmails}
                          onChange={(e) =>
                            onConfigChange({ ...config, normalizeEmails: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                        {t('emailColsLabel')}
                      </label>
                      {config.normalizeEmails && (
                        <ColumnChipPicker
                          headers={rawSheet.headers}
                          selected={config.emailColumns}
                          onToggle={(col) => toggleColumnIn('emailColumns', col)}
                        />
                      )}
                    </div>

                    <div>
                      <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={config.normalizePhones}
                          onChange={(e) =>
                            onConfigChange({ ...config, normalizePhones: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                        {t('phoneColsLabel')}
                      </label>
                      {config.normalizePhones && (
                        <ColumnChipPicker
                          headers={rawSheet.headers}
                          selected={config.phoneColumns}
                          onToggle={(col) => toggleColumnIn('phoneColumns', col)}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Rule 8: Clean Headers */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={config.cleanHeaders}
                      onChange={(e) =>
                        onConfigChange({ ...config, cleanHeaders: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold text-slate-900">
                        {t('rule8Title')}
                      </span>
                      <p className="mt-0.5 text-[11px] text-slate-500">{t('rule8Desc')}</p>
                    </div>
                  </label>
                  {config.cleanHeaders && (
                    <label className="mt-2.5 flex cursor-pointer items-center gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={config.snakeCaseHeaders}
                        onChange={(e) =>
                          onConfigChange({ ...config, snakeCaseHeaders: e.target.checked })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                      />
                      {t('snakeCaseToggle')}
                    </label>
                  )}
                </div>
              </div>
            </aside>

            {/* Right Main Panel: Live Preview Table */}
            <section className="space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs shadow-sm">
                  <button
                    type="button"
                    onClick={() => setViewMode('cleaned')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                      viewMode === 'cleaned'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t('viewCleaned')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('raw')}
                    className={`rounded-md px-3 py-1.5 font-semibold transition ${
                      viewMode === 'raw'
                        ? 'bg-slate-800 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('viewRaw')}
                  </button>
                </div>

                {!isDemo && (
                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('loadDemo')}
                  </button>
                )}
              </div>

              {cleaningResult && effectiveInputSheet && (
                <DataPreviewTable
                  headers={
                    viewMode === 'cleaned'
                      ? cleaningResult.sheet.headers
                      : effectiveInputSheet.headers
                  }
                  rows={
                    viewMode === 'cleaned'
                      ? cleaningResult.sheet.rows
                      : effectiveInputSheet.rows
                  }
                  t={t}
                  maxHeightClass="max-h-[680px]"
                />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

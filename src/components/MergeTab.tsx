import {
  AlertTriangle,
  Crown,
  Download,
  FileSpreadsheet,
  Layers,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { downloadCsvWithBom, downloadXlsx } from '../engine/exporter';
import { createDefaultMergeConfig, mergeSheets } from '../engine/merger';
import { parseFile } from '../engine/parser';
import { getDemoBatchMergeSheets } from '../engine/sampleData';
import type { MergeConfig, ParsedSheet } from '../engine/types';
import type { TranslationKeys } from '../i18n/translations';
import { DataPreviewTable } from './DataPreviewTable';
import { DemoBanner } from './DemoBanner';
import { FileDropzone } from './FileDropzone';

interface MergeTabProps {
  isPro: boolean;
  onOpenUpgrade: () => void;
  onNotify: (msg: string) => void;
  t: (key: TranslationKeys) => string;
}

export function MergeTab({ isPro, onOpenUpgrade, onNotify, t }: MergeTabProps) {
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [config, setConfig] = useState<MergeConfig>(createDefaultMergeConfig());
  const [error, setError] = useState<string | null>(null);

  const mergeResult = useMemo(() => {
    if (sheets.length === 0) return null;
    return mergeSheets(sheets, config);
  }, [sheets, config]);

  const handleFilesSelected = async (files: File[]) => {
    if (!isPro) {
      onOpenUpgrade();
      return;
    }
    setError(null);
    try {
      const parsed = await Promise.all(files.map((f) => parseFile(f)));
      setSheets((prev) => (isDemo ? parsed : [...prev, ...parsed]));
      setIsDemo(false);
      onNotify(`Added ${parsed.length} file(s) to merge queue`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse one or more files.');
    }
  };

  const handleLoadDemo = () => {
    setError(null);
    setSheets(getDemoBatchMergeSheets());
    setIsDemo(true);
    onNotify('Loaded 3 monthly sales demo files — switch Union vs Intersect to preview!');
  };

  const handleRemoveFile = (index: number) => {
    setSheets((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{t('mergeTitle')}</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              <Crown className="h-3 w-3" />
              {t('proBadge')}
            </span>
          </div>
          <p className="text-sm text-slate-500">{t('mergeSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={handleLoadDemo}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <Sparkles className="h-4 w-4" />
          {t('loadDemoBatch')}
        </button>
      </div>

      {/* Demo Banner when Free user explores Demo */}
      {isDemo && !isPro && (
        <DemoBanner
          message={t('demoPreviewBadge')}
          showUpgradeCta
          onUpgrade={onOpenUpgrade}
          t={t}
        />
      )}

      {/* Multi-file Dropzone */}
      <FileDropzone
        title={isPro ? t('dropMultiTitle') : t('proLockedMergeTitle')}
        subtitle={isPro ? t('dropMultiSub') : t('proLockedMergeDesc')}
        browseLabel={t('browseFiles')}
        locked={!isPro}
        lockedLabel={t('unlockPro')}
        multiple
        compact={sheets.length > 0}
        onFilesSelected={handleFilesSelected}
        onLockedClick={onOpenUpgrade}
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {mergeResult && (
        <>
          {/* Controls + Queued Files */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('mergeStrategy')}
                </p>
                <div className="mt-2 space-y-2">
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50">
                    <input
                      type="radio"
                      name="mergeStrategy"
                      checked={config.strategy === 'union'}
                      onChange={() => setConfig({ ...config, strategy: 'union' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium text-slate-800">{t('strategyUnion')}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50">
                    <input
                      type="radio"
                      name="mergeStrategy"
                      checked={config.strategy === 'intersect'}
                      onChange={() => setConfig({ ...config, strategy: 'intersect' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium text-slate-800">{t('strategyIntersect')}</span>
                  </label>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 border-t border-slate-100 pt-3 text-xs font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={config.includeSourceFile}
                  onChange={(e) =>
                    setConfig({ ...config, includeSourceFile: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                {t('tagSourceFile')}
              </label>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
              <div>
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" />
                    {t('filesLoaded')} ({sheets.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSheets([]);
                      setIsDemo(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {t('clearFile')}
                  </button>
                </div>

                <ul className="mt-2.5 divide-y divide-slate-100">
                  {sheets.map((s, idx) => (
                    <li
                      key={`${s.fileName}-${idx}`}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="truncate font-semibold text-slate-800">
                          {s.fileName}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          ({s.rows.length.toLocaleString()} {t('rows')} · {s.headers.length} cols)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title={t('removeFile')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-600 tabular-nums">
                  Total merged:{' '}
                  <strong className="font-bold text-slate-900">
                    {mergeResult.totalRows.toLocaleString()}
                  </strong>{' '}
                  {t('rows')} ·{' '}
                  <strong className="font-bold text-slate-900">
                    {mergeResult.sheet.headers.length}
                  </strong>{' '}
                  {t('columns')}
                </span>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPro && !isDemo) {
                        onOpenUpgrade();
                        return;
                      }
                      downloadCsvWithBom(mergeResult.sheet, 'batch_merged');
                      onNotify('Exported merged UTF-8 BOM CSV');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('exportCsv')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPro && !isDemo) {
                        onOpenUpgrade();
                        return;
                      }
                      downloadXlsx(mergeResult.sheet, 'batch_merged', 'Merged Data');
                      onNotify('Exported merged .xlsx workbook');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('exportXlsx')}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {mergeResult.sheet.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              {mergeResult.sheet.warnings.join(' ')}
            </div>
          )}

          <DataPreviewTable
            headers={mergeResult.sheet.headers}
            rows={mergeResult.sheet.rows}
            highlightColumn={config.includeSourceFile ? config.sourceColumnName : undefined}
            t={t}
          />
        </>
      )}
    </div>
  );
}

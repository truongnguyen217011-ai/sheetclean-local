import {
  AlertCircle,
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Crown,
  Download,
  FileJson,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { FREE_ROW_LIMIT } from '../config';
import { cleanSheet } from '../engine/cleaner';
import { downloadCsvWithBom, downloadJsonFile, downloadXlsx } from '../engine/exporter';
import { parseRecipeJson, serializeRecipe } from '../engine/recipe';
import type { CleaningConfig, ParsedSheet } from '../engine/types';
import type { TranslationKeys } from '../i18n/translations';
import { isRowLimitExceeded } from '../lib/license';

interface RecipesTabProps {
  rawSheet: ParsedSheet | null;
  isDemo: boolean;
  config: CleaningConfig;
  isPro: boolean;
  onApplyRecipe: (config: CleaningConfig, recipeName: string) => void;
  onOpenUpgrade: () => void;
  onNotify: (msg: string) => void;
  t: (key: TranslationKeys) => string;
}

export function RecipesTab({
  rawSheet,
  isDemo,
  config,
  isPro,
  onApplyRecipe,
  onOpenUpgrade,
  onNotify,
  t,
}: RecipesTabProps) {
  const [recipeName, setRecipeName] = useState('Monthly Orders Cleanup');
  const [recipeDesc, setRecipeDesc] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [lastImported, setLastImported] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewJson = serializeRecipe(recipeName, config, recipeDesc);

  const handleDownloadRecipe = () => {
    if (!isPro) {
      onOpenUpgrade();
      return;
    }
    const safeName =
      recipeName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || 'sheetclean_recipe';
    downloadJsonFile(previewJson, `${safeName}.recipe.json`);
    onNotify(`Saved recipe: ${safeName}.recipe.json`);
  };

  const handleImportRecipeFile = async (file: File | undefined) => {
    if (!isPro) {
      onOpenUpgrade();
      return;
    }
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseRecipeJson(text);
      onApplyRecipe(parsed.cleaningConfig, parsed.name);
      setLastImported(parsed.name);
      onNotify(`Applied recipe "${parsed.name}" to active pipeline!`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid recipe file.');
    }
  };

  const isTruncated = Boolean(
    rawSheet && isRowLimitExceeded(rawSheet.rows.length, isPro, isDemo)
  );

  const cleanedSheet = useMemo(() => {
    if (!rawSheet) return null;
    const effectiveInput: ParsedSheet = isTruncated
      ? { ...rawSheet, rows: rawSheet.rows.slice(0, FREE_ROW_LIMIT) }
      : rawSheet;
    return cleanSheet(effectiveInput, config).sheet;
  }, [rawSheet, isTruncated, config]);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{t('recipesTitle')}</h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
            <Crown className="h-3 w-3" />
            {t('proBadge')}
          </span>
        </div>
        <p className="text-sm text-slate-500">{t('recipesSubtitle')}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Save Recipe Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">{t('saveRecipeTitle')}</h2>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {t('recipeNameLabel')}
              </label>
              <input
                type="text"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder={t('recipeNamePlaceholder')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {t('recipeDescLabel')}
              </label>
              <input
                type="text"
                value={recipeDesc}
                onChange={(e) => setRecipeDesc(e.target.value)}
                placeholder={t('recipeDescPlaceholder')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadRecipe}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-600"
            >
              {!isPro && <Crown className="h-3.5 w-3.5 text-amber-400" />}
              <Download className="h-4 w-4" />
              {t('downloadRecipeBtn')}
            </button>
          </div>
        </div>

        {/* Load Recipe + Quick Export Card */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <FileJson className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">{t('loadRecipeTitle')}</h2>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">{t('loadRecipeDesc')}</p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleImportRecipeFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => {
                if (!isPro) {
                  onOpenUpgrade();
                  return;
                }
                fileInputRef.current?.click();
              }}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {!isPro && <Crown className="h-3.5 w-3.5 text-amber-500" />}
              <Upload className="h-4 w-4" />
              {t('importRecipeBtn')}
            </button>

            {lastImported && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Loaded recipe: {lastImported}</span>
              </div>
            )}

            {importError && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{importError}</span>
              </div>
            )}
          </div>

          {/* Quick Export Hub */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">{t('quickExportTitle')}</h2>
            {cleanedSheet ? (
              <div className="mt-3 space-y-3">
                {isTruncated && rawSheet && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        {t('truncatedBanner')}{' '}
                        <strong>{rawSheet.rows.length.toLocaleString()}</strong> {t('rows')}.
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenUpgrade}
                      className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white transition hover:bg-amber-700"
                    >
                      {t('unlockPro')}
                    </button>
                  </div>
                )}
                <p className="text-xs text-slate-600 tabular-nums">
                  Ready: <strong className="text-slate-900">{cleanedSheet.fileName}</strong> (
                  {cleanedSheet.rows.length.toLocaleString()} {t('rows')} ·{' '}
                  {cleanedSheet.headers.length} {t('columns')})
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadCsvWithBom(cleanedSheet);
                      onNotify('Exported UTF-8 BOM CSV');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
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
                      downloadXlsx(cleanedSheet);
                      onNotify('Exported styled .xlsx workbook');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                  >
                    {!isPro && !isDemo && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                    <Download className="h-3.5 w-3.5" />
                    {t('exportXlsx')}
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">{t('noSheetLoadedExport')}</p>
            )}
          </div>
        </div>
      </div>

      {/* Live JSON Recipe Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-slate-100 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            {t('activeRecipeSummary')} (.json preview)
          </span>
          <span className="font-mono text-[10px] text-emerald-400">schema v1</span>
        </div>
        <pre className="max-h-72 overflow-auto font-mono text-[11px] leading-relaxed text-emerald-300">
          {previewJson}
        </pre>
      </div>
    </div>
  );
}

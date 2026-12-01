import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { DataRow } from '../engine/types';
import type { TranslationKeys } from '../i18n/translations';

interface DataPreviewTableProps {
  headers: string[];
  rows: DataRow[];
  t: (key: TranslationKeys) => string;
  pageSize?: number;
  maxHeightClass?: string;
  highlightColumn?: string;
}

export function DataPreviewTable({
  headers,
  rows,
  t,
  pageSize = 50,
  maxHeightClass = 'max-h-[460px]',
  highlightColumn,
}: DataPreviewTableProps) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      headers.some((h) => (row[h] ?? '').toLowerCase().includes(q))
    );
  }, [rows, headers, query]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  const startRowNumber = filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endRowNumber = Math.min(safePage * pageSize, filteredRows.length);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={t('searchPlaceholder')}
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
          <span>
            {t('showingRows')}{' '}
            <strong className="font-semibold text-slate-900">
              {startRowNumber.toLocaleString()}–{endRowNumber.toLocaleString()}
            </strong>{' '}
            {t('of')}{' '}
            <strong className="font-semibold text-slate-900">
              {filteredRows.length.toLocaleString()}
            </strong>{' '}
            {t('rows')} · {headers.length} {t('columns')}
          </span>

          {totalPages > 1 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t('prevPage')}
              </button>
              <span className="px-1.5 font-mono text-[11px] text-slate-500">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('nextPage')}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={`overflow-auto ${maxHeightClass}`}>
        <table className="min-w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100/95 text-[11px] font-semibold uppercase tracking-wider text-slate-600 backdrop-blur">
            <tr>
              <th className="w-12 border-b border-r border-slate-200 px-3 py-2.5 text-right font-mono text-slate-400">
                #
              </th>
              {headers.map((header) => (
                <th
                  key={header}
                  className={`whitespace-nowrap border-b border-r border-slate-200 px-3 py-2.5 last:border-r-0 ${
                    highlightColumn === header ? 'bg-indigo-50 text-indigo-800' : ''
                  }`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + 1}
                  className="px-4 py-10 text-center text-sm text-slate-400"
                >
                  {t('noDataYet')}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, idx) => {
                const absoluteRow = (safePage - 1) * pageSize + idx + 1;
                return (
                  <tr key={absoluteRow} className="transition hover:bg-slate-50/90">
                    <td className="border-r border-slate-100 bg-slate-50/50 px-3 py-2 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                      {absoluteRow}
                    </td>
                    {headers.map((header) => {
                      const val = row[header] ?? '';
                      return (
                        <td
                          key={header}
                          className={`max-w-[260px] truncate whitespace-nowrap border-r border-slate-100 px-3 py-2 text-slate-700 last:border-r-0 ${
                            highlightColumn === header ? 'bg-indigo-50/30 font-medium' : ''
                          }`}
                          title={val}
                        >
                          {val === '' ? (
                            <span className="italic text-slate-300">—</span>
                          ) : (
                            val
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

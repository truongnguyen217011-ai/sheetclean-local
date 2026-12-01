import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { ParsedSheet, ReconcileResult } from './types';

const UTF8_BOM = '\uFEFF';

/**
 * Generate a UTF-8 with BOM CSV string so Microsoft Excel opens Vietnamese/Unicode text cleanly.
 */
export function sheetToCsvWithBom(sheet: ParsedSheet): string {
  const matrix: string[][] = [
    sheet.headers,
    ...sheet.rows.map((row) => sheet.headers.map((h) => row[h] ?? '')),
  ];
  const csvBody = Papa.unparse(matrix, {
    quotes: false,
    newline: '\r\n',
  });
  return UTF8_BOM + csvBody;
}

/**
 * Compute comfortable Excel column widths from header + sample cell lengths.
 */
function computeColumnWidths(headers: string[], rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  const sample = rows.slice(0, 200);
  return headers.map((header) => {
    let maxLen = header.length;
    for (const row of sample) {
      const val = row[header];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });
}

function buildWorksheetFromObjects(
  headers: string[],
  rows: Record<string, unknown>[]
): XLSX.WorkSheet {
  const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
  ws['!cols'] = computeColumnWidths(headers, rows);
  if (headers.length > 0) {
    const lastCol = XLSX.utils.encode_col(headers.length - 1);
    const lastRow = Math.max(rows.length + 1, 1);
    ws['!autofilter'] = { ref: `A1:${lastCol}${lastRow}` };
  }
  return ws;
}

/**
 * Build a styled single-sheet XLSX workbook ArrayBuffer from a ParsedSheet.
 */
export function sheetToXlsxBuffer(sheet: ParsedSheet, sheetTitle = 'Cleaned Data'): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  const ws = buildWorksheetFromObjects(sheet.headers, sheet.rows);
  const safeTitle = sheetTitle.replace(/[\\/?*[\]:]/g, '_').trim().slice(0, 31) || 'Cleaned Data';
  XLSX.utils.book_append_sheet(wb, ws, safeTitle);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

/**
 * Build a multi-sheet Reconciliation XLSX workbook with:
 *   1. Summary
 *   2. Matched
 *   3. Amount Mismatch
 *   4. Only in Table A
 *   5. Only in Table B
 */
export function reconcileToXlsxBuffer(result: ReconcileResult): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  const { summary } = result;

  // Sheet 1: Summary
  const summaryRows: Record<string, unknown>[] = [
    { Metric: 'Table A (Left)', Value: result.leftFileName, Notes: `${summary.leftRowCount} rows` },
    { Metric: 'Table B (Right)', Value: result.rightFileName, Notes: `${summary.rightRowCount} rows` },
    { Metric: 'Key Mapping', Value: `${result.config.leftKeyColumn} ↔ ${result.config.rightKeyColumn}`, Notes: result.config.caseInsensitiveKeys ? 'Case-insensitive' : 'Case-sensitive' },
    {
      Metric: 'Amount Mapping',
      Value:
        result.config.leftAmountColumn && result.config.rightAmountColumn
          ? `${result.config.leftAmountColumn} ↔ ${result.config.rightAmountColumn}`
          : 'Key-only reconciliation',
      Notes: `Tolerance: ±${result.config.tolerance}`,
    },
    { Metric: '', Value: '', Notes: '' },
    { Metric: 'Matched Records', Value: summary.matchedCount, Notes: `Total: ${summary.matchedTotalAmount}` },
    { Metric: 'Amount Mismatches', Value: summary.amountMismatchCount, Notes: `Net Diff (A - B): ${summary.mismatchNetDiff}` },
    { Metric: 'Only in Table A (Missing in B)', Value: summary.onlyInLeftCount, Notes: `Total: ${summary.onlyInLeftTotalAmount}` },
    { Metric: 'Only in Table B (Unexpected)', Value: summary.onlyInRightCount, Notes: `Total: ${summary.onlyInRightTotalAmount}` },
    { Metric: 'Duplicate Key Warnings', Value: summary.duplicateWarningCount, Notes: result.duplicateWarnings.map((w) => `${w.side.toUpperCase()}:${w.key}(x${w.count})`).join(', ') || 'None' },
    { Metric: '', Value: '', Notes: '' },
    { Metric: 'Table A Total Amount', Value: summary.leftTotalAmount, Notes: '' },
    { Metric: 'Table B Total Amount', Value: summary.rightTotalAmount, Notes: '' },
    { Metric: 'Overall Variance (A - B)', Value: Math.round((summary.leftTotalAmount - summary.rightTotalAmount) * 100) / 100, Notes: '' },
  ];
  const wsSummary = buildWorksheetFromObjects(['Metric', 'Value', 'Notes'], summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Helper to flatten paired rows cleanly
  const pairedHeaders = [
    'Match Key',
    'Table A Amount',
    'Table B Amount',
    'Diff (A - B)',
    ...result.leftHeaders.map((h) => `A: ${h}`),
    ...result.rightHeaders.map((h) => `B: ${h}`),
  ];

  // Sheet 2: Matched
  const matchedRows = result.matched.map((item) => {
    const out: Record<string, unknown> = {
      'Match Key': item.key,
      'Table A Amount': item.leftAmount ?? '',
      'Table B Amount': item.rightAmount ?? '',
      'Diff (A - B)': item.diff,
    };
    for (const h of result.leftHeaders) out[`A: ${h}`] = item.leftRow[h] ?? '';
    for (const h of result.rightHeaders) out[`B: ${h}`] = item.rightRow[h] ?? '';
    return out;
  });
  XLSX.utils.book_append_sheet(
    wb,
    buildWorksheetFromObjects(pairedHeaders, matchedRows),
    'Matched'
  );

  // Sheet 3: Amount Mismatch
  const mismatchHeaders = ['Match Key', 'Reason', ...pairedHeaders.slice(1)];
  const mismatchRows = result.amountMismatch.map((item) => {
    const out: Record<string, unknown> = {
      'Match Key': item.key,
      Reason: item.reason,
      'Table A Amount': item.leftAmount ?? '',
      'Table B Amount': item.rightAmount ?? '',
      'Diff (A - B)': item.diff,
    };
    for (const h of result.leftHeaders) out[`A: ${h}`] = item.leftRow[h] ?? '';
    for (const h of result.rightHeaders) out[`B: ${h}`] = item.rightRow[h] ?? '';
    return out;
  });
  XLSX.utils.book_append_sheet(
    wb,
    buildWorksheetFromObjects(mismatchHeaders, mismatchRows),
    'Amount Mismatch'
  );

  // Sheet 4: Only in Table A
  const onlyLeftHeaders = ['Match Key', 'Parsed Amount', ...result.leftHeaders];
  const onlyLeftRows = result.onlyInLeft.map((item) => {
    const out: Record<string, unknown> = {
      'Match Key': item.key,
      'Parsed Amount': item.amount ?? '',
    };
    for (const h of result.leftHeaders) out[h] = item.row[h] ?? '';
    return out;
  });
  XLSX.utils.book_append_sheet(
    wb,
    buildWorksheetFromObjects(onlyLeftHeaders, onlyLeftRows),
    'Only in Table A'
  );

  // Sheet 5: Only in Table B
  const onlyRightHeaders = ['Match Key', 'Parsed Amount', ...result.rightHeaders];
  const onlyRightRows = result.onlyInRight.map((item) => {
    const out: Record<string, unknown> = {
      'Match Key': item.key,
      'Parsed Amount': item.amount ?? '',
    };
    for (const h of result.rightHeaders) out[h] = item.row[h] ?? '';
    return out;
  });
  XLSX.utils.book_append_sheet(
    wb,
    buildWorksheetFromObjects(onlyRightHeaders, onlyRightRows),
    'Only in Table B'
  );

  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

/**
 * Trigger a browser download cleanly without touching any external server.
 */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsvWithBom(sheet: ParsedSheet, fileName?: string): void {
  const csv = sheetToCsvWithBom(sheet);
  const baseName = (fileName ?? sheet.fileName).replace(/\.(csv|xlsx|xls|tsv)$/i, '');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `${baseName}_cleaned.csv`);
}

export function downloadXlsx(sheet: ParsedSheet, fileName?: string, sheetTitle?: string): void {
  const buffer = sheetToXlsxBuffer(sheet, sheetTitle);
  const baseName = (fileName ?? sheet.fileName).replace(/\.(csv|xlsx|xls|tsv)$/i, '');
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${baseName}_cleaned.xlsx`);
}

export function downloadReconcileXlsx(result: ReconcileResult, fileName = 'reconciliation_report.xlsx'): void {
  const buffer = reconcileToXlsxBuffer(result);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, fileName);
}

export function downloadJsonFile(content: string, fileName: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
  triggerBlobDownload(blob, fileName.endsWith('.json') ? fileName : `${fileName}.json`);
}

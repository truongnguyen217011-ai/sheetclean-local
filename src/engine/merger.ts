import type { DataRow, MergeConfig, MergeResult, ParsedSheet } from './types';

export function createDefaultMergeConfig(): MergeConfig {
  return {
    strategy: 'union',
    includeSourceFile: true,
    sourceColumnName: 'source_file',
  };
}

/**
 * Batch-merge multiple ParsedSheets using either 'union' (all columns across all files)
 * or 'intersect' (only columns present in every file), with optional source_file tagging.
 */
export function mergeSheets(sheets: ParsedSheet[], config: MergeConfig): MergeResult {
  if (sheets.length === 0) {
    return {
      sheet: {
        headers: [],
        rows: [],
        fileName: 'merged_output.csv',
        warnings: ['No files provided to merge.'],
      },
      filesMerged: 0,
      totalRows: 0,
      rowsPerFile: [],
    };
  }

  const warnings: string[] = [];
  let mergedHeaders: string[] = [];

  if (config.strategy === 'union') {
    const seen = new Set<string>();
    for (const s of sheets) {
      for (const h of s.headers) {
        if (!seen.has(h)) {
          seen.add(h);
          mergedHeaders.push(h);
        }
      }
    }
  } else {
    // Intersect: preserve header order from first sheet
    const otherHeaderSets = sheets.slice(1).map((s) => new Set(s.headers));
    mergedHeaders = sheets[0].headers.filter((h) =>
      otherHeaderSets.every((set) => set.has(h))
    );
    if (mergedHeaders.length === 0) {
      warnings.push(
        'No common columns were found across all files using Intersect mode. Switch to Union mode to keep all columns.'
      );
    }
  }

  let sourceCol = config.sourceColumnName.trim() || 'source_file';
  if (config.includeSourceFile) {
    // Avoid colliding with an existing column
    if (mergedHeaders.includes(sourceCol)) {
      sourceCol = `${sourceCol}_origin`;
      warnings.push(`Source column renamed to "${sourceCol}" to avoid header collision.`);
    }
    mergedHeaders = [...mergedHeaders, sourceCol];
  }

  const mergedRows: DataRow[] = [];
  const rowsPerFile: { fileName: string; rowCount: number }[] = [];

  for (const sheet of sheets) {
    rowsPerFile.push({
      fileName: sheet.fileName,
      rowCount: sheet.rows.length,
    });

    for (const row of sheet.rows) {
      const nextRow: DataRow = {};
      for (const h of mergedHeaders) {
        if (config.includeSourceFile && h === sourceCol) {
          nextRow[h] = sheet.fileName;
        } else {
          nextRow[h] = row[h] ?? '';
        }
      }
      mergedRows.push(nextRow);
    }
  }

  return {
    sheet: {
      headers: mergedHeaders,
      rows: mergedRows,
      fileName: `merged_${sheets.length}_files.csv`,
      warnings,
    },
    filesMerged: sheets.length,
    totalRows: mergedRows.length,
    rowsPerFile,
  };
}

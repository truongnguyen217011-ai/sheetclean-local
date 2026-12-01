import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { DataRow, ParsedSheet } from './types';

const CANDIDATE_DELIMITERS: Array<',' | ';' | '\t'> = [',', ';', '\t'];

/**
 * Strip UTF-8 BOM if present.
 */
export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Count occurrences of a delimiter outside double-quoted regions in a single line.
 */
function countDelimiterOutsideQuotes(line: string, delimiter: string): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++; // escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === delimiter) {
      count++;
    }
  }
  return count;
}

/**
 * Auto-detect CSV delimiter among ',', ';', and '\t'.
 */
export function detectDelimiter(csvText: string): ',' | ';' | '\t' {
  const clean = stripBom(csvText);
  const sampleLines = clean
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 20);

  if (sampleLines.length === 0) return ',';

  let bestDelimiter: ',' | ';' | '\t' = ',';
  let bestScore = -1;

  for (const delim of CANDIDATE_DELIMITERS) {
    const counts = sampleLines.map((line) => countDelimiterOutsideQuotes(line, delim));
    const headerCount = counts[0];
    if (headerCount === 0) continue;

    // Score rewards consistent column count across sample lines & higher count
    const matchingLines = counts.filter((c) => c === headerCount).length;
    const consistency = matchingLines / counts.length;
    const score = consistency * 100 + Math.min(headerCount, 30);

    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

/**
 * Detect common mojibake / garbled UTF-8-read-as-Latin1 artifacts.
 */
export function detectMojibake(text: string): boolean {
  if (text.includes('\uFFFD')) return true;
  // Common UTF-8 bytes decoded as Windows-1252/Latin-1 (including Vietnamese & European)
  const mojibakePattern = /(?:Ã[\x80-\xBF]|Â[\x80-\xBF]|Ä[\x80-\xBF]|Æ[\x80-\xBF]|á»|áº|â‚«|â€œ|â€)/;
  return mojibakePattern.test(text);
}

/**
 * Decode an ArrayBuffer into text with BOM inspection, strict UTF-8 attempt,
 * and graceful Windows-1252 fallback + warnings.
 */
export function decodeTextBuffer(buffer: ArrayBuffer): { text: string; warnings: string[] } {
  const bytes = new Uint8Array(buffer);
  const warnings: string[] = [];

  // Check UTF-16 BOMs
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      const text = stripBom(new TextDecoder('utf-16le').decode(bytes));
      return { text, warnings };
    }
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      const text = stripBom(new TextDecoder('utf-16be').decode(bytes));
      return { text, warnings };
    }
  }

  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const clean = stripBom(utf8);
    if (detectMojibake(clean)) {
      warnings.push(
        'Potential character encoding issues (mojibake) detected. Try re-saving the source file as UTF-8 if accents look garbled.'
      );
    }
    return { text: clean, warnings };
  } catch {
    // Fallback to Windows-1252 / Latin-1
    let decoded: string;
    try {
      decoded = new TextDecoder('windows-1252').decode(bytes);
      warnings.push(
        'File was not valid UTF-8; automatically decoded with Windows-1252 fallback.'
      );
    } catch {
      decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      warnings.push(
        'File contained invalid UTF-8 bytes; decoded with replacement characters.'
      );
    }
    return { text: stripBom(decoded), warnings };
  }
}

/**
 * Convert a 2D matrix (header row + data rows) into a ParsedSheet,
 * safeguarding against duplicate header collisions while preserving raw header names where possible.
 */
function matrixToParsedSheet(
  matrix: string[][],
  fileName: string,
  warnings: string[],
  extra?: Partial<ParsedSheet>
): ParsedSheet {
  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      fileName,
      warnings: [...warnings, 'File appears to be empty.'],
      ...extra,
    };
  }

  const rawHeaderRow = matrix[0] ?? [];
  const maxCols = Math.max(
    rawHeaderRow.length,
    ...matrix.slice(1).map((r) => r.length)
  );

  const headers: string[] = [];
  const seen = new Map<string, number>();
  let hadDuplicateOrBlankHeader = false;

  for (let colIdx = 0; colIdx < maxCols; colIdx++) {
    const rawName = rawHeaderRow[colIdx] ?? '';
    let name = rawName;
    if (name === '') {
      name = `Column_${colIdx + 1}`;
      hadDuplicateOrBlankHeader = true;
    }

    const existingCount = seen.get(name) ?? 0;
    if (existingCount > 0) {
      hadDuplicateOrBlankHeader = true;
      let suffix = existingCount + 1;
      let candidate = `${name}_${suffix}`;
      while (seen.has(candidate)) {
        suffix++;
        candidate = `${name}_${suffix}`;
      }
      seen.set(name, existingCount + 1);
      seen.set(candidate, 1);
      headers.push(candidate);
    } else {
      seen.set(name, 1);
      headers.push(name);
    }
  }

  if (hadDuplicateOrBlankHeader) {
    warnings.push(
      'Blank or duplicate column headers were auto-numbered on import so no column data was lost.'
    );
  }

  const rows: DataRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const rawRow = matrix[r];
    const rowObj: DataRow = {};
    for (let c = 0; c < headers.length; c++) {
      rowObj[headers[c]] = rawRow[c] !== undefined && rawRow[c] !== null ? String(rawRow[c]) : '';
    }
    rows.push(rowObj);
  }

  return {
    headers,
    rows,
    fileName,
    warnings,
    ...extra,
  };
}

/**
 * Parse raw CSV text into a unified ParsedSheet.
 */
export function parseCsvString(
  rawText: string,
  fileName = 'data.csv',
  initialWarnings: string[] = []
): ParsedSheet {
  const warnings = [...initialWarnings];
  const hadBom = rawText.charCodeAt(0) === 0xfeff;
  const cleanText = stripBom(rawText);

  if (!cleanText.trim()) {
    return {
      headers: [],
      rows: [],
      fileName,
      warnings: [...warnings, 'CSV file is empty.'],
    };
  }

  if (!hadBom && detectMojibake(cleanText) && warnings.length === 0) {
    warnings.push(
      'Potential character encoding issues (mojibake) detected in CSV text.'
    );
  }

  const delimiter = detectDelimiter(cleanText);
  const parsed = Papa.parse<string[]>(cleanText, {
    delimiter,
    header: false,
    skipEmptyLines: false,
  });

  if (parsed.errors && parsed.errors.length > 0) {
    const firstErrors = parsed.errors
      .slice(0, 3)
      .map((e) => `Row ${e.row !== undefined ? e.row + 1 : '?'}: ${e.message}`);
    warnings.push(`CSV parser notices: ${firstErrors.join('; ')}`);
  }

  // Strip a single trailing empty line caused by final newline in file
  const rawMatrix = parsed.data.map((row) => row.map((cell) => (cell == null ? '' : String(cell))));
  while (
    rawMatrix.length > 1 &&
    rawMatrix[rawMatrix.length - 1].length === 1 &&
    rawMatrix[rawMatrix.length - 1][0] === ''
  ) {
    rawMatrix.pop();
  }

  return matrixToParsedSheet(rawMatrix, fileName, warnings, {
    detectedDelimiter: delimiter,
  });
}

function formatExcelCellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value);
}

/**
 * Parse an Excel (.xlsx / .xls) ArrayBuffer into a unified ParsedSheet.
 */
export function parseExcelBuffer(
  buffer: ArrayBuffer,
  fileName = 'workbook.xlsx',
  sheetName?: string
): ParsedSheet {
  const warnings: string[] = [];
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    cellText: false,
  });

  const sheetNames = workbook.SheetNames ?? [];
  if (sheetNames.length === 0) {
    return {
      headers: [],
      rows: [],
      fileName,
      warnings: ['Workbook contains no sheets.'],
      sheetNames: [],
    };
  }

  const targetSheetName =
    sheetName && sheetNames.includes(sheetName) ? sheetName : sheetNames[0];
  const worksheet = workbook.Sheets[targetSheetName];

  if (sheetNames.length > 1 && !sheetName) {
    warnings.push(
      `Workbook has ${sheetNames.length} sheets; loaded "${targetSheetName}".`
    );
  }

  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    raw: false,
    dateNF: 'yyyy-mm-dd',
  });

  const matrix = rawRows.map((row) =>
    (Array.isArray(row) ? row : []).map((cell) => formatExcelCellValue(cell))
  );

  return matrixToParsedSheet(matrix, fileName, warnings, {
    sheetName: targetSheetName,
    sheetNames,
  });
}

/**
 * Parse a browser File object (.csv, .tsv, .txt, .xlsx, .xls) completely locally.
 */
export async function parseFile(file: File, sheetName?: string): Promise<ParsedSheet> {
  const lower = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    return parseExcelBuffer(buffer, file.name, sheetName);
  }

  const { text, warnings } = decodeTextBuffer(buffer);
  return parseCsvString(text, file.name, warnings);
}

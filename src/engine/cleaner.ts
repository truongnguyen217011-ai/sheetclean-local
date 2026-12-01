import type {
  CleaningConfig,
  CleaningResult,
  CleaningStats,
  DataRow,
  DateInputOrder,
  ParsedSheet,
  TextCaseMode,
} from './types';

export function createDefaultCleaningConfig(): CleaningConfig {
  return {
    trimWhitespace: true,
    removeEmptyRows: true,
    deduplicate: true,
    dedupeColumns: [],
    normalizeDates: true,
    dateColumns: [],
    dateInputOrder: 'DMY',
    normalizeNumbers: true,
    numberColumns: [],
    textCasing: 'none',
    textCasingColumns: [],
    normalizeEmails: true,
    emailColumns: [],
    normalizePhones: true,
    phoneColumns: [],
    cleanHeaders: true,
    snakeCaseHeaders: false,
  };
}

/**
 * Rule 1 helper: Trim leading/trailing whitespace (including NBSP) & collapse internal whitespace.
 */
export function normalizeWhitespace(value: string): string {
  return value.replace(/[\u00A0\s]+/g, ' ').trim();
}

/**
 * Check if a calendar date (year, month 1..12, day 1..31) is valid.
 */
function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1000 || year > 2999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

/**
 * Rule 4 helper: Normalize varied date strings into uniform YYYY-MM-DD.
 * Returns null if the string cannot be confidently parsed as a date.
 */
export function normalizeDateString(
  raw: string,
  inputOrder: DateInputOrder = 'DMY'
): string | null {
  const s = normalizeWhitespace(raw);
  if (!s) return null;

  // 1. ISO 8601 / YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD (with optional time)
  const ymdMatch = s.match(
    /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i
  );
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return formatYmd(year, month, day);
    }
    return null;
  }

  // 2. DD/MM/YYYY, MM/DD/YYYY, MM-DD-YYYY, DD-MM-YYYY, DD.MM.YYYY (with optional time)
  const dmyOrMdyMatch = s.match(
    /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4})(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)?$/i
  );
  if (dmyOrMdyMatch) {
    const first = Number(dmyOrMdyMatch[1]);
    const sep = dmyOrMdyMatch[2];
    const second = Number(dmyOrMdyMatch[3]);
    const year = Number(dmyOrMdyMatch[4]);

    let day: number;
    let month: number;

    if (first > 12 && second <= 12) {
      day = first;
      month = second;
    } else if (second > 12 && first <= 12) {
      month = first;
      day = second;
    } else if (sep === '.') {
      // Dotted dates (DD.MM.YYYY) are almost universally DMY
      day = first;
      month = second;
    } else if (inputOrder === 'MDY') {
      month = first;
      day = second;
    } else {
      day = first;
      month = second;
    }

    if (isValidCalendarDate(year, month, day)) {
      return formatYmd(year, month, day);
    }
    return null;
  }

  // 3. Named month formats: "Mar 15, 2026" or "15 Mar 2026"
  const mdyText = s.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (mdyText) {
    const month = MONTH_MAP[mdyText[1].toLowerCase()];
    const day = Number(mdyText[2]);
    const year = Number(mdyText[3]);
    if (month && isValidCalendarDate(year, month, day)) {
      return formatYmd(year, month, day);
    }
  }

  const dmyText = s.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (dmyText) {
    const day = Number(dmyText[1]);
    const month = MONTH_MAP[dmyText[2].toLowerCase()];
    const year = Number(dmyText[3]);
    if (month && isValidCalendarDate(year, month, day)) {
      return formatYmd(year, month, day);
    }
  }

  return null;
}

export type NumericLocaleHint = 'auto' | 'dot-thousand' | 'dot-decimal';

const DOT_THOUSAND_CURRENCY_RE =
  /₫|€|(?<![a-zA-Z])(?:vn[dđ]|eur|đ)(?![a-zA-Z])/i;
const DOT_DECIMAL_CURRENCY_RE =
  /[$£¥]|(?<![a-zA-Z])(?:usd|gbp|aud|cad|sgd|jpy|cny|krw|thb)(?![a-zA-Z])/i;
const CURRENCY_CODE_RE =
  /(?<![a-zA-Z])(?:VN[DĐ]|USD|EUR|GBP|AUD|CAD|SGD|JPY|CNY|KRW|THB)(?![a-zA-Z])/gi;
const CURRENCY_SYMBOL_RE = /[$₫€£¥đĐ]/g;

/**
 * Inspect a column's values to detect whether single-dot 3-digit values (e.g. "45.250")
 * belong to a dot-thousand locale (Vietnamese/European) or dot-decimal locale (US/UK).
 */
export function detectNumericLocaleHint(values: string[]): NumericLocaleHint {
  let dotThousandSignals = 0;
  let dotDecimalSignals = 0;

  for (const raw of values) {
    const s = normalizeWhitespace(raw);
    if (!s) continue;

    if (DOT_THOUSAND_CURRENCY_RE.test(s)) {
      dotThousandSignals += 2;
    }
    if (DOT_DECIMAL_CURRENCY_RE.test(s)) {
      dotDecimalSignals += 2;
    }

    const stripped = s
      .replace(CURRENCY_CODE_RE, '')
      .replace(CURRENCY_SYMBOL_RE, '')
      .replace(/[()+\-\s]/g, '');

    // Strong structural signals:
    // 1.250.000 or 1.250,50 -> dot-thousand
    if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(stripped)) {
      dotThousandSignals += 2;
    } else if (/^\d+,\d{1,2}$/.test(stripped)) {
      dotThousandSignals += 1;
    }
    // 1,250.50 or 1,250,000 -> dot-decimal
    else if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(stripped)) {
      dotDecimalSignals += 2;
    } else if (/^\d+\.\d{1,2}$/.test(stripped)) {
      dotDecimalSignals += 1;
    }
  }

  if (dotThousandSignals > dotDecimalSignals && dotThousandSignals > 0) {
    return 'dot-thousand';
  }
  if (dotDecimalSignals > dotThousandSignals && dotDecimalSignals > 0) {
    return 'dot-decimal';
  }
  return 'auto';
}

/**
 * Rule 5 helper: Normalize currency/number strings into clean numeric strings.
 * Handles $, ₫, đ, VND, VNĐ, USD, EUR, thousand separators (both comma and dot),
 * decimal commas, and accounting negatives like (1,200.50) -> -1200.50.
 * Returns null if not a valid numeric value.
 */
export function normalizeNumericString(
  raw: string,
  localeHint: NumericLocaleHint = 'auto'
): string | null {
  let s = normalizeWhitespace(raw);
  if (!s) return null;

  const hasDotThousandCurrency = DOT_THOUSAND_CURRENCY_RE.test(s);
  const hasDotDecimalCurrency = DOT_DECIMAL_CURRENCY_RE.test(s);

  // Strip currency codes and symbols first so both "($1,200.50)" and "$(1,200.50)" work cleanly
  s = s.replace(CURRENCY_CODE_RE, '').replace(CURRENCY_SYMBOL_RE, '').trim();

  // Check leading sign outside parentheses e.g. "-(1,200.50)"
  let isNegative = false;
  if (s.startsWith('-')) {
    isNegative = !isNegative;
    s = s.slice(1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }

  // Detect accounting negative parentheses: "(1,200.50)" or "(45.000)"
  const parenMatch = s.match(/^\((.*)\)$/);
  if (parenMatch) {
    isNegative = !isNegative;
    s = parenMatch[1].trim();
  }

  // Check trailing minus e.g. "1,200.50-"
  if (s.endsWith('-')) {
    isNegative = !isNegative;
    s = s.slice(0, -1).trim();
  }

  // Check leading signs inside parentheses or after currency stripping e.g. "-$1,200"
  if (s.startsWith('-')) {
    isNegative = !isNegative;
    s = s.slice(1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }

  // Remove internal spaces used as thousand separators (e.g. "1 250 000")
  s = s.replace(/\s+/g, '');

  // Must only contain digits, commas, and dots now
  if (!s || !/^[\d.,]+$/.test(s) || !/\d/.test(s)) {
    return null;
  }

  const commaCount = (s.match(/,/g) ?? []).length;
  const dotCount = (s.match(/\./g) ?? []).length;

  let normalized: string;

  if (commaCount > 0 && dotCount > 0) {
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastDot > lastComma) {
      // US/UK style: 1,234.56 (must have single dot and valid 3-digit comma groups)
      const intSection = s.slice(0, lastDot);
      const decSection = s.slice(lastDot + 1);
      if (dotCount !== 1 || !/^\d{1,3}(?:,\d{3})+$/.test(intSection) || !/^\d+$/.test(decSection)) {
        return null;
      }
      normalized = `${intSection.replace(/,/g, '')}.${decSection}`;
    } else {
      // European/VN style: 1.234,56 (must have single comma and valid 3-digit dot groups)
      const intSection = s.slice(0, lastComma);
      const decSection = s.slice(lastComma + 1);
      if (
        commaCount !== 1 ||
        !/^\d{1,3}(?:\.\d{3})+$/.test(intSection) ||
        !/^\d+$/.test(decSection)
      ) {
        return null;
      }
      normalized = `${intSection.replace(/\./g, '')}.${decSection}`;
    }
  } else if (commaCount > 0) {
    if (commaCount > 1) {
      // Multiple commas: 1,250,000
      if (!/^\d{1,3}(?:,\d{3})+$/.test(s)) {
        return null;
      }
      normalized = s.replace(/,/g, '');
    } else {
      // Single comma: check digits before/after comma
      const parts = s.split(',');
      const isValidThousandGroup =
        /^[1-9]\d{0,2}$/.test(parts[0]) && /^\d{3}$/.test(parts[1]);
      if (isValidThousandGroup) {
        // Thousand separator: 1,250 or 450,000
        normalized = parts[0] + parts[1];
      } else {
        // Decimal comma: 12,50 or 9,5 or 0,125
        normalized = `${parts[0]}.${parts[1]}`;
      }
    }
  } else if (dotCount > 0) {
    if (dotCount > 1) {
      // Multiple dots: 1.250.000 (reject dates like 19.03.2026 or versions like 1.0.0)
      if (!/^\d{1,3}(?:\.\d{3})+$/.test(s)) {
        return null;
      }
      normalized = s.replace(/\./g, '');
    } else {
      const parts = s.split('.');
      const isValidDotThousandGroup =
        /^[1-9]\d{0,2}$/.test(parts[0]) && /^\d{3}$/.test(parts[1]);

      if (
        isValidDotThousandGroup &&
        !hasDotDecimalCurrency &&
        (hasDotThousandCurrency ||
          localeHint === 'dot-thousand' ||
          (localeHint === 'auto' && /^\d00$/.test(parts[1])))
      ) {
        // Dot-thousand separator: e.g. 450.000 ₫, 1.250 €, -45.000, 45.500, or dot-thousand column
        normalized = parts[0] + parts[1];
      } else {
        normalized = s;
      }
    }
  } else {
    normalized = s;
  }

  // Final validation against numeric pattern
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
    return null;
  }

  // Strip unnecessary leading zeros on integer part while preserving "0" and decimal part
  const [intPart, decPart] = normalized.split('.');
  const cleanInt = intPart.replace(/^0+(?=\d)/, '');
  const cleanAbs = decPart !== undefined ? `${cleanInt}.${decPart}` : cleanInt;

  if (Number(cleanAbs) === 0) {
    return decPart !== undefined ? `0.${decPart}` : '0';
  }

  return isNegative ? `-${cleanAbs}` : cleanAbs;
}

/**
 * Parse a currency or number string into a JS number (or null).
 */
export function parseNumericValue(
  raw: string,
  localeHint: NumericLocaleHint = 'auto'
): number | null {
  const normalized = normalizeNumericString(raw, localeHint);
  if (normalized === null) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * Rule 6 helper: Unicode-aware text casing (safe for Vietnamese diacritics).
 */
export function applyTextCasing(value: string, mode: TextCaseMode): string {
  if (mode === 'none' || !value) return value;
  if (mode === 'upper') return value.toLocaleUpperCase();
  if (mode === 'lower') return value.toLocaleLowerCase();
  // Title Case preserving Unicode letters (e.g. "nguyễn văn an" -> "Nguyễn Văn An")
  return value
    .toLocaleLowerCase()
    .replace(/(^|[\s\-/])(\p{L})/gu, (_m, prefix: string, letter: string) => {
      return prefix + letter.toLocaleUpperCase();
    });
}

/**
 * Rule 7 helpers: Email & Phone normalization.
 */
export function normalizeEmail(raw: string): string {
  return raw.replace(/\s+/g, '').toLowerCase();
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/\D+/g, '');
  return digits.length > 0 ? digits : trimmed;
}

/**
 * Convert a header string to clean ASCII snake_case (Vietnamese-safe).
 */
export function toSnakeCaseHeader(raw: string): string {
  const noDiacritics = raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return noDiacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

/**
 * Rule 8 helper: Clean, deduplicate, and optionally snake_case column headers.
 */
export function cleanColumnHeaders(
  headers: string[],
  snakeCase: boolean
): {
  newHeaders: string[];
  headerMapping: Record<string, string>;
  changedCount: number;
} {
  const seen = new Map<string, number>();
  const newHeaders: string[] = [];
  const headerMapping: Record<string, string> = {};
  let changedCount = 0;

  headers.forEach((rawHeader, index) => {
    let base = normalizeWhitespace(rawHeader);
    if (snakeCase) {
      base = toSnakeCaseHeader(base);
    }
    if (!base) {
      base = `column_${index + 1}`;
    }

    const existing = seen.get(base) ?? 0;
    let finalName = base;
    if (existing > 0) {
      let suffix = existing + 1;
      let candidate = `${base}_${suffix}`;
      while (seen.has(candidate)) {
        suffix++;
        candidate = `${base}_${suffix}`;
      }
      finalName = candidate;
      seen.set(base, existing + 1);
      seen.set(finalName, 1);
    } else {
      seen.set(base, 1);
    }

    if (finalName !== rawHeader) {
      changedCount++;
    }

    newHeaders.push(finalName);
    // Keep first occurrence mapping if duplicate raw keys exist
    if (!(rawHeader in headerMapping)) {
      headerMapping[rawHeader] = finalName;
    }
  });

  return { newHeaders, headerMapping, changedCount };
}

/**
 * Heuristic detector for auto-suggesting date, number, email, phone, and name columns in the UI.
 */
export function autoDetectColumns(sheet: ParsedSheet): {
  dateColumns: string[];
  numberColumns: string[];
  emailColumns: string[];
  phoneColumns: string[];
  textColumns: string[];
} {
  const sample = sheet.rows.slice(0, 30);
  const dateColumns: string[] = [];
  const numberColumns: string[] = [];
  const emailColumns: string[] = [];
  const phoneColumns: string[] = [];
  const textColumns: string[] = [];

  for (const header of sheet.headers) {
    const h = header.toLowerCase();
    const values = sample
      .map((r) => (r[header] ?? '').trim())
      .filter((v) => v.length > 0);

    if (/email|e-mail|mail/.test(h)) {
      emailColumns.push(header);
      continue;
    }
    if (/phone|tel|mobile|sdt|sđt|điện thoại|dien thoai/.test(h)) {
      phoneColumns.push(header);
      continue;
    }
    if (/date|ngay|ngày|time|created|updated|paid_at|order_date/.test(h)) {
      dateColumns.push(header);
      continue;
    }
    if (/amount|total|price|revenue|payout|cost|fee|net|gross|tiền|tien|giá|gia|balance|usd|vnd/.test(h)) {
      numberColumns.push(header);
      continue;
    }
    if (/name|customer|khách|khach|city|address|tên|ten|status/.test(h)) {
      textColumns.push(header);
      continue;
    }

    if (values.length === 0) continue;

    const emailHits = values.filter((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)).length;
    if (emailHits / values.length >= 0.6) {
      emailColumns.push(header);
      continue;
    }

    const dateHits = values.filter((v) => normalizeDateString(v) !== null).length;
    if (dateHits / values.length >= 0.6) {
      dateColumns.push(header);
      continue;
    }

    const numHits = values.filter(
      (v) => /[$₫€£¥đĐ,.]|VN[DĐ]|USD|EUR|\(/i.test(v) && normalizeNumericString(v) !== null
    ).length;
    if (numHits / values.length >= 0.6) {
      numberColumns.push(header);
    }
  }

  return { dateColumns, numberColumns, emailColumns, phoneColumns, textColumns };
}

/**
 * Run the full modular cleaning pipeline on a ParsedSheet and produce detailed before/after stats.
 */
export function cleanSheet(sheet: ParsedSheet, config: CleaningConfig): CleaningResult {
  const stats: CleaningStats = {
    rowsBefore: sheet.rows.length,
    rowsAfter: 0,
    columnsBefore: sheet.headers.length,
    columnsAfter: sheet.headers.length,
    cellsTrimmed: 0,
    emptyRowsRemoved: 0,
    duplicatesRemoved: 0,
    datesNormalized: 0,
    numbersNormalized: 0,
    casingUpdated: 0,
    emailsNormalized: 0,
    phonesNormalized: 0,
    headersCleaned: 0,
  };

  // Step 1 (Rule 8): Clean headers first so downstream column names are canonical
  let activeHeaders = [...sheet.headers];
  let headerMapping: Record<string, string> = {};
  sheet.headers.forEach((h) => {
    headerMapping[h] = h;
  });

  if (config.cleanHeaders) {
    const cleaned = cleanColumnHeaders(sheet.headers, config.snakeCaseHeaders);
    activeHeaders = cleaned.newHeaders;
    headerMapping = cleaned.headerMapping;
    stats.headersCleaned = cleaned.changedCount;
  }
  stats.columnsAfter = activeHeaders.length;

  // Map configured column sets through headerMapping so rules still match if headers changed
  const mapColSet = (cols: string[]) =>
    new Set(cols.map((c) => headerMapping[c] ?? c));

  const dateColSet = mapColSet(config.dateColumns);
  const numberColSet = mapColSet(config.numberColumns);
  const casingColSet = mapColSet(config.textCasingColumns);
  const emailColSet = mapColSet(config.emailColumns);
  const phoneColSet = mapColSet(config.phoneColumns);
  const dedupeCols = config.dedupeColumns
    .map((c) => headerMapping[c] ?? c)
    .filter((c) => activeHeaders.includes(c));

  // Build initial remapped rows
  let workingRows: DataRow[] = sheet.rows.map((oldRow) => {
    const nextRow: DataRow = {};
    sheet.headers.forEach((oldHeader, idx) => {
      const newHeader = activeHeaders[idx];
      nextRow[newHeader] = oldRow[oldHeader] ?? '';
    });
    return nextRow;
  });

  // Rule 1: Trim & collapse whitespace
  if (config.trimWhitespace) {
    for (const row of workingRows) {
      for (const h of activeHeaders) {
        const orig = row[h] ?? '';
        const trimmed = normalizeWhitespace(orig);
        if (trimmed !== orig) {
          row[h] = trimmed;
          stats.cellsTrimmed++;
        }
      }
    }
  }

  // Rule 2: Remove completely empty rows
  if (config.removeEmptyRows) {
    const nonEmpty: DataRow[] = [];
    for (const row of workingRows) {
      const hasAnyValue = activeHeaders.some((h) => (row[h] ?? '').trim().length > 0);
      if (hasAnyValue) {
        nonEmpty.push(row);
      } else {
        stats.emptyRowsRemoved++;
      }
    }
    workingRows = nonEmpty;
  }

  // Rule 4: Normalize dates
  if (config.normalizeDates && dateColSet.size > 0) {
    for (const row of workingRows) {
      for (const col of dateColSet) {
        if (!(col in row)) continue;
        const orig = row[col];
        if (!orig) continue;
        const parsed = normalizeDateString(orig, config.dateInputOrder);
        if (parsed !== null && parsed !== orig) {
          row[col] = parsed;
          stats.datesNormalized++;
        }
      }
    }
  }

  // Rule 5: Normalize currency / numbers (with per-column locale hint detection)
  if (config.normalizeNumbers && numberColSet.size > 0) {
    const colLocaleHints = new Map<string, NumericLocaleHint>();
    for (const col of numberColSet) {
      const colValues = workingRows.map((r) => r[col] ?? '');
      colLocaleHints.set(col, detectNumericLocaleHint(colValues));
    }

    for (const row of workingRows) {
      for (const col of numberColSet) {
        if (!(col in row)) continue;
        const orig = row[col];
        if (!orig) continue;
        const parsed = normalizeNumericString(orig, colLocaleHints.get(col) ?? 'auto');
        if (parsed !== null && parsed !== orig) {
          row[col] = parsed;
          stats.numbersNormalized++;
        }
      }
    }
  }

  // Rule 6: Standardize text casing on selected columns
  if (config.textCasing !== 'none' && casingColSet.size > 0) {
    for (const row of workingRows) {
      for (const col of casingColSet) {
        if (!(col in row)) continue;
        const orig = row[col];
        if (!orig) continue;
        const updated = applyTextCasing(orig, config.textCasing);
        if (updated !== orig) {
          row[col] = updated;
          stats.casingUpdated++;
        }
      }
    }
  }

  // Rule 7a: Standardize emails
  if (config.normalizeEmails && emailColSet.size > 0) {
    for (const row of workingRows) {
      for (const col of emailColSet) {
        if (!(col in row)) continue;
        const orig = row[col];
        if (!orig) continue;
        const updated = normalizeEmail(orig);
        if (updated !== orig) {
          row[col] = updated;
          stats.emailsNormalized++;
        }
      }
    }
  }

  // Rule 7b: Standardize phones (digits-only)
  if (config.normalizePhones && phoneColSet.size > 0) {
    for (const row of workingRows) {
      for (const col of phoneColSet) {
        if (!(col in row)) continue;
        const orig = row[col];
        if (!orig) continue;
        const updated = normalizePhone(orig);
        if (updated !== orig) {
          row[col] = updated;
          stats.phonesNormalized++;
        }
      }
    }
  }

  // Rule 3: Deduplicate rows (runs after value normalization so "  ORD-1 " & "ORD-1" match!)
  if (config.deduplicate) {
    const keyColumns = dedupeCols.length > 0 ? dedupeCols : activeHeaders;
    const seenKeys = new Set<string>();
    const uniqueRows: DataRow[] = [];

    for (const row of workingRows) {
      const signature = JSON.stringify(keyColumns.map((col) => row[col] ?? ''));
      if (seenKeys.has(signature)) {
        stats.duplicatesRemoved++;
      } else {
        seenKeys.add(signature);
        uniqueRows.push(row);
      }
    }
    workingRows = uniqueRows;
  }

  stats.rowsAfter = workingRows.length;

  return {
    sheet: {
      ...sheet,
      headers: activeHeaders,
      rows: workingRows,
    },
    stats,
    headerMapping,
  };
}

export type DataRow = Record<string, string>;

export interface ParsedSheet {
  headers: string[];
  rows: DataRow[];
  fileName: string;
  warnings: string[];
  detectedDelimiter?: ',' | ';' | '\t';
  sheetName?: string;
  sheetNames?: string[];
}

export type TextCaseMode = 'none' | 'title' | 'upper' | 'lower';
export type DateInputOrder = 'DMY' | 'MDY';

export interface CleaningConfig {
  /** Rule 1: Trim leading/trailing & collapse internal whitespace */
  trimWhitespace: boolean;
  /** Rule 2: Remove rows where every cell is empty/whitespace */
  removeEmptyRows: boolean;
  /** Rule 3: Deduplicate rows */
  deduplicate: boolean;
  /** Empty array = deduplicate across all columns; otherwise selected key columns */
  dedupeColumns: string[];
  /** Rule 4: Normalize dates to YYYY-MM-DD */
  normalizeDates: boolean;
  dateColumns: string[];
  dateInputOrder: DateInputOrder;
  /** Rule 5: Normalize currency & numeric strings */
  normalizeNumbers: boolean;
  numberColumns: string[];
  /** Rule 6: Standardize text casing on selected columns */
  textCasing: TextCaseMode;
  textCasingColumns: string[];
  /** Rule 7: Standardize email & phone columns */
  normalizeEmails: boolean;
  emailColumns: string[];
  normalizePhones: boolean;
  phoneColumns: string[];
  /** Rule 8: Clean column headers (trim, deduplicate, optional snake_case) */
  cleanHeaders: boolean;
  snakeCaseHeaders: boolean;
}

export interface CleaningStats {
  rowsBefore: number;
  rowsAfter: number;
  columnsBefore: number;
  columnsAfter: number;
  cellsTrimmed: number;
  emptyRowsRemoved: number;
  duplicatesRemoved: number;
  datesNormalized: number;
  numbersNormalized: number;
  casingUpdated: number;
  emailsNormalized: number;
  phonesNormalized: number;
  headersCleaned: number;
}

export interface CleaningResult {
  sheet: ParsedSheet;
  stats: CleaningStats;
  headerMapping: Record<string, string>;
}

export type MergeStrategy = 'union' | 'intersect';

export interface MergeConfig {
  strategy: MergeStrategy;
  includeSourceFile: boolean;
  sourceColumnName: string;
}

export interface MergeResult {
  sheet: ParsedSheet;
  filesMerged: number;
  totalRows: number;
  rowsPerFile: { fileName: string; rowCount: number }[];
}

export interface ReconcileConfig {
  leftKeyColumn: string;
  rightKeyColumn: string;
  leftAmountColumn?: string;
  rightAmountColumn?: string;
  tolerance: number;
  caseInsensitiveKeys: boolean;
}

export interface ReconcileMatchedItem {
  key: string;
  leftRow: DataRow;
  rightRow: DataRow;
  leftAmount: number | null;
  rightAmount: number | null;
  diff: number;
}

export interface ReconcileMismatchItem {
  key: string;
  leftRow: DataRow;
  rightRow: DataRow;
  leftAmount: number | null;
  rightAmount: number | null;
  diff: number;
  reason: string;
}

export interface ReconcileSingleItem {
  key: string;
  row: DataRow;
  amount: number | null;
}

export interface DuplicateKeyWarning {
  side: 'left' | 'right';
  key: string;
  count: number;
}

export interface ReconcileSummary {
  leftRowCount: number;
  rightRowCount: number;
  matchedCount: number;
  amountMismatchCount: number;
  onlyInLeftCount: number;
  onlyInRightCount: number;
  leftTotalAmount: number;
  rightTotalAmount: number;
  matchedTotalAmount: number;
  mismatchNetDiff: number;
  onlyInLeftTotalAmount: number;
  onlyInRightTotalAmount: number;
  duplicateWarningCount: number;
}

export interface ReconcileResult {
  leftFileName: string;
  rightFileName: string;
  leftHeaders: string[];
  rightHeaders: string[];
  config: ReconcileConfig;
  matched: ReconcileMatchedItem[];
  amountMismatch: ReconcileMismatchItem[];
  onlyInLeft: ReconcileSingleItem[];
  onlyInRight: ReconcileSingleItem[];
  duplicateWarnings: DuplicateKeyWarning[];
  summary: ReconcileSummary;
}

export interface RecipeFile {
  schema: 'sheetclean-local-recipe';
  version: 1;
  name: string;
  description?: string;
  createdAt: string;
  cleaningConfig: CleaningConfig;
}

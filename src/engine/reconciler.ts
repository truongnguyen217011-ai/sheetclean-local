import { detectNumericLocaleHint, normalizeWhitespace, parseNumericValue } from './cleaner';
import type {
  DataRow,
  DuplicateKeyWarning,
  ParsedSheet,
  ReconcileConfig,
  ReconcileMatchedItem,
  ReconcileMismatchItem,
  ReconcileResult,
  ReconcileSingleItem,
} from './types';

function roundMoney(value: number): number {
  const rounded =
    Math.sign(value) * (Math.round((Math.abs(value) + Number.EPSILON) * 100) / 100);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function normalizeKey(raw: string | undefined, caseInsensitive: boolean): string {
  const clean = normalizeWhitespace(raw ?? '');
  return caseInsensitive ? clean.toLowerCase() : clean;
}

interface IndexedEntry {
  displayKey: string;
  row: DataRow;
  amount: number | null;
}

/**
 * Reconcile two tables (e.g. Orders vs Payout Statement) by key column and optional amount column.
 * Uses FIFO pairing when duplicate keys exist so every row is accounted for and emits explicit duplicate warnings.
 */
export function reconcileSheets(
  leftSheet: ParsedSheet,
  rightSheet: ParsedSheet,
  config: ReconcileConfig
): ReconcileResult {
  const tolerance = Math.max(0, Number.isFinite(config.tolerance) ? config.tolerance : 0.01);
  const compareAmounts = Boolean(config.leftAmountColumn && config.rightAmountColumn);

  const leftMap = new Map<string, IndexedEntry[]>();
  const rightMap = new Map<string, IndexedEntry[]>();

  let leftTotalAmount = 0;
  let rightTotalAmount = 0;

  const leftLocaleHint = config.leftAmountColumn
    ? detectNumericLocaleHint(leftSheet.rows.map((r) => r[config.leftAmountColumn!] ?? ''))
    : 'auto';
  const rightLocaleHint = config.rightAmountColumn
    ? detectNumericLocaleHint(rightSheet.rows.map((r) => r[config.rightAmountColumn!] ?? ''))
    : 'auto';

  // Index Left table
  for (const row of leftSheet.rows) {
    const rawKey = normalizeWhitespace(row[config.leftKeyColumn] ?? '');
    const normKey = normalizeKey(rawKey, config.caseInsensitiveKeys);
    const amount = config.leftAmountColumn
      ? parseNumericValue(row[config.leftAmountColumn] ?? '', leftLocaleHint)
      : null;

    if (amount !== null) {
      leftTotalAmount += amount;
    }

    const bucket = leftMap.get(normKey);
    const entry: IndexedEntry = { displayKey: rawKey || '(empty)', row, amount };
    if (bucket) {
      bucket.push(entry);
    } else {
      leftMap.set(normKey, [entry]);
    }
  }

  // Index Right table
  for (const row of rightSheet.rows) {
    const rawKey = normalizeWhitespace(row[config.rightKeyColumn] ?? '');
    const normKey = normalizeKey(rawKey, config.caseInsensitiveKeys);
    const amount = config.rightAmountColumn
      ? parseNumericValue(row[config.rightAmountColumn] ?? '', rightLocaleHint)
      : null;

    if (amount !== null) {
      rightTotalAmount += amount;
    }

    const bucket = rightMap.get(normKey);
    const entry: IndexedEntry = { displayKey: rawKey || '(empty)', row, amount };
    if (bucket) {
      bucket.push(entry);
    } else {
      rightMap.set(normKey, [entry]);
    }
  }

  // Collect duplicate warnings
  const duplicateWarnings: DuplicateKeyWarning[] = [];
  for (const [, entries] of leftMap) {
    if (entries.length > 1) {
      duplicateWarnings.push({
        side: 'left',
        key: entries[0].displayKey,
        count: entries.length,
      });
    }
  }
  for (const [, entries] of rightMap) {
    if (entries.length > 1) {
      duplicateWarnings.push({
        side: 'right',
        key: entries[0].displayKey,
        count: entries.length,
      });
    }
  }

  const matched: ReconcileMatchedItem[] = [];
  const amountMismatch: ReconcileMismatchItem[] = [];
  const onlyInLeft: ReconcileSingleItem[] = [];
  const onlyInRight: ReconcileSingleItem[] = [];

  let matchedTotalAmount = 0;
  let mismatchNetDiff = 0;
  let onlyInLeftTotalAmount = 0;
  let onlyInRightTotalAmount = 0;

  // Walk all unique keys in deterministic order (left keys first, then remaining right keys)
  const allKeys = new Set<string>([...leftMap.keys(), ...rightMap.keys()]);

  for (const normKey of allKeys) {
    const leftEntries = leftMap.get(normKey) ?? [];
    const rightEntries = rightMap.get(normKey) ?? [];
    const pairCount = Math.min(leftEntries.length, rightEntries.length);

    for (let i = 0; i < pairCount; i++) {
      const L = leftEntries[i];
      const R = rightEntries[i];

      if (!compareAmounts) {
        matched.push({
          key: L.displayKey,
          leftRow: L.row,
          rightRow: R.row,
          leftAmount: L.amount,
          rightAmount: R.amount,
          diff: 0,
        });
        continue;
      }

      if (L.amount === null && R.amount === null) {
        matched.push({
          key: L.displayKey,
          leftRow: L.row,
          rightRow: R.row,
          leftAmount: null,
          rightAmount: null,
          diff: 0,
        });
      } else if (L.amount === null || R.amount === null) {
        const diff = roundMoney((L.amount ?? 0) - (R.amount ?? 0));
        mismatchNetDiff += diff;
        amountMismatch.push({
          key: L.displayKey,
          leftRow: L.row,
          rightRow: R.row,
          leftAmount: L.amount,
          rightAmount: R.amount,
          diff,
          reason:
            L.amount === null
              ? 'Missing or invalid amount in Table A'
              : 'Missing or invalid amount in Table B',
        });
      } else {
        const diff = roundMoney(L.amount - R.amount);
        if (Math.abs(diff) <= tolerance) {
          matchedTotalAmount += L.amount;
          matched.push({
            key: L.displayKey,
            leftRow: L.row,
            rightRow: R.row,
            leftAmount: L.amount,
            rightAmount: R.amount,
            diff,
          });
        } else {
          mismatchNetDiff += diff;
          amountMismatch.push({
            key: L.displayKey,
            leftRow: L.row,
            rightRow: R.row,
            leftAmount: L.amount,
            rightAmount: R.amount,
            diff,
            reason:
              diff > 0
                ? 'Table A higher than Table B (potential underpayment)'
                : 'Table B higher than Table A (potential overpayment)',
          });
        }
      }
    }

    // Leftovers only in Left
    for (let i = pairCount; i < leftEntries.length; i++) {
      const L = leftEntries[i];
      if (L.amount !== null) onlyInLeftTotalAmount += L.amount;
      onlyInLeft.push({
        key: L.displayKey,
        row: L.row,
        amount: L.amount,
      });
    }

    // Leftovers only in Right
    for (let i = pairCount; i < rightEntries.length; i++) {
      const R = rightEntries[i];
      if (R.amount !== null) onlyInRightTotalAmount += R.amount;
      onlyInRight.push({
        key: R.displayKey,
        row: R.row,
        amount: R.amount,
      });
    }
  }

  return {
    leftFileName: leftSheet.fileName,
    rightFileName: rightSheet.fileName,
    leftHeaders: leftSheet.headers,
    rightHeaders: rightSheet.headers,
    config,
    matched,
    amountMismatch,
    onlyInLeft,
    onlyInRight,
    duplicateWarnings,
    summary: {
      leftRowCount: leftSheet.rows.length,
      rightRowCount: rightSheet.rows.length,
      matchedCount: matched.length,
      amountMismatchCount: amountMismatch.length,
      onlyInLeftCount: onlyInLeft.length,
      onlyInRightCount: onlyInRight.length,
      leftTotalAmount: roundMoney(leftTotalAmount),
      rightTotalAmount: roundMoney(rightTotalAmount),
      matchedTotalAmount: roundMoney(matchedTotalAmount),
      mismatchNetDiff: roundMoney(mismatchNetDiff),
      onlyInLeftTotalAmount: roundMoney(onlyInLeftTotalAmount),
      onlyInRightTotalAmount: roundMoney(onlyInRightTotalAmount),
      duplicateWarningCount: duplicateWarnings.length,
    },
  };
}

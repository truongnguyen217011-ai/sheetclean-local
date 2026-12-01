import { createDefaultCleaningConfig } from './cleaner';
import type { CleaningConfig, DateInputOrder, RecipeFile, TextCaseMode } from './types';

const VALID_TEXT_CASING: TextCaseMode[] = ['none', 'title', 'upper', 'lower'];
const VALID_DATE_ORDER: DateInputOrder[] = ['DMY', 'MDY'];

/**
 * Serialize a CleaningConfig into a reusable SheetClean Local Recipe JSON string.
 */
export function serializeRecipe(
  name: string,
  cleaningConfig: CleaningConfig,
  description?: string
): string {
  const recipe: RecipeFile = {
    schema: 'sheetclean-local-recipe',
    version: 1,
    name: name.trim() || 'Untitled Cleaning Recipe',
    description: description?.trim() || undefined,
    createdAt: new Date().toISOString(),
    cleaningConfig: {
      ...cleaningConfig,
      dedupeColumns: [...cleaningConfig.dedupeColumns],
      dateColumns: [...cleaningConfig.dateColumns],
      numberColumns: [...cleaningConfig.numberColumns],
      textCasingColumns: [...cleaningConfig.textCasingColumns],
      emailColumns: [...cleaningConfig.emailColumns],
      phoneColumns: [...cleaningConfig.phoneColumns],
    },
  };

  return JSON.stringify(recipe, null, 2);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/**
 * Parse and validate a Recipe JSON string into a typed RecipeFile.
 * Throws a descriptive Error if invalid.
 */
export function parseRecipeJson(rawJson: string): RecipeFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file. Could not parse recipe.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Recipe file must be a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schema !== 'sheetclean-local-recipe') {
    throw new Error('Unrecognized recipe file format (missing sheetclean-local-recipe schema).');
  }
  if (obj.version !== 1) {
    throw new Error(`Unsupported recipe version: ${String(obj.version)}.`);
  }
  if (!obj.cleaningConfig || typeof obj.cleaningConfig !== 'object') {
    throw new Error('Recipe is missing cleaningConfig settings.');
  }

  const defaults = createDefaultCleaningConfig();
  const rawCfg = obj.cleaningConfig as Record<string, unknown>;

  const textCasing = VALID_TEXT_CASING.includes(rawCfg.textCasing as TextCaseMode)
    ? (rawCfg.textCasing as TextCaseMode)
    : defaults.textCasing;

  const dateInputOrder = VALID_DATE_ORDER.includes(rawCfg.dateInputOrder as DateInputOrder)
    ? (rawCfg.dateInputOrder as DateInputOrder)
    : defaults.dateInputOrder;

  const cleaningConfig: CleaningConfig = {
    trimWhitespace:
      typeof rawCfg.trimWhitespace === 'boolean'
        ? rawCfg.trimWhitespace
        : defaults.trimWhitespace,
    removeEmptyRows:
      typeof rawCfg.removeEmptyRows === 'boolean'
        ? rawCfg.removeEmptyRows
        : defaults.removeEmptyRows,
    deduplicate:
      typeof rawCfg.deduplicate === 'boolean' ? rawCfg.deduplicate : defaults.deduplicate,
    dedupeColumns: asStringArray(rawCfg.dedupeColumns),
    normalizeDates:
      typeof rawCfg.normalizeDates === 'boolean'
        ? rawCfg.normalizeDates
        : defaults.normalizeDates,
    dateColumns: asStringArray(rawCfg.dateColumns),
    dateInputOrder,
    normalizeNumbers:
      typeof rawCfg.normalizeNumbers === 'boolean'
        ? rawCfg.normalizeNumbers
        : defaults.normalizeNumbers,
    numberColumns: asStringArray(rawCfg.numberColumns),
    textCasing,
    textCasingColumns: asStringArray(rawCfg.textCasingColumns),
    normalizeEmails:
      typeof rawCfg.normalizeEmails === 'boolean'
        ? rawCfg.normalizeEmails
        : defaults.normalizeEmails,
    emailColumns: asStringArray(rawCfg.emailColumns),
    normalizePhones:
      typeof rawCfg.normalizePhones === 'boolean'
        ? rawCfg.normalizePhones
        : defaults.normalizePhones,
    phoneColumns: asStringArray(rawCfg.phoneColumns),
    cleanHeaders:
      typeof rawCfg.cleanHeaders === 'boolean' ? rawCfg.cleanHeaders : defaults.cleanHeaders,
    snakeCaseHeaders:
      typeof rawCfg.snakeCaseHeaders === 'boolean'
        ? rawCfg.snakeCaseHeaders
        : defaults.snakeCaseHeaders,
  };

  return {
    schema: 'sheetclean-local-recipe',
    version: 1,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'Imported Recipe',
    description: typeof obj.description === 'string' ? obj.description : undefined,
    createdAt:
      typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    cleaningConfig,
  };
}

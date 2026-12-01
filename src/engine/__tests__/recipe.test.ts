import { describe, expect, it } from 'vitest';
import { createDefaultCleaningConfig } from '../cleaner';
import { parseRecipeJson, serializeRecipe } from '../recipe';

describe('recipe.ts', () => {
  it('serializes and parses a Recipe JSON file cleanly', () => {
    const config = {
      ...createDefaultCleaningConfig(),
      dedupeColumns: ['Order ID'],
      dateColumns: ['Order Date'],
      numberColumns: ['Gross Amount'],
      textCasing: 'title' as const,
      textCasingColumns: ['Customer Name'],
      snakeCaseHeaders: true,
    };

    const json = serializeRecipe('Monthly Shopify Clean', config, 'Standard monthly cleanup');
    const parsed = parseRecipeJson(json);

    expect(parsed.schema).toBe('sheetclean-local-recipe');
    expect(parsed.version).toBe(1);
    expect(parsed.name).toBe('Monthly Shopify Clean');
    expect(parsed.description).toBe('Standard monthly cleanup');
    expect(parsed.cleaningConfig).toEqual(config);
  });

  it('rejects malformed JSON or invalid recipe schemas', () => {
    expect(() => parseRecipeJson('{not json')).toThrow(/Invalid JSON/i);
    expect(() => parseRecipeJson('{"schema":"other","version":1}')).toThrow(/Unrecognized recipe/i);
    expect(() =>
      parseRecipeJson('{"schema":"sheetclean-local-recipe","version":99,"cleaningConfig":{}}')
    ).toThrow(/Unsupported recipe version/i);
  });
});

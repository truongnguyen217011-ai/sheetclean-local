import { describe, expect, it } from 'vitest';
import { createDefaultMergeConfig, mergeSheets } from '../merger';
import { getDemoBatchMergeSheets } from '../sampleData';
import type { ParsedSheet } from '../types';

const sheetA: ParsedSheet = {
  fileName: 'jan.csv',
  headers: ['ID', 'Amount', 'Region'],
  rows: [{ ID: '1', Amount: '100', Region: 'HCMC' }],
  warnings: [],
};

const sheetB: ParsedSheet = {
  fileName: 'feb.csv',
  headers: ['ID', 'Amount', 'Discount'],
  rows: [{ ID: '2', Amount: '200', Discount: '10%' }],
  warnings: [],
};

describe('merger.ts', () => {
  it('merges sheets using Union strategy with source_file tagging', () => {
    const result = mergeSheets([sheetA, sheetB], createDefaultMergeConfig());
    expect(result.filesMerged).toBe(2);
    expect(result.totalRows).toBe(2);
    expect(result.sheet.headers).toEqual(['ID', 'Amount', 'Region', 'Discount', 'source_file']);
    expect(result.sheet.rows[0]).toEqual({
      ID: '1',
      Amount: '100',
      Region: 'HCMC',
      Discount: '',
      source_file: 'jan.csv',
    });
    expect(result.sheet.rows[1]).toEqual({
      ID: '2',
      Amount: '200',
      Region: '',
      Discount: '10%',
      source_file: 'feb.csv',
    });
  });

  it('merges sheets using Intersect strategy without source_file', () => {
    const result = mergeSheets([sheetA, sheetB], {
      strategy: 'intersect',
      includeSourceFile: false,
      sourceColumnName: 'source_file',
    });
    expect(result.sheet.headers).toEqual(['ID', 'Amount']);
    expect(result.sheet.rows).toEqual([
      { ID: '1', Amount: '100' },
      { ID: '2', Amount: '200' },
    ]);
  });

  it('merges 3 demo monthly batch files accurately', () => {
    const demoFiles = getDemoBatchMergeSheets();
    const unionRes = mergeSheets(demoFiles, createDefaultMergeConfig());
    expect(unionRes.filesMerged).toBe(3);
    expect(unionRes.totalRows).toBe(6);
    expect(unionRes.sheet.headers).toContain('Discount_Code');
    expect(unionRes.sheet.headers).toContain('Payment_Method');
    expect(unionRes.sheet.headers).toContain('source_file');

    const intersectRes = mergeSheets(demoFiles, {
      strategy: 'intersect',
      includeSourceFile: true,
      sourceColumnName: 'source_file',
    });
    expect(intersectRes.sheet.headers).toEqual([
      'Order_ID',
      'Date',
      'Region',
      'Amount',
      'source_file',
    ]);
  });
});

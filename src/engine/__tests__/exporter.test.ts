import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { reconcileToXlsxBuffer, sheetToCsvWithBom, sheetToXlsxBuffer } from '../exporter';
import { parseCsvString } from '../parser';
import { reconcileSheets } from '../reconciler';
import { getDemoReconcilePair } from '../sampleData';
import type { ParsedSheet } from '../types';

describe('exporter.ts', () => {
  it('exports UTF-8 with BOM CSV preserving Vietnamese diacritics', () => {
    const sheet: ParsedSheet = {
      fileName: 'vn.csv',
      headers: ['Mã Đơn', 'Khách Hàng', 'Số Tiền'],
      rows: [{ 'Mã Đơn': 'ORD-1', 'Khách Hàng': 'Nguyễn Văn An', 'Số Tiền': '1250000' }],
      warnings: [],
    };
    const csv = sheetToCsvWithBom(sheet);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Nguyễn Văn An');
    expect(csv).toContain('Mã Đơn,Khách Hàng,Số Tiền');
  });

  it('exports single-sheet XLSX workbook cleanly', () => {
    const sheet: ParsedSheet = {
      fileName: 'test.csv',
      headers: ['ID', 'Name'],
      rows: [{ ID: '1', Name: 'Trần Thị Bích' }],
      warnings: [],
    };
    const buf = sheetToXlsxBuffer(sheet, 'Cleaned');
    const wb = XLSX.read(buf, { type: 'array' });
    expect(wb.SheetNames).toEqual(['Cleaned']);
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets['Cleaned']);
    expect(rows[0].Name).toBe('Trần Thị Bích');
  });

  it('exports 5-sheet Reconcile XLSX workbook (Summary, Matched, Amount Mismatch, Only in Table A, Only in Table B)', () => {
    const { leftSheet, rightSheet, recommendedConfig } = getDemoReconcilePair();
    const res = reconcileSheets(leftSheet, rightSheet, recommendedConfig);
    const buf = reconcileToXlsxBuffer(res);
    const wb = XLSX.read(buf, { type: 'array' });

    expect(wb.SheetNames).toEqual([
      'Summary',
      'Matched',
      'Amount Mismatch',
      'Only in Table A',
      'Only in Table B',
    ]);

    const mismatchRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets['Amount Mismatch']
    );
    expect(mismatchRows).toHaveLength(1);
    expect(mismatchRows[0]['Match Key']).toBe('ORD-1004');
  });

  it('safely quotes CSV fields with commas, double quotes, newlines, and empty cells (round-trip)', () => {
    const sheet: ParsedSheet = {
      fileName: 'edge.csv',
      headers: ['ID', 'Address', 'Company', 'Notes', 'Optional'],
      rows: [
        {
          ID: '1',
          Address: '123 Lê Lợi, Quận 1, TP.HCM',
          Company: 'Công ty "ABC" TNHH',
          Notes: 'Line 1\nLine 2',
          Optional: '',
        },
        {
          ID: '2',
          Address: '',
          Company: 'Plain Corp',
          Notes: 'Contains, comma and "quotes"',
        },
      ],
      warnings: [],
    };

    const csv = sheetToCsvWithBom(sheet);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('"123 Lê Lợi, Quận 1, TP.HCM"');
    expect(csv).toContain('"Công ty ""ABC"" TNHH"');
    expect(csv).toContain('"Line 1\nLine 2"');

    // Full round-trip parse must preserve every cell identically
    const reparsed = parseCsvString(csv, 'edge_roundtrip.csv');
    expect(reparsed.headers).toEqual(sheet.headers);
    expect(reparsed.rows).toHaveLength(2);
    expect(reparsed.rows[0]).toEqual({
      ID: '1',
      Address: '123 Lê Lợi, Quận 1, TP.HCM',
      Company: 'Công ty "ABC" TNHH',
      Notes: 'Line 1\nLine 2',
      Optional: '',
    });
    expect(reparsed.rows[1]).toEqual({
      ID: '2',
      Address: '',
      Company: 'Plain Corp',
      Notes: 'Contains, comma and "quotes"',
      Optional: '',
    });
  });

  it('sanitizes invalid Excel worksheet title characters', () => {
    const sheet: ParsedSheet = {
      fileName: 'test.csv',
      headers: ['ID'],
      rows: [{ ID: '1' }],
      warnings: [],
    };
    const buf = sheetToXlsxBuffer(sheet, 'Q1/2026:Sales*[Draft]?');
    const wb = XLSX.read(buf, { type: 'array' });
    expect(wb.SheetNames[0]).toBe('Q1_2026_Sales__Draft__');
  });
});

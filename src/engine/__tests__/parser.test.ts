import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  decodeTextBuffer,
  detectDelimiter,
  detectMojibake,
  parseCsvString,
  parseExcelBuffer,
  stripBom,
} from '../parser';

describe('parser.ts', () => {
  it('strips UTF-8 BOM cleanly', () => {
    const withBom = '\uFEFFOrder,Amount\n1,100';
    expect(stripBom(withBom)).toBe('Order,Amount\n1,100');
    const parsed = parseCsvString(withBom, 'bom.csv');
    expect(parsed.headers).toEqual(['Order', 'Amount']);
    expect(parsed.rows[0].Order).toBe('1');
  });

  it('auto-detects comma, semicolon, and tab delimiters', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\tc\n1\t2\t3')).toBe('\t');

    const semi = parseCsvString('Name;City;Amount\nAn;HCMC;100\nBinh;Hanoi;200', 'eu.csv');
    expect(semi.detectedDelimiter).toBe(';');
    expect(semi.headers).toEqual(['Name', 'City', 'Amount']);
    expect(semi.rows).toHaveLength(2);
    expect(semi.rows[1].City).toBe('Hanoi');

    const tsv = parseCsvString('ID\tEmail\n1\ta@b.com', 'tab.tsv');
    expect(tsv.detectedDelimiter).toBe('\t');
    expect(tsv.rows[0].Email).toBe('a@b.com');
  });

  it('detects mojibake patterns and warns gracefully', () => {
    expect(detectMojibake('NguyÃªn VÄƒn An')).toBe(true);
    expect(detectMojibake('Nguyễn Văn An')).toBe(false);

    const parsed = parseCsvString('Name\nNguyÃªn', 'broken.csv');
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });

  it('falls back to Windows-1252 when buffer has invalid UTF-8 bytes', () => {
    // 0xE9 = 'é' in Windows-1252, invalid standalone byte in UTF-8
    const bytes = new Uint8Array([
      0x4e, 0x61, 0x6d, 0x65, 0x0a, // Name\n
      0x43, 0x61, 0x66, 0xe9, // Café in Win-1252
    ]);
    const { text, warnings } = decodeTextBuffer(bytes.buffer);
    expect(text).toContain('Café');
    expect(warnings.some((w) => w.toLowerCase().includes('windows-1252'))).toBe(true);
  });

  it('auto-numbers duplicate and blank CSV headers so no column data is lost', () => {
    const csv = 'Name,Amount,Amount,\nAn,100,200,note';
    const parsed = parseCsvString(csv, 'dup.csv');
    expect(parsed.headers).toEqual(['Name', 'Amount', 'Amount_2', 'Column_4']);
    expect(parsed.rows[0]).toEqual({
      Name: 'An',
      Amount: '100',
      Amount_2: '200',
      Column_4: 'note',
    });
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });

  it('parses Excel .xlsx ArrayBuffer cleanly with Vietnamese characters', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Mã Đơn', 'Khách Hàng', 'Số Tiền'],
      ['ORD-01', 'Nguyễn Văn An', 1250000],
      ['ORD-02', 'Trần Thị Bích', 450000],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;

    const parsed = parseExcelBuffer(out, 'orders.xlsx');
    expect(parsed.headers).toEqual(['Mã Đơn', 'Khách Hàng', 'Số Tiền']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]['Khách Hàng']).toBe('Nguyễn Văn An');
    expect(parsed.rows[1]['Số Tiền']).toBe('450000');
  });
});

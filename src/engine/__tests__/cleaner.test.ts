import { describe, expect, it } from 'vitest';
import {
  applyTextCasing,
  cleanColumnHeaders,
  cleanSheet,
  createDefaultCleaningConfig,
  normalizeDateString,
  normalizeEmail,
  normalizeNumericString,
  normalizePhone,
  normalizeWhitespace,
} from '../cleaner';
import { getDemoDirtyOrders } from '../sampleData';
import type { ParsedSheet } from '../types';

describe('cleaner.ts — unit helpers', () => {
  it('Rule 1: trims and collapses internal whitespace including NBSP', () => {
    expect(normalizeWhitespace('  Nguyễn\u00A0\u00A0Văn   An  ')).toBe('Nguyễn Văn An');
  });

  it('Rule 4: normalizes varied date formats into YYYY-MM-DD', () => {
    expect(normalizeDateString('15/03/2026', 'DMY')).toBe('2026-03-15');
    expect(normalizeDateString('2026-03-16', 'DMY')).toBe('2026-03-16');
    expect(normalizeDateString('2026-03-16T09:15:00Z', 'DMY')).toBe('2026-03-16');
    expect(normalizeDateString('03-25-2026', 'DMY')).toBe('2026-03-25'); // unambiguous MDY
    expect(normalizeDateString('03-18-2026', 'MDY')).toBe('2026-03-18');
    expect(normalizeDateString('19.03.2026', 'DMY')).toBe('2026-03-19');
    expect(normalizeDateString('Mar 5, 2026', 'DMY')).toBe('2026-03-05');
    // Invalid calendar date returns null
    expect(normalizeDateString('30/02/2026', 'DMY')).toBeNull();
    expect(normalizeDateString('not-a-date', 'DMY')).toBeNull();
  });

  it('Rule 5: normalizes currencies, thousand separators, and accounting negatives', () => {
    expect(normalizeNumericString('$1,250.00')).toBe('1250.00');
    expect(normalizeNumericString('$1,250.50')).toBe('1250.50');
    expect(normalizeNumericString('(1,250.00)')).toBe('-1250.00');
    expect(normalizeNumericString('(1,200.50)')).toBe('-1200.50');
    expect(normalizeNumericString('($1,200.50)')).toBe('-1200.50');
    expect(normalizeNumericString('$(1,200.50)')).toBe('-1200.50');
    expect(normalizeNumericString('1,250')).toBe('1250');
    expect(normalizeNumericString('1.250.000₫')).toBe('1250000');
    expect(normalizeNumericString('1.250.000 ₫')).toBe('1250000');
    expect(normalizeNumericString('2.140.000 VND')).toBe('2140000');
    expect(normalizeNumericString('2.140.000 VNĐ')).toBe('2140000');
    expect(normalizeNumericString('2.140.000VND')).toBe('2140000');
    expect(normalizeNumericString('450.000 ₫')).toBe('450000');
    expect(normalizeNumericString('450.000 VNĐ')).toBe('450000');
    expect(normalizeNumericString('450.000đ')).toBe('450000');
    expect(normalizeNumericString('-45.000')).toBe('-45000');
    expect(normalizeNumericString('(45.000)')).toBe('-45000');
    expect(normalizeNumericString('45.500')).toBe('45500');
    expect(normalizeNumericString('450,000 VND')).toBe('450000');
    expect(normalizeNumericString('1,850.00 USD')).toBe('1850.00');
    expect(normalizeNumericString('1.250,50 €')).toBe('1250.50');
    expect(normalizeNumericString('1.234,56 €')).toBe('1234.56');
    expect(normalizeNumericString('450.000 €')).toBe('450000');
    expect(normalizeNumericString('1.250 EUR')).toBe('1250');
    expect(normalizeNumericString('-$42.5')).toBe('-42.5');
    expect(normalizeNumericString('125.00-')).toBe('-125.00');
    // Small decimals & US-marked decimals are NOT mangled as thousands
    expect(normalizeNumericString('0.125')).toBe('0.125');
    expect(normalizeNumericString('0,125')).toBe('0.125');
    expect(normalizeNumericString('$45.000')).toBe('45.000');
    // Dates, versions, and text are rejected cleanly
    expect(normalizeNumericString('19.03.2026')).toBeNull();
    expect(normalizeNumericString('1.0.0')).toBeNull();
    expect(normalizeNumericString('N/A')).toBeNull();
  });

  it('Rule 5 (column context): infers dot-thousand locale across mixed VN column values', () => {
    const vnSheet: ParsedSheet = {
      fileName: 'vn_orders.csv',
      headers: ['Order', 'Amount'],
      warnings: [],
      rows: [
        { Order: 'VN-1', Amount: '1.250.000₫' },
        { Order: 'VN-2', Amount: '2.140.000 VND' },
        { Order: 'VN-3', Amount: '-45.000' },
        { Order: 'VN-4', Amount: '45.250' }, // Ambiguous alone, unambiguous in VN dot-thousand column
      ],
    };

    const result = cleanSheet(vnSheet, {
      ...createDefaultCleaningConfig(),
      numberColumns: ['Amount'],
      deduplicate: false,
    });

    expect(result.sheet.rows.map((r) => r.Amount)).toEqual([
      '1250000',
      '2140000',
      '-45000',
      '45250',
    ]);
  });

  it('Rule 6: applies Unicode-safe Title, UPPER, and lower casing with Vietnamese accents', () => {
    expect(applyTextCasing('nguyễn văn an', 'title')).toBe('Nguyễn Văn An');
    expect(applyTextCasing('TRẦN THỊ BÍCH', 'title')).toBe('Trần Thị Bích');
    expect(applyTextCasing('đặng thu hà', 'upper')).toBe('ĐẶNG THU HÀ');
    expect(applyTextCasing('PHẠM QUỐC BẢO', 'lower')).toBe('phạm quốc bảo');
  });

  it('Rule 7: normalizes email and phone strings', () => {
    expect(normalizeEmail('  An.Nguyen@GMAIL.com  ')).toBe('an.nguyen@gmail.com');
    expect(normalizePhone('(+84) 901-234-567')).toBe('84901234567');
    expect(normalizePhone('0912.888.999')).toBe('0912888999');
  });

  it('Rule 8: cleans, deduplicates, and optionally snake_cases headers', () => {
    const plain = cleanColumnHeaders(['  Order ID ', 'Amount', ' Amount ', ''], false);
    expect(plain.newHeaders).toEqual(['Order ID', 'Amount', 'Amount_2', 'column_4']);
    expect(plain.changedCount).toBe(3);

    const snake = cleanColumnHeaders(['Tổng Tiền (VND)', 'Order Date', 'Order Date'], true);
    expect(snake.newHeaders).toEqual(['tong_tien_vnd', 'order_date', 'order_date_2']);
  });
});

describe('cleaner.ts — full pipeline & stats', () => {
  it('runs all 8 rules together on dirty sheet and reports exact diff stats', () => {
    const dirtySheet: ParsedSheet = {
      fileName: 'dirty.csv',
      warnings: [],
      headers: ['  ID ', ' Date ', ' Name ', ' Email ', ' Phone ', ' Amount '],
      rows: [
        {
          '  ID ': ' ORD-1 ',
          ' Date ': '15/03/2026',
          ' Name ': '  nguyễn   văn an ',
          ' Email ': ' An@Mail.COM ',
          ' Phone ': '(+84) 901-234-567',
          ' Amount ': '(1,250.00)',
        },
        {
          '  ID ': '  ',
          ' Date ': '',
          ' Name ': '   ',
          ' Email ': '',
          ' Phone ': '',
          ' Amount ': '',
        },
        {
          '  ID ': 'ORD-1',
          ' Date ': '2026-03-15',
          ' Name ': 'NGUYỄN VĂN AN',
          ' Email ': 'an@mail.com',
          ' Phone ': '84901234567',
          ' Amount ': '-$1,250.00',
        },
        {
          '  ID ': 'ORD-2',
          ' Date ': '19.03.2026',
          ' Name ': 'trần thị bích',
          ' Email ': 'Bich@Shop.VN',
          ' Phone ': '0912.888.999',
          ' Amount ': '1.250.000 ₫',
        },
      ],
    };

    const config = {
      ...createDefaultCleaningConfig(),
      dedupeColumns: ['  ID '],
      dateColumns: [' Date '],
      numberColumns: [' Amount '],
      textCasing: 'title' as const,
      textCasingColumns: [' Name '],
      emailColumns: [' Email '],
      phoneColumns: [' Phone '],
      cleanHeaders: true,
      snakeCaseHeaders: true,
    };

    const result = cleanSheet(dirtySheet, config);

    expect(result.sheet.headers).toEqual(['id', 'date', 'name', 'email', 'phone', 'amount']);
    expect(result.stats.rowsBefore).toBe(4);
    expect(result.stats.emptyRowsRemoved).toBe(1);
    expect(result.stats.duplicatesRemoved).toBe(1);
    expect(result.stats.rowsAfter).toBe(2);
    expect(result.stats.headersCleaned).toBe(6);

    expect(result.sheet.rows[0]).toEqual({
      id: 'ORD-1',
      date: '2026-03-15',
      name: 'Nguyễn Văn An',
      email: 'an@mail.com',
      phone: '84901234567',
      amount: '-1250.00',
    });

    expect(result.sheet.rows[1]).toEqual({
      id: 'ORD-2',
      date: '2026-03-19',
      name: 'Trần Thị Bích',
      email: 'bich@shop.vn',
      phone: '0912888999',
      amount: '1250000',
    });
  });

  it('cleans built-in demo dirty orders cleanly', () => {
    const { sheet, recommendedConfig } = getDemoDirtyOrders();
    const result = cleanSheet(sheet, recommendedConfig);

    expect(result.stats.emptyRowsRemoved).toBe(2);
    expect(result.stats.duplicatesRemoved).toBe(1);
    expect(result.stats.rowsAfter).toBe(9);
    expect(result.sheet.headers).toEqual([
      'Order ID',
      'Order Date',
      'Customer Name',
      'Email',
      'Phone',
      'Gross Amount',
      'Status',
    ]);
    expect(result.sheet.rows[0]['Customer Name']).toBe('Nguyễn Văn An');
    expect(result.sheet.rows[0]['Gross Amount']).toBe('1250.00');
    expect(result.sheet.rows[4]['Gross Amount']).toBe('-125.00');
  });
});

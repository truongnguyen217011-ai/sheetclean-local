import { describe, expect, it } from 'vitest';
import { reconcileSheets } from '../reconciler';
import { getDemoReconcilePair } from '../sampleData';
import type { ParsedSheet } from '../types';

describe('reconciler.ts', () => {
  it('categorizes matched, amountMismatch, onlyInLeft, onlyInRight, and duplicate keys accurately', () => {
    const orders: ParsedSheet = {
      fileName: 'orders.csv',
      headers: ['OrderID', 'Total'],
      warnings: [],
      rows: [
        { OrderID: 'ORD-1', Total: '$100.00' },
        { OrderID: 'ORD-2', Total: '$250.00' },
        { OrderID: 'ORD-3', Total: '$500.00' }, // Missing in payouts
        { OrderID: 'ORD-4', Total: '$75.00' }, // Duplicate key in left
        { OrderID: 'ORD-4', Total: '$75.00' },
      ],
    };

    const payouts: ParsedSheet = {
      fileName: 'payouts.csv',
      headers: ['Ref', 'Net'],
      warnings: [],
      rows: [
        { Ref: 'ord-1', Net: '$100.00' }, // Case-insensitive match
        { Ref: 'ORD-2', Net: '$240.00' }, // Mismatch by +10.00
        { Ref: 'ORD-4', Net: '$75.00' }, // Pairs with first ORD-4; second stays onlyInLeft
        { Ref: 'ORD-99', Net: '$88.50' }, // Unexpected right entry
      ],
    };

    const res = reconcileSheets(orders, payouts, {
      leftKeyColumn: 'OrderID',
      rightKeyColumn: 'Ref',
      leftAmountColumn: 'Total',
      rightAmountColumn: 'Net',
      tolerance: 0.01,
      caseInsensitiveKeys: true,
    });

    expect(res.summary.matchedCount).toBe(2); // ORD-1 & first ORD-4
    expect(res.summary.amountMismatchCount).toBe(1); // ORD-2
    expect(res.amountMismatch[0].key).toBe('ORD-2');
    expect(res.amountMismatch[0].diff).toBe(10);

    expect(res.summary.onlyInLeftCount).toBe(2); // ORD-3 & second ORD-4
    expect(res.onlyInLeft.map((i) => i.key)).toEqual(['ORD-3', 'ORD-4']);

    expect(res.summary.onlyInRightCount).toBe(1); // ORD-99
    expect(res.onlyInRight[0].key).toBe('ORD-99');
    expect(res.onlyInRight[0].amount).toBe(88.5);

    expect(res.duplicateWarnings).toEqual([{ side: 'left', key: 'ORD-4', count: 2 }]);
    expect(res.summary.leftTotalAmount).toBe(1000);
    expect(res.summary.rightTotalAmount).toBe(503.5);
  });

  it('respects tolerance when comparing near-equal amounts', () => {
    const left: ParsedSheet = {
      fileName: 'a.csv',
      headers: ['ID', 'Amt'],
      rows: [{ ID: '1', Amt: '100.00' }],
      warnings: [],
    };
    const right: ParsedSheet = {
      fileName: 'b.csv',
      headers: ['ID', 'Amt'],
      rows: [{ ID: '1', Amt: '99.99' }],
      warnings: [],
    };

    const within = reconcileSheets(left, right, {
      leftKeyColumn: 'ID',
      rightKeyColumn: 'ID',
      leftAmountColumn: 'Amt',
      rightAmountColumn: 'Amt',
      tolerance: 0.01,
      caseInsensitiveKeys: true,
    });
    expect(within.matched).toHaveLength(1);
    expect(within.amountMismatch).toHaveLength(0);

    const strict = reconcileSheets(left, right, {
      leftKeyColumn: 'ID',
      rightKeyColumn: 'ID',
      leftAmountColumn: 'Amt',
      rightAmountColumn: 'Amt',
      tolerance: 0,
      caseInsensitiveKeys: true,
    });
    expect(strict.matched).toHaveLength(0);
    expect(strict.amountMismatch).toHaveLength(1);
  });

  it('surfaces the intentional discrepancies in the built-in Demo Reconcile Pair', () => {
    const { leftSheet, rightSheet, recommendedConfig } = getDemoReconcilePair();
    const res = reconcileSheets(leftSheet, rightSheet, recommendedConfig);

    expect(res.summary.matchedCount).toBe(7);
    expect(res.summary.amountMismatchCount).toBe(1);
    expect(res.amountMismatch[0].key).toBe('ORD-1004');
    expect(res.amountMismatch[0].diff).toBe(35);

    expect(res.summary.onlyInLeftCount).toBe(1);
    expect(res.onlyInLeft[0].key).toBe('ORD-1007');
    expect(res.onlyInLeft[0].amount).toBe(640);

    expect(res.summary.onlyInRightCount).toBe(1);
    expect(res.onlyInRight[0].key).toBe('ORD-1099');
    expect(res.onlyInRight[0].amount).toBe(295);
  });

  it('reconciles Vietnamese/European dot-thousand amounts accurately against comma/plain payouts', () => {
    const vnOrders: ParsedSheet = {
      fileName: 'shopee_orders.csv',
      headers: ['MaDon', 'TongTien'],
      warnings: [],
      rows: [
        { MaDon: 'SP-01', TongTien: '1.250.000₫' },
        { MaDon: 'SP-02', TongTien: '2.140.000 VNĐ' },
        { MaDon: 'SP-03', TongTien: '-45.000' },
        { MaDon: 'SP-04', TongTien: '45.250' },
        { MaDon: 'SP-05', TongTien: '1.250,50 €' },
      ],
    };

    const bankPayouts: ParsedSheet = {
      fileName: 'bank_statement.csv',
      headers: ['Ref', 'Credit'],
      warnings: [],
      rows: [
        { Ref: 'SP-01', Credit: '1,250,000' },
        { Ref: 'SP-02', Credit: '2140000' },
        { Ref: 'SP-03', Credit: '-45000' },
        { Ref: 'SP-04', Credit: '45,250' },
        { Ref: 'SP-05', Credit: '1250.50' },
      ],
    };

    const res = reconcileSheets(vnOrders, bankPayouts, {
      leftKeyColumn: 'MaDon',
      rightKeyColumn: 'Ref',
      leftAmountColumn: 'TongTien',
      rightAmountColumn: 'Credit',
      tolerance: 0.01,
      caseInsensitiveKeys: true,
    });

    expect(res.summary.matchedCount).toBe(5);
    expect(res.summary.amountMismatchCount).toBe(0);
    expect(res.summary.leftTotalAmount).toBe(3391500.5);
    expect(res.summary.rightTotalAmount).toBe(3391500.5);
  });
});

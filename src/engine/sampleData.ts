import { parseCsvString } from './parser';
import type { CleaningConfig, ParsedSheet, ReconcileConfig } from './types';

/**
 * Realistic dirty E-Commerce Orders CSV with:
 * - Messy whitespace & blank rows
 * - Duplicate order rows
 * - Mixed date formats (DD/MM/YYYY, YYYY-MM-DD, MM-DD-YYYY, DD.MM.YYYY, ISO)
 * - Messy currencies ($, VND, ₫, commas, accounting negatives like (125.00))
 * - Mixed casing Vietnamese & global customer names
 * - Unformatted emails & phone numbers
 * - Messy column header whitespace
 */
const DEMO_DIRTY_ORDERS_CSV = [
  '  Order ID  , Order Date , Customer Name , Email , Phone , Gross Amount , Status ',
  '  ORD-1001 , 15/03/2026 ,  nguyễn   văn an ,  An.Nguyen@GMAIL.com , (+84) 901-234-567 ,"$1,250.00", Paid ',
  'ORD-1002,2026-03-16T09:15:00Z,TRẦN THỊ   BÍCH,bich.tran@Company.VN,0912.888.999,"$480.50",Paid',
  '  ,  ,  ,  ,  ,  ,  ',
  'ORD-1002,16/03/2026,TRẦN THỊ BÍCH,bich.tran@company.vn,0912 888 999,$480.50,Paid',
  'ORD-1003,03-18-2026,  elena   martinez , ELENA.M@Store.io , +1 (415) 555-0192 ,"$920.00", Paid',
  'ORD-1004,19.03.2026,lê hoàng   minh,  Minh.Le@Outlook.com , 0987-654-321 ,"1,850.00 USD", Paid',
  'ORD-1005,20/03/2026,  SARAH   CONNOR , sarah@SkyNet.co , +1-212-555-0148 , (125.00) , Refunded',
  'ORD-1006,2026-03-21,phạm   quốc bảo,Bao.Pham@VNShop.vn,0903 111 222,"$2,140.00",Paid',
  'ORD-1007,22/03/2026,  david   kim , David.Kim@Agency.co , +82 10-4455-6677 ,"$640.00", Paid',
  'ORD-1008,23.03.2026,đặng   thu hà,ha.dang@Studio.vn,(+84) 938 777 666,"$310.00",Paid',
  ',,,,,,',
  'ORD-1009,24/03/2026,  marcus   vance , Marcus@VanceLab.com , 415.555.0177 ,"$1,500.00", Paid',
].join('\n');

/**
 * Matching Payout Statement CSV with 3 intentional reconciliation findings:
 * - ORD-1004: Payout is $1,815.00 instead of $1,850.00 (-$35.00 gateway fee mismatch!)
 * - ORD-1007: Missing completely from payout statement ($640.00 missing payout!)
 * - ORD-1099: Unexpected payout entry not in Orders CSV ($295.00 unexpected credit!)
 * - ORD-1009: Payout is $1,500.00 (matches cleanly)
 */
const DEMO_PAYOUT_STATEMENT_CSV = [
  'Reference_ID,Payout_Date,Channel,Net_Payout,Currency',
  'ORD-1001,2026-03-17,Stripe,"$1,250.00",USD',
  'ORD-1002,2026-03-18,Stripe,"$480.50",USD',
  'ORD-1003,2026-03-20,Stripe,"$920.00",USD',
  'ORD-1004,2026-03-21,PayPal,"$1,815.00",USD',
  'ORD-1005,2026-03-22,Stripe,"($125.00)",USD',
  'ORD-1006,2026-03-23,Stripe,"$2,140.00",USD',
  'ORD-1008,2026-03-25,Stripe,"$310.00",USD',
  'ORD-1009,2026-03-26,Stripe,"$1,500.00",USD',
  'ORD-1099,2026-03-27,Wire Transfer,"$295.00",USD',
].join('\n');

/**
 * 3-File Batch Merge demo (Jan, Feb, Mar regional sales exports with slightly different columns)
 */
const DEMO_JAN_SALES_CSV = [
  'Order_ID,Date,Region,Amount,Sales_Rep',
  'INV-2026-01,2026-01-08,HCMC,12500000 ₫,Minh',
  'INV-2026-02,2026-01-19,Hanoi,8400000 ₫,Lan',
].join('\n');

const DEMO_FEB_SALES_CSV = [
  'Order_ID,Date,Region,Amount,Sales_Rep,Discount_Code',
  'INV-2026-03,2026-02-04,Da Nang,6200000 ₫,Huy,TET2026',
  'INV-2026-04,2026-02-18,HCMC,15900000 ₫,Minh,',
].join('\n');

const DEMO_MAR_SALES_CSV = [
  'Order_ID,Date,Region,Amount,Payment_Method',
  'INV-2026-05,2026-03-03,Hanoi,9750000 ₫,Bank Transfer',
  'INV-2026-06,2026-03-21,HCMC,11300000 ₫,Stripe',
].join('\n');

export function getDemoDirtyOrders(): {
  sheet: ParsedSheet;
  recommendedConfig: CleaningConfig;
} {
  const sheet = parseCsvString(DEMO_DIRTY_ORDERS_CSV, 'demo_ecommerce_orders_dirty.csv');
  const [orderIdCol, orderDateCol, customerCol, emailCol, phoneCol, amountCol] = sheet.headers;
  const recommendedConfig: CleaningConfig = {
    trimWhitespace: true,
    removeEmptyRows: true,
    deduplicate: true,
    dedupeColumns: [orderIdCol],
    normalizeDates: true,
    dateColumns: [orderDateCol],
    dateInputOrder: 'DMY',
    normalizeNumbers: true,
    numberColumns: [amountCol],
    textCasing: 'title',
    textCasingColumns: [customerCol],
    normalizeEmails: true,
    emailColumns: [emailCol],
    normalizePhones: true,
    phoneColumns: [phoneCol],
    cleanHeaders: true,
    snakeCaseHeaders: false,
  };
  return { sheet, recommendedConfig };
}

export function getDemoReconcilePair(): {
  leftSheet: ParsedSheet;
  rightSheet: ParsedSheet;
  recommendedConfig: ReconcileConfig;
} {
  // Clean demo orders (deduped) vs Payout statement so reconciliation shines immediately
  const ordersCsv = [
    'Order ID,Order Date,Customer Name,Gross Amount,Status',
    'ORD-1001,2026-03-15,Nguyễn Văn An,"$1,250.00",Paid',
    'ORD-1002,2026-03-16,Trần Thị Bích,"$480.50",Paid',
    'ORD-1003,2026-03-18,Elena Martinez,"$920.00",Paid',
    'ORD-1004,2026-03-19,Lê Hoàng Minh,"$1,850.00",Paid',
    'ORD-1005,2026-03-20,Sarah Connor,(125.00),Refunded',
    'ORD-1006,2026-03-21,Phạm Quốc Bảo,"$2,140.00",Paid',
    'ORD-1007,2026-03-22,David Kim,"$640.00",Paid',
    'ORD-1008,2026-03-23,Đặng Thu Hà,"$310.00",Paid',
    'ORD-1009,2026-03-24,Marcus Vance,"$1,500.00",Paid',
  ].join('\n');

  const leftSheet = parseCsvString(ordersCsv, 'demo_orders_march_2026.csv');
  const rightSheet = parseCsvString(
    DEMO_PAYOUT_STATEMENT_CSV,
    'demo_payout_statement_march_2026.csv'
  );

  return {
    leftSheet,
    rightSheet,
    recommendedConfig: {
      leftKeyColumn: 'Order ID',
      rightKeyColumn: 'Reference_ID',
      leftAmountColumn: 'Gross Amount',
      rightAmountColumn: 'Net_Payout',
      tolerance: 0.01,
      caseInsensitiveKeys: true,
    },
  };
}

export function getDemoBatchMergeSheets(): ParsedSheet[] {
  return [
    parseCsvString(DEMO_JAN_SALES_CSV, 'sales_2026_01_jan.csv'),
    parseCsvString(DEMO_FEB_SALES_CSV, 'sales_2026_02_feb.csv'),
    parseCsvString(DEMO_MAR_SALES_CSV, 'sales_2026_03_mar.csv'),
  ];
}

# SheetClean Local

**100% client-side, offline-first CSV & Excel data cleaner, batch file merger, and 2-table financial reconciler.**  
Zero bytes uploaded to any server. All parsing, cleaning, merging, reconciliation, and exporting run strictly inside browser memory.

## Features

- **1. Clean Data (Free up to 1,000 rows · Pro unlimited)**:
  - Auto-detects CSV delimiters (`,`, `;`, `\t`), strips UTF-8 BOM, detects mojibake, and gracefully falls back to Windows-1252 when needed.
  - Parses `.csv`, `.tsv`, `.xlsx`, and `.xls`.
  - 8 modular cleaning rules with live before/after diff stats:
    1. Trim leading/trailing & collapse internal whitespace
    2. Remove completely empty rows
    3. Deduplicate rows (all columns or selected key columns)
    4. Normalize dates (`DD/MM/YYYY`, `YYYY-MM-DD`, `MM-DD-YYYY`, `DD.MM.YYYY`, ISO) → `YYYY-MM-DD`
    5. Normalize currencies & numbers (`$`, `₫`, `VND`, `USD`, thousand separators, `(1,200.50)` → `-1200.50`)
    6. Unicode-safe text casing (`Title Case`, `UPPER`, `lower` — supports Vietnamese diacritics)
    7. Standardize emails & digits-only phone numbers
    8. Clean column headers (trim, auto-deduplicate, optional `snake_case`)
  - UTF-8 with BOM CSV export (opens Vietnamese characters cleanly in Microsoft Excel).
- **2. Batch Merge (Pro · Demo Preview Free)**:
  - Combine multiple CSV/Excel files with **Union** or **Intersect** header strategies + optional `source_file` column tagging.
- **3. Reconcile 2 Tables (Pro · Demo Preview Free)**:
  - Compare Orders vs Payouts / Invoices vs Bank Statements by key column + optional amount column with configurable tolerance.
  - Categorizes **Matched**, **Amount Mismatch** (with exact diff), **Only in Table A**, **Only in Table B**, plus **Duplicate Key Warnings**.
  - Exports a 5-sheet `.xlsx` report (`Summary`, `Matched`, `Amount Mismatch`, `Only in Table A`, `Only in Table B`).
- **4. Recipes & Export (Pro)**:
  - Save cleaning pipelines as `.json` Recipe files and replay next month in 1 click.
- **Bilingual EN / VI** UI switcher.

## Development

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run build
```

Built static files in `dist/` use `base: './'` so they deploy cleanly on GitHub Pages, Cloudflare Pages, Netlify, or local static hosting.

## Gumroad License Configuration

Copy `.env.example` to `.env` and fill in your Gumroad Product ID & Checkout URL:

```env
VITE_GUMROAD_PRODUCT_ID=your_gumroad_product_id
VITE_GUMROAD_CHECKOUT_URL=https://gumroad.com/l/sheetclean-local-pro
```

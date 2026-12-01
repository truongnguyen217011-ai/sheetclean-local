# SheetClean Local — 100% Offline CSV & Excel Cleaner, Merger & Financial Reconciler

![SheetClean Local Cover](./public/og-cover.png)

> **Stop uploading sensitive financial spreadsheets to random online CSV converters.**
> Clean dirty CSV/Excel files, merge multi-file exports, and reconcile **Orders vs. Payout Statements** directly in your browser — with **0 bytes ever uploaded to any server**.

### Try It Live (Free Forever — No Signup)
- **Live Web App:** https://truongnguyen217011-ai.github.io/sheetclean-local/
- **Pro Lifetime License ($19 once — Early Bird $12 with code `LAUNCH12`):** https://truongster65.gumroad.com/l/sheetclean-pro/LAUNCH12

---

## Why SheetClean Local?
1. **Verifiable 0-Upload Privacy:** Open Chrome/Edge DevTools → Network tab (or turn off Wi-Fi completely) and process payroll, bank statements, e-commerce orders, or customer lists with zero network traffic.
2. **Built for Real-World Dirty Exports:** Handles UTF-8 / UTF-16 / Windows-1252 decoding, mojibake warnings, UTF-8 BOM CSV exports (so Excel opens Vietnamese & European accents properly), mixed date formats (`YYYY-MM-DD`), USD/VND/EUR currencies (`$1,250.00`, `1.250.000₫`, `(1,200.50)`), and deduplication.
3. **2-Table Financial Reconcile:** Drop your **Orders CSV** and **Payout Statement CSV** → instantly separate **Matched**, **Missing Payouts**, and **Amount Mismatches** into a clean 5-sheet `.xlsx` workbook.
4. **1-Click Reusable Recipes:** Save your cleaning pipeline as a portable `.json` Recipe and replay it on next week's export in one click.
5. **Bilingual EN / VI UI + Instant Demo Mode:** Load realistic dirty sample datasets in 1 click to preview every tab before touching your own files.

---

## Free Forever vs. Pro Lifetime

| Feature | Free Tier (Forever) | Pro Lifetime ($19 once / $12 Early Bird) |
| :--- | :---: | :---: |
| 100% Offline · 0 Bytes Uploaded | ✅ | ✅ |
| Single-File Cleaning (8 modular rules) | Up to 1,000 rows | **Unlimited rows** |
| Excel-Safe UTF-8 BOM `.csv` Export | ✅ | ✅ |
| Batch Multi-File Merge (`source_file` tracking) | Demo Preview | **✅ Unlimited files** |
| 2-Table Financial Reconcile (Missing & Mismatch) | Demo Preview | **✅ Included** |
| 1-Click Saved `.json` Cleaning Recipes | Demo Preview | **✅ Included** |
| Multi-Sheet `.xlsx` Export | Demo Preview | **✅ Included** |
| Monthly Subscription Fee | $0 | **$0 (Pay once, use forever)** |

---

## Run Locally / Development

```bash
npm install
npm test        # 34/34 Vitest unit tests
npm run dev     # Start local Vite dev server
npm run build   # Type-check & production static build
```

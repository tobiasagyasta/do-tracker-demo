# OJS Operasional — presentation and verification

## Start and reset

Use [the production workspace](http://localhost:3216/operasional/delivery-order) on this machine. To restart it, run `npm run build` and then `node node_modules/next/dist/bin/next start -p 3216`. For development, run `npm run dev`. Use one tab and one port throughout the presentation. Each origin has its own localStorage.

Select **Mode Demo → A · Presentasi**, then **Reset Demo** and confirm. Only the active scenario is reset. B is the 30-trip Mitra example. C has 53 trips and two issued Mitra invoices. The scenarios are independent; returning to one restores its saved state. Save drafts before leaving an editor. Yellow cells are uncommitted.

The overview and invoice queues are read-only. **Tambah Baris** opens **Draft DO**, the only editable view. Click **Tgl Muat** or **Tgl Bongkar** to choose a calendar date. For corrections after verification, open **Siap Invoice Mitra**, select the DOs, and confirm **Kembalikan ke Draft**. Verify them again after editing. Issuing Invoice Mitra locks the linked DOs.

**Bukti DO:** In Draft DO, click the **Bukti DO** cell in the Semua/Tambang/Status column set, upload up to four JPG, PNG or WebP images per DO, and **Simpan Draft**. The browser strips image metadata and compresses copies for this local demo; photos and document snapshots share a ~3 MB workspace cap. Do not upload confidential originals. The Tambang PDF prints its normal grouped invoice and tabular Lampiran first, then one page per photo, automatically labelled with its exact **Bukti DO: {No. DO}**. Photos on issued invoices remain unchanged on reprint. The Mitra PDF does not include these photo pages.

1. On Delivery Order, click **Tambah Baris**, type `004219` in the grid and press Tab. Choose **Perbaiki nomor** and replace it with `0099`. Click a dropdown cell or press Enter, search and select BH 8101 AA, Budi, Hendro, SAS and CMK. Keep 17–18 October 2026. Enter `14110` in **Netto Tonase (kg)**; it displays as `14.110` after entry. Grouped `14.110` is also accepted on paste; commas and partial grouping are rejected. Then enter `362000`, `500000`, `300000`, `714300`, DP `0`. Invoices show `14,110` ton. Tab skips calculated fields during editing. The manual rates give Rp5.607.820. Verify from the active row, or save drafts and select several row numbers to verify. If validation fails, correct the highlighted cell and retry. **Kolom: Excel** gives a contiguous editable paste range.
2. Show **Invoice Tambang → Menunggu Invoice Mitra**. In **Invoice Mitra**, choose Hendro. Enter fictional bank details, e.g. Bank Simulasi, `000123456`, Hendro. Save, preview, issue and print. Repeat for Riko. The additional SAS trip changes the SAS and Hendro totals only.
3. In **Invoice Tambang**, choose AJC. Expand **Ringkasan** to show five trips, four groups, 67,380 ton. Review **Lampiran**, issue and open **Cetak / Unduh PDF**. Use **Kolom: Status** in the grid to open a linked document. Reopen it from **Riwayat** after reload.
4. Switch to C for the three-page example. Use **Buat Invoice**, then **Pratinjau**. To demonstrate DP, enter `100.000` for `111623`.

## Changes

- `src/app/page.tsx`, `src/app/operasional/[[...section]]/page.tsx`, `src/app/accounting/page.tsx`, `next.config.ts`: landing redirect, module routes and hidden development indicator.
- `/operasional`, `/operasional/delivery-order`, `/operasional/invoice-mitra`, `/operasional/invoice-tambang`, `/operasional/master-data`, `/accounting`. Earlier routes through `/dashboard` remain available.
- `src/ops/workspace.tsx`, `workspace.css`, `grid.tsx`, `invoices.tsx`, `master.tsx`: shell, spreadsheet, invoice builders and histories, catalogs and issuer settings.
- `src/ops/domain.ts`, `demo.ts`, `store.ts`, `pdf.ts`: calculations and issuance, fixtures, Zustand persistence, PDF output.
- `tests/ops.ts`, `tests/grid.py`, `tests/browser.py`; [Mitra sample](Mitra-Hendro-172.pdf), [Tambang sample](Tambang-AJC-073.pdf).

## Acceptance results

| ID       | Result                   | Evidence                                                                                                                                                                                                               |
| -------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-01    | Pass                     | Tested landing, Accounting, browser back, reload and issued document links.                                                                                                                                            |
| UI-02    | Pass                     | Chrome 1366×768 and 1920×1080; grid, form, selection, PDF overlay and long trip lists.                                                                                                                                 |
| GRID-01  | Pass                     | Glide overlay, Tab/Enter, master values, two-row Excel paste, Shift selection, verification, PT filter and header sort. No page errors.                                                                                |
| GRID-02  | Pass                     | Text DO preserved on reload and `004219` in downloaded PDF. Hidden SAS/AJC conflicts, archived rows, self-edits and same-batch duplicates tested.                                                                      |
| GRID-03  | Pass                     | Six band boundaries, invalid calendar and sequence, missing charges, zero tonnage, mixed precision, and live Rp5.607.820 checked.                                                                                      |
| FLOW-01  | Pass                     | 16/17/18/19 October excluded/included/included/excluded; independent loading and invoice dates.                                                                                                                        |
| FLOW-02  | Pass                     | Blank bank rejection, `001234` after reload, saved drafts and PDF previews leave issued count unchanged.                                                                                                               |
| FLOW-03  | Pass                     | A starts with zero ready; Hendro releases AJC 2, SAS 1. Missing links and stale selections rejected.                                                                                                                   |
| FLOW-04  | Pass                     | Mixed parties rejected. Final AJC 5 trips / 4 groups / 67,380 ton; shared KBD 25,590 ton.                                                                                                                              |
| FLOW-05  | Pass                     | Repeated issue calls, stale draft ID, conflicting numbers and duplicate rows rejected. History re-download preserved issued count.                                                                                     |
| FLOW-06  | Pass                     | Verified paste and issued edit/unlock rejected; master rename left snapshots unchanged; loaded bank and linked details after reload.                                                                                   |
| PDF-01   | Pass                     | B: 1 landscape page, 392,230 ton; Rp137.663.100 + Rp16.600.000 = Rp154.263.100. 125-row test spilled onto four pages.                                                                                                  |
| PDF-02   | Pass                     | C: 3 portrait pages. Extracted 53 unique SPB details, group C breaks at 19/20. Six group amounts checked; 694,870 ton, Rp245.503.700 subtotal, Rp4.910.074 PPh, Rp240.593.626 total.                                   |
| PDF-03   | Pass                     | Single trip, long company name, 125-trip group and 28 summary groups rendered. Reviewed the stress-page overview and extracted text. No blank trailing pages observed.                                                 |
| PDF-04   | Pass for browser preview | DP Rp100.000 → Rp240.493.626; preview Blob and download sizes matched; amount extracted from downloaded file. Desktop Chrome opened native print preview from the PDF. Physical output and printer scaling unverified. |
| STATE-01 | Pass                     | v1 demo migration, simulated quota failure, reset, legacy key and reload checked. No operational data API.                                                                                                             |
| BUILD-01 | Pass                     | TypeScript, lint, production build, calculation tests, development and production Chrome tests passed.                                                                                                                 |

Commands: `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npx --yes tsx tests/ops.ts`, `python tests/grid.py http://localhost:3216`, `python tests/browser.py http://localhost:3216 --native`. Browser tests use local Chrome, Python Playwright and PyMuPDF. Native print crashed in headless Chrome; the `--native` run uses desktop Chrome and checks for `chrome://print/` without sending a print job. Next warned about a lockfile outside the repo. Installed Glide 6 declares older React and marked peer ranges; the existing dependency versions and lockfile were retained.

## Presentation limits

All four sample pages were rendered at print size and visually compared with the references. The PDF uses selectable Helvetica, `>=`, a text letterhead, an added Mitra account block, simulation labels, fictional addresses/bank/signatory, and blank signature spaces. No approved logo, stamp or signature was supplied. The stress pages were reviewed as an overview, not individually proofread at print size.

The old key `do-tracker-demo-store` remains separate. **Master Data → Arsip lama** lists legacy DO IDs and numbers for review; prior transactions, rates and invoice links are not automatically converted. New demo state uses `ojs-operasional-demo-v2`. Frontend-only: no server, posting, payment prerequisite, synchronization or production locking. Do not enter real banking details.

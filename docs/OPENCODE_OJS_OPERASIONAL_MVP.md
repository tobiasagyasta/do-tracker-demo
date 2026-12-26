# OJS DO Tracker • Operasional MVP

**OpenCode task** — Implement this makeover in the existing Next.js application. Deliver a working browser-only presentation build with a spreadsheet, two sequential invoice workflows and printable documents. Run the project and verify the results. Do not stop after producing a plan.

**Presentation objective** — Enter a DO once, settle the partner side first, then use only eligible trips to bill the correct mine. Let the presenter trace every subtotal back to the original DOs.

## 1. Rules that take precedence over older prototype behavior

1. Operators manually type `No. DO`. It is a globally unique text identifier across the entire demo dataset, including all PTs, mitra, periods, drafts and archived records. Keep leading zeroes. Technical IDs may be generated separately.
2. The period filter defaults to **Tanggal Bongkar**, inclusive of both selected calendar dates. Show this basis in the UI. The invoice date is independent. Keep the basis in one selector so OJS can change it later.
3. **Verified DO → issued Invoice Mitra → issued Invoice Tambang** is mandatory. A draft, preview, print action or payment is never an issuance. An unpaid issued Mitra invoice qualifies.
4. An Invoice Mitra can span multiple loading locations for one partner. A Tambang invoice may span multiple partners, but only one customer and its single loading location. PT Anugerah Jambi Coalindo maps to `AJC`. Never include SAS deliveries in an AJC invoice.
5. Within that customer, group by the exact tuple **Lokasi Bongkar + Harga Satuan Tambang + Uang Jalan Tambang**. Keep different rates separate even at the same destination. Do not group by mitra, vehicle, driver or category here.
6. One DO may appear once on each side. There is no second active invoice of the same kind for the same DO. Preserve issued documents on reprint.
7. Make **Kategori, Amprah Mobil, Total Amprah, Pijak Gas and Total Pembayaran** visible in the DO grid and Mitra document. Capture Bank, Nomor Rekening and Atas Nama manually for each Mitra invoice.
8. **Frontend only.** All records, settings, drafts, issued snapshots and demo fixtures live in Zustand. No backend, network data fetching, API routes, server actions, database, auth implementation or accounting posting.

### Reference documents

Use `invoice mitra OJS.pdf` page 1 for the landscape partner sheet. Use `invoice ojs example.pdf` page 1 for the portrait customer invoice and pages 2–3 for the continuous lampiran. Inspect them if available in the repository. Sections 7–9 contain specifications and numerical fixtures for use even if the files are absent. Treat them as separate examples from different periods. Never join their rows as though they are one real batch. Do not ship the scans in public assets, use them as page backgrounds or reproduce scanner marks, handwriting, stamps or signatures.

## 2. Integrate without disrupting the demo

- Read repository instructions and inspect the package manager, router, current DO components, Zustand stores, types, persistence keys, seed data, PDF helpers, fonts, theme, aliases, shadcn components and scripts. Check the working tree before editing. Preserve unrelated work.
- Work in the existing Next.js 16.3.5 / React 19.2.8 application. Keep the lockfile and installed stack. Use Zustand 5, Glide Data Grid 6, shadcn with existing Base UI conventions, Tailwind 4, Lucide, date-fns, jsPDF 4 and jspdf-autotable 5. Verify actual import signatures and peer dependencies locally. Avoid dependency upgrades, replacing shadcn primitives or introducing another table or PDF framework.
- Keep interactive state and DOM use in client components. Load the grid and PDF renderer on the client. Use installed types and existing conventions. Verify the production build as well as dev mode.
- Preserve usable earlier screens and data through compatible routes or redirects. Before migrating older persisted data, retain the old key untouched and use a versioned new key. Map old DO strings and IDs without guessing missing rates or issued links. Flag ambiguous duplicates and missing data for review. Never infer a paid or issued status from a draft. Do not replace existing user data with seeds.
- If time is constrained, prioritize the functional grid, issue gates, both PDFs and reliable reset. Keep navigation and the Accounting page functional. Leave unrelated charts and new modules out of this milestone.

## 3. Application makeover

Use Bahasa Indonesia for labels, validation, document actions and empty states. Use a dense desktop-first work surface, compact 32–36 px controls, restrained neutral borders, tabular numerals, a single primary accent and labeled status chips. Keep the main work area full width. Avoid large onboarding cards, decorative charts and repeated explanatory text.

| Destination     | Suggested path                 | Essential content                                                                                                                                             |
| --------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operasional     | `/operasional`                 | Default landing page opens the DO workspace or redirects to its canonical route                                                                               |
| Delivery Order  | `/operasional/delivery-order`  | Spreadsheet, verification, linked document statuses                                                                                                           |
| Invoice Mitra   | `/operasional/invoice-mitra`   | Per-partner queue, drafts, issued history and partner preview                                                                                                 |
| Invoice Tambang | `/operasional/invoice-tambang` | Per-PT queue, grouped summary, drill-down, invoice and lampiran                                                                                               |
| Master Data     | `/operasional/master-data`     | Compact editors for partners, vehicles, drivers, PT/loading codes, unloading locations and tariff presets                                                     |
| Accounting      | `/accounting`                  | Separate top-level page. Preserve existing accounting content if present. Otherwise show a minimal “Modul Accounting belum tersedia” state and a return link. |

Use a top-level **Operasional / Accounting** switch. Keep operational navigation inside Operasional. Preserve any existing reports or payment pages without making them prerequisites. Route names may follow the existing router. Support direct navigation and reload.

**Shared toolbar** — Display `Tanggal Bongkar` range, search, applicable filters, reset and the primary action. Default to a period containing the active demo data on first load. Carry dates between screens. Clear partner-specific filtering when switching to Tambang. Provide an obvious way to show all eligible partners. History must remain reachable when an issued document drops out of the queue.

**Status strip** — Show clickable counts for Draft DO, Siap Invoice Mitra, Menunggu Mitra, Siap Invoice Tambang and Selesai Ditagih. Counts may overlap where explicitly labeled. Use the same selectors as the queues. “Selesai Ditagih” says nothing about payment. Show selected trip count, tonnage and relevant nominal amount in a sticky bottom bar.

## 4. Zustand design

Use one authoritative store with slices or extend existing slices. Keep pure domain helpers separate from React and rendering. Suggested boundaries are `domain/do`, `domain/eligibility`, `domain/invoices`, `domain/format`, `store/operasional`, `components/do-grid` and `pdf/{shared,mitra,tambang,lampiran}`.

```ts
type ID = string;
type LocalDate = string; // validated YYYY-MM-DD
type Trip = {
  id: ID;
  noDO: string;
  mitraId: ID;
  vehicleId: ID;
  driverId: ID;
  tanggalMuat: LocalDate;
  tanggalBongkar: LocalDate;
  tambangId: ID; // determines the one allowed lokasi muat
  bongkarId: ID;
  nettoKg: number; // 14110 kg = 14,110 ton
  amprahPerTon: number; // integer Rp
  pijakGas: number; // integer Rp per trip
  hargaSatuan: number; // customer Rp per ton
  uangJalan: number; // customer Rp per trip
  dpSewa: number; // integer Rp per trip, default 0
  status: "DRAFT" | "VERIFIED";
  archived?: boolean;
};
type Period = { from: LocalDate; to: LocalDate };
type Rekening = { bank: string; nomorRekening: string; atasNama: string };
type InvoiceKind = "MITRA" | "TAMBANG";
```

Use a separate incomplete edit buffer for blank grid rows. Never represent missing user input as zero. Each PT has one unique loading code. Choosing `AJC` resolves its PT and vice versa. Store destinations with canonical IDs, short grid codes and full invoice labels such as `CMK` → `CMK/NIASO`. Store plates and names as display values with stable IDs.

- **Draft invoices** hold ID, kind, party ID, invoice number, invoice date, period, selected DO IDs and metadata. A Mitra draft carries editable account details. A Tambang draft carries PO Ref, tax and DP settings. Drafts do not reserve DOs. Reconcile stale selections visibly before issue.
- **Issued invoices** persist immutable snapshots of header, issuer and recipient details, party names, period, dates, invoice number, bank details, all resolved row labels, source DO IDs, quantities, category, both sets of rates, amounts, group ordering, totals, tax, DP, signatory text, template version and issue timestamp. Each Tambang row retains its source Mitra invoice ID. Never generate a historical PDF from mutable master records.
- Derive `issuedMitraByDoId` and `issuedTambangByDoId` from issued invoices. Avoid duplicate writable status flags. Derive visible totals, groups and eligibility through memoized selectors. Keep transient grid selections, dialogs, PDF blobs and object URLs out of persisted state.
- Use Zustand persist with a versioned localStorage key, an explicit hydration state and a migration. Hydrate before rendering data-dependent controls. Seed only an empty demo workspace once. Keep stable ordering and IDs across reloads. Handle storage failures visibly and never claim durable saving after a failed write. A separate **Mode Demo** dataset with confirmed `Reset Demo` must never erase existing user data. Do not store real credentials or actual transfer details in fixtures.
- Validate and apply each issuance in a single synchronous store action using current state. Reject empty selections, repeated IDs, stale rows, conflicting numbers, mismatched parties, missing rates and duplicate links. Disable double submission. Use one active editing tab for the presentation. Browser storage cannot guarantee uniqueness across devices or concurrent editors.
- Suggested actions include `saveRows`, `verifySelected`, `returnToDraft`, `saveInvoiceDraft`, `issueMitra`, `issueTambang`, `openIssued` and `resetDemo`. Do not issue from a useEffect or PDF callback.

## 5. Delivery Order spreadsheet

### Grid behavior

Use Glide Data Grid as the primary editor. Load it under a client boundary with SSR disabled where required. Import its stylesheet once, ensure a single editor portal if the installed version requires it, give the container a measured height and test overlays inside the actual shell. Resolve clicks and edits through stable row IDs even after filtering or sorting.

| Columns in working order                                | Behavior                                                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Selection, No., No. DO                                  | Freeze identifiers. No. is a display sequence. No. DO is an editable text cell, never generated.                          |
| No. Polisi, Supir, Mitra                                | Searchable selection or editable overlay. Vehicle may suggest a driver and partner. Allow correction before verification. |
| Tgl Muat, Tgl Bongkar                                   | Local dates. Reject invalid dates and unloading before loading.                                                           |
| Muat, Bongkar                                           | Loading code tied to PT, destination chosen from master records.                                                          |
| Netto Tonase, Kategori                                  | Decimal input to three places, live read-only category.                                                                   |
| Amprah Mobil, Total Amprah, Pijak Gas, Total Pembayaran | Editable rates in draft, computed amounts read-only.                                                                      |
| Harga Satuan Tambang, Uang Jalan Tambang, DP Sewa       | Separate customer fields. Provide a column preset to expose them without losing the current row.                          |
| Verifikasi, Invoice Mitra, Invoice Tambang              | Read-only text status and clickable issued references.                                                                    |

- Provide `Tambah Baris`, `Simpan Draft`, `Verifikasi Terpilih`, keyboard Tab/Enter, rectangular paste from Excel, multi-row selection and clear cell-level validation. Keep the grid scrollable without moving page controls. Offer a compact form editor for narrow screens or complex fields.
- Normalize the duplicate key with trim and uppercase. Preserve punctuation, internal characters and leading zeros. `004219` and `4219` remain distinct. Exclude the current row on edit. Compare the final proposed batch to the full store and itself, including rows hidden by filters. Reject a conflicting paste atomically and keep staged values for correction. Never silently drop rows or overwrite another trip.
- For duplicates show `Nomor DO sudah terdaftar` with conflicting DO, mitra, plate, unloading date and `Lihat DO`. For a duplicate within the paste, identify both row numbers. Keep an operator’s work intact when validation fails.
- Verify only complete rows with positive tonnage, valid parties/dates, positive per-ton rates and explicit nonnegative fixed charges. Explicit zero fixed charges are allowed. Once verified, return to draft for edits only if no issued link exists. After Mitra issuance lock the entire row for this demo. Do not implement silent cancellation, deletion or retroactive repricing.
- Tariff presets may suggest values using loading point, destination, category and date. A preset must never replace an explicit override silently. If no single match exists, allow manual entry. The same category can have several rates. Changing tonnage must recalculate category and derived amounts immediately and flag any now-inapplicable preset.

### Quantities and money

Enter tons as `14,110` or `14.110` meaning 14 tonnes and 110 kg. Parse as decimal strings with up to three fractional digits, then store integer kg. Never interpret the tonnage separator as thousands. Reject ambiguous mixed input and precision beyond three decimals. For money accept whole Rp and validated Indonesian thousands grouping. Display `14,110` and `Rp5.607.820`. Keep account numbers and DO numbers as text. Compare ISO business dates as local calendar dates without timezone shifts.

| Netto kg         | Kategori printed |
| ---------------- | ---------------- |
| 1–11,999         | < 12 TON         |
| 12,000–12,999    | ≥ 12 - < 13 TON  |
| 13,000–14,999    | ≥ 13 - < 15 TON  |
| 15,000 and above | ≥ 15 TON         |

The last band is a provisional demo fallback. Allow a manual tariff there. The scanned Mitra sheet does not establish a rate for that band.

```ts
// Nonnegative values only. Check safe integer bounds before multiplying.
const rpForKg = (kg: number, perTon: number) =>
  Math.floor((kg * perTon + 500) / 1000);
const totalAmprah = rpForKg(row.nettoKg, row.amprahPerTon);
const totalPembayaran = totalAmprah + row.pijakGas;
```

Sum rounded Mitra line amounts. For Tambang round once per group. Use exact integer arithmetic or local BigInt intermediates if necessary. Do not persist BigInt. Reuse the same functions for grid, preview, PDF and tests.

## 6. Issuance workflow

### Mitra

1. Select an inclusive unloading period. Group verified, unarchived DOs without an issued Mitra link by mitra. Show partner, DO count, tonnage, Total Amprah, Pijak Gas and Total Pembayaran.
2. `Buat Invoice` selects all eligible trips for that partner by default. Show the detailed printable columns, allow deselection and update totals immediately. Do not split the partner by PT.
3. Enter editable invoice number and invoice date. Under **KETERANGAN**, enter Bank, Nomor Rekening and Atas Nama manually. Keep them blank on new invoices. Allow incomplete saved drafts. Require all three before issue for this demo.
4. `Simpan Draft`, `Pratinjau` and `Terbitkan Invoice Mitra` are distinct actions. Confirm the count and total before issuing. After success show `Cetak`, `Unduh PDF` and `Lanjut ke Invoice Tambang` with the same period. If several PTs are involved, show their separate eligible counts.

### Tambang

1. Start with every verified trip in the period that has no issued Tambang link. Partition into `Siap Ditagih` and `Menunggu Invoice Mitra`. The latter are visible but unselectable with a link to the relevant partner queue. An eligible subset can proceed while unrelated DOs wait.
2. Select one PT and derive its read-only loading code. Never inherit a Mitra-only filter. Validate every selected row against its own issued Mitra linkage and PT. Group eligible rows across all partners. Show expandable groups, source DOs, Mitra invoice references, plate, tonnage and values.
3. Sort by descending Uang Jalan, then descending Harga Satuan, then configured destination order KBD, ATIONG/TEAP, CMK/NIASO, then other destinations alphabetically. Use stable tie-breakers. Assign A, B, C … Z, AA etc. Sort rows within groups by unloading date and stable entry sequence. Generate the invoice and appendix from this **same ordered group array**.
4. Enter invoice number, invoice date and PO Ref. Show taxable base, PPh 23 percentage and DP Sewa Truk. The reference example uses 2% of subtotal. Treat that as an editable demo assumption, with DP deducted after withholding. Store DP once per trip and sum it once. Reject a negative final invoice.
5. Review `Ringkasan` and `Lampiran`, preview the combined PDF and confirm `Terbitkan Invoice Tambang`. On issue recheck the full selection in the store. A stale draft containing any invalid DO must fail with the conflicting numbers and a refresh action. Never silently issue a smaller invoice.

```text
groupKg       = sum(nettoKg)
unitCount     = number of included DOs, including repeat plates
angkut        = rpForKg(groupKg, hargaSatuan)
jalan         = unitCount × uangJalan
groupSubtotal = angkut + jalan
subtotal      = sum(groupSubtotal)
pph23         = roundHalfUp(subtotal × taxBasisPoints / 10000)
afterTax      = subtotal − pph23
dpSewaTruk    = sum(dpSewa across selected DOs)
totalTagihan  = afterTax − dpSewaTruk
```

Treat one DO as one trip for the demo. Never count distinct plates or substitute Pijak Gas for Uang Jalan. Withholding and DP are customer-side display assumptions from the example. Do not post journals.

### Shared document lifecycle

Use separate suggested invoice sequences with editable numbers, unique within document type across drafts and issued records. Never auto-number DOs. History shows number, date, counterparty, period, DO count, tonnage, nominal and status. Support reopening drafts, viewing issued details, print and repeat download. Reprinting never consumes another number or changes a link. Use `DRAFT` visibly on unissued previews. Mark seeded output discreetly `SIMULASI`. Do not mark authentic issued records as paid.

## 7. Print engine and Invoice Mitra

Build print templates with jsPDF and jspdf-autotable. Use a shared typed document model and one PDF builder per invoice type. Generate a PDF Blob for preview, print and download from the same data. Use a browser PDF viewer in a dialog or new tab, provide a download fallback for blocked popups and revoke stale object URLs after use. Print only the document. Never print the application shell, a screenshot of Glide or rasterized HTML.

Use millimetres, white paper, black text, thin black rules, aligned numerical columns and restrained gray shading. Use a locally available embedded font supporting ≥ and Indonesian text, or a tested ASCII equivalent such as >= if the glyph is unavailable. Keep text selectable. Use safe filenames such as `Mitra-Hendro-172.pdf` and `Tambang-AJC-073.pdf`. Keep bank and account data out of filenames.

### Landscape A4, 297 × 210 mm

- Start with 10 mm margins. Center bold uppercase **INVOICE HAULING BATUBARA MITRA {NAMA MITRA}**. Upper left stack `Tanggal`, `Invoice`, `Kepada  PT. Ombur Jadesi Sejahtera`. Reserve room for full dates and document numbers. Partner is the subject of the title. OJS is the recipient on this sheet.
- Follow the sample’s full-width, thin-bordered two-level grid. Use bold centered headers and compact 7–8 pt body text. Use a light neutral header, no dashboard colors. Recommended starting widths below total 277 mm. Adjust in the rendered PDF if necessary.

| #   | Top header         | Second header | Width mm |
| --- | ------------------ | ------------- | -------: |
| 1   | No                 | rowspan 2     |        8 |
| 2   | Nomor DO           | rowspan 2     |       17 |
| 3   | No Polisi          | rowspan 2     |       23 |
| 4   | SUPIR              | rowspan 2     |       24 |
| 5   | Tanggal spanning 2 | Muat          |       15 |
| 6   | same               | Bongkar       |       15 |
| 7   | LOKASI spanning 2  | Muat          |       13 |
| 8   | same               | Bongkar       |       18 |
| 9   | Netto Tonase       | rowspan 2     |       20 |
| 10  | Kategori           | rowspan 2     |       29 |
| 11  | Amprah Mobil       | rowspan 2     |       23 |
| 12  | Total Amprah       | rowspan 2     |       25 |
| 13  | Pijak Gas          | rowspan 2     |       20 |
| 14  | Total Pembayaran   | rowspan 2     |       27 |

- Print one row per trip with sequential row number, original DO text, plate, driver, short dates, short location codes, tonnage, category and four monetary fields. Keep currency digits together and right aligned. Wrap names if necessary. Never clip identifiers or render scientific notation.
- Final bold totals under Netto Tonase, Total Amprah, Pijak Gas and Total Pembayaran only. No summation of the per-ton rate. Under the table add a clearly labeled **KETERANGAN** block with Bank, Nomor Rekening and Atas Nama. This is the requested addition to the scanned layout.
- Target 30 standard rows plus totals and bank block on one sheet using roughly 4 mm body rows. Repeat the two-row header on overflow pages. Continue sequence numbers, print grand totals once, and keep the bank block together with totals. Measure before placing the final block.

## 8. Invoice Tambang and Lampiran

### Customer invoice • A4 portrait, 210 × 297 mm

Use approximately 15 mm left/right margins. Recreate the visual hierarchy of page 1. Keep the six-group sample on one summary page.

1. **Top left** — OJS logo if an approved asset exists, PT OMBUR JADESI SEJAHTERA and compact address/contact block. Use a text letterhead when assets are absent. **Top right** — outlined rectangular INVOICE title, then Tanggal, No. Invoice and PO Ref. **Below left** — Kepada, PT name and multiline billing address. Keep issuer and recipient distinct.
2. **Body** — six columns `No | Keterangan | Tonase | Harga Satuan | DP Sewa | Jumlah`. Suggested widths in mm are 7, 80, 21, 25, 20 and 27. Use continuous vertical lines, boxed header, subtle alternating shading and limited internal horizontal lines. Repeat this block for every group:

| No  | Keterangan                              | Tonase |  Harga Satuan | DP Sewa |          Jumlah |
| --- | --------------------------------------- | -----: | ------------: | ------: | --------------: |
| A   | **DO KBD (2 Unit) harga 300 + 714.300** |        |               |         |                 |
|     | Total Tonase (Rincian Terlampir)        | 25,590 |     Rp300.000 |         |     Rp7.677.000 |
|     | Uang Jalan                              |      2 |     Rp714.300 |         |     Rp1.428.600 |
|     |                                         |        | **Sub Total** |         | **Rp9.105.600** |

Use the scan's short heading rate only for exact multiples of 1,000. Keep the full Rp amount in the actual rate cell. If group DP exists, show it once in its DP column without deducting twice. Print **Total Tonase** at the bottom of the body.

3. **Right-aligned totals** — SUBTOTAL, Pajak PPh.23 (2% or configured rate), Subtotal Setelah Potong Pajak, DP Sewa Truk and bold TOTAL. Match the bordered amount cells. Use a dash for zero DP. Print a boxed Indonesian **Terbilang** derived from the final total, followed by the issuer's bank line and a right-aligned `Hormat Kami`, OJS name, blank signature space, signatory name and position. OJS bank data comes from issuer settings, never the Mitra account. Use clearly fictional demo details for unknown fields.
4. Reserve space for the totals and signature. Measure group blocks and break before a block when needed. Additional summary pages may repeat the compact header. Begin Lampiran on a fresh page after the final summary. A long value or company name must wrap without overlapping the table.

### Lampiran • same PDF, portrait

- Print `Lampiran 1 - Invoice {nomor}` and a table `No | Keterangan | No DO | Tonase | DP Sewa`. Suggested widths are 9, 99, 25, 22 and 25 mm. Repeat the column header on each continuation page.
- Group heading uses the exact same letter, destination, count and rate text as the summary. Restart detail numbering at 1 for each new group. Each detail row shows `Pembayaran SPB No. {noDO} - No.Pol. {plate}`, separate No DO text, precise tonnage and optional DP. Use the actual SPB field if already available. Otherwise use the DO number as in the sample.
- Keep group headings with the first row and avoid orphaned subtotals. Long groups may continue across pages with the same letter and uninterrupted row numbering. Print each group's bold tonnage subtotal once. Final total tonnage and signature area appear once after the last group.
- Target the example’s **three pages total** for 53 normal rows. The first attachment page contains A, B and the first 19 rows of C. The second continues C through row 34, then D, E, F and grand total. Match this density using measured row heights and safe page breaks. Avoid hardcoding row counts for arbitrary data.
- Validate set equality between selected DO IDs and printed detail IDs, exact equality of every summary and attachment group weight, and equal grand weights before exporting. If a check fails, block export and show a clear reconciliation error.

## 9. Deterministic test data

Provide isolated, resettable demo scenarios. Use fictional plates, drivers and account data where exact details are unclear. Do not claim generated rows are original records. Calculate all amounts with the production selectors. Expected figures below are assertions, never constants in the rendering code.

### A. Live presentation • mixed partners and loading points

Use unloading dates 17–18 October 2026 and loading dates no later than unloading. Default the demo range to both days. Seed these as verified, unissued DOs. PT AJC is PT Anugerah Jambi Coalindo. Use an explicitly simulated second customer for SAS. Have a second set of blank rows ready for manual entry.

| No DO  | Mitra  | Muat | Bongkar |    kg | Amprah | Pijak Gas | Harga Satuan | Uang Jalan |
| ------ | ------ | ---- | ------- | ----: | -----: | --------: | -----------: | ---------: |
| 004219 | Hendro | AJC  | KBD     | 12450 | 362000 |    500000 |       300000 |     714300 |
| 004220 | Riko   | AJC  | KBD     | 13140 | 362000 |    500000 |       300000 |     714300 |
| 004221 | Hendro | AJC  | KBD     | 15040 | 362000 |    500000 |       300000 |     510500 |
| 004222 | Hendro | SAS  | CMK     | 13640 | 321000 |    700000 |       300000 |     714300 |
| 004223 | Riko   | AJC  | CMK     | 13750 | 362000 |    500000 |       300000 |     714300 |
| 004224 | Riko   | AJC  | KBD     | 13000 | 362000 |    500000 |       310000 |     714300 |

Initially zero are Tambang-ready. After issuing Hendro, AJC has two eligible DOs and SAS has one. After both partners issue, AJC has five trips in four groups totaling **67,380 ton**. KBD at 300000 + 714300 combines two partners into one group. The KBD row at 310000 and the one at 510500 each remain separate. Use a repeated plate for two trips. The SAS row must never appear in the AJC PDF.

### B. Mitra print regression • 30 rows

Use these integer kg values in order, one per trip. One-based indices 2, 3, 19, 20, 23 use Rp321.000 per ton. Indices 18, 21, 22 use Rp320.000. These eight rows receive Rp700.000 Pijak Gas each. All other rows use Rp362.000 per ton and Rp500.000 Pijak Gas. These rates reproduce the example, not a universal tariff schedule.

```json
[
  14110, 13190, 13640, 13810, 14110, 14630, 13420, 13350, 13750, 13870, 13190,
  12970, 11220, 10530, 10720, 11780, 11040, 12640, 13010, 13620, 12530, 12850,
  13060, 13490, 14630, 14320, 12330, 13740, 13050, 13630
]
```

Expected first row Rp5.107.820 + Rp500.000 = **Rp5.607.820**. Expected footer **392,230 ton**, **Rp137.663.100** Total Amprah, **Rp16.600.000** Pijak Gas and **Rp154.263.100** Total Pembayaran. Use Hendro and invoice 172 for visual comparison.

### C. Tambang print regression • 53 trips

Create 53 individual AJC DOs with unique text numbers. For A use 111623 and 111620 with 12,450 and 13,140 kg respectively. For E use 13,670 kg. For D use 15,040 kg. For F use 14,160 and 12,720 kg. For B and C generate balanced integer kg rows with `floor(groupKg / count)` plus one extra kg for the first `groupKg % count` rows. Split the trips across two partners. Use the same valid Mitra issue action to prepare the scenario before building the Tambang draft. Use PO Ref `Tambang` and 0 DP.

| Letter | Lokasi Bongkar | Trips |     kg | Rp/ton | Rp/trip | Expected subtotal Rp |
| ------ | -------------- | ----: | -----: | -----: | ------: | -------------------: |
| A      | KBD            |     2 |  25590 | 300000 |  714300 |              9105600 |
| B      | ATIONG/TEAP    |    13 | 176590 | 300000 |  714300 |             62262900 |
| C      | CMK/NIASO      |    34 | 437100 | 300000 |  714300 |            155416200 |
| D      | KBD            |     1 |  15040 | 300000 |  510500 |              5022500 |
| E      | ATIONG/TEAP    |     1 |  13670 | 300000 |  510500 |              4611500 |
| F      | CMK/NIASO      |     2 |  26880 | 300000 |  510500 |              9085000 |

Expected **694,870 ton**, transport Rp208.461.000, Uang Jalan Rp37.042.700, subtotal Rp245.503.700, PPh 23 Rp4.910.074 and final **Rp240.593.626**. Terbilang should read “Dua Ratus Empat Puluh Juta Lima Ratus Sembilan Puluh Tiga Ribu Enam Ratus Dua Puluh Enam Rupiah”.

## 10. Acceptance checklist

Automate pure logic using existing tooling where practical. Exercise interaction, hydration and print output in a browser. Report each ID as passed, failed or unverified with evidence.

| ID       | Pass condition                                                                                                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-01    | Operasional is the primary workspace. Accounting has its own route. Switching modules, back navigation and hard reload preserve data.                                                           |
| UI-02    | At 1366×768 and 1920×1080, the grid, status, filters, overlays and primary actions remain usable. Long tables scroll inside the work area.                                                      |
| GRID-01  | Enter, edit, paste and verify several rows. Test Tab, Enter, filtering, sorting, lookups and row identity. No hydration or portal errors.                                                       |
| GRID-02  | `004219` remains text through entry, reload and PDF. Reject duplicates across partners, PTs, hidden rows, date ranges and a single paste. Editing the same row does not conflict with itself.   |
| GRID-03  | Invalid dates, incomplete rows, ambiguous numbers and zero tonnage cannot verify. Test 11.999, 12.000, 12.999, 13.000, 14.999 and 15.000 tons. Confirm live recalculation.                      |
| FLOW-01  | Test dates just outside and exactly on each boundary. Changing Tanggal Muat or invoice date alone never changes period membership.                                                              |
| FLOW-02  | Only verified rows enter Mitra. New invoice bank fields are manual and preserve leading zeros. Draft and preview do not release eligible rows to Tambang.                                       |
| FLOW-03  | Confirm scenario A at all three stages. Unpaid issued Mitra qualifies. Missing Mitra links block even a direct store action and stale drafts.                                                   |
| FLOW-04  | Mixed PT or mixed Mitra selections on the wrong document type fail. Different fixed charges and different per-ton rates split groups independently. Repeated plates count as trips.             |
| FLOW-05  | Double-click, reprint and stale draft cannot duplicate an issuance. Already used DOs are excluded only for the appropriate side.                                                                |
| FLOW-06  | Issued records cannot be edited via grid or bulk paste. Master data changes and reload do not change historic party names, bank details, rates or values.                                       |
| PDF-01   | Scenario B prints one readable landscape sheet with all 14 columns, grouped headers, correct totals and bank details. Oversized batches paginate without clipped rows.                          |
| PDF-02   | Scenario C produces the portrait summary plus two lampiran pages with matching letters, all 53 detail rows exactly once and all six subtotals.                                                  |
| PDF-03   | Test a single trip, a very long name, a 100+ trip group and multiple summary pages. No blank trailing page, broken currency, clipped identifiers, orphan group titles or overlapping signature. |
| PDF-04   | Change DP to Rp100.000 on one trip in a fresh scenario C draft. Final becomes Rp240.493.626 with updated terbilang. Reconcile preview, downloaded file and print dialog.                        |
| STATE-01 | Hydration, persistence, version migration, demo reset and simulated storage failure preserve the existing workspace. No operational data API calls.                                             |
| BUILD-01 | Run available type check, lint, tests and production build. Record commands, results and pre-existing issues separately.                                                                        |

## 11. Five-minute presentation and delivery

1. Open scenario A. Show `004219` keeps its zeros. Try entering it again, show the duplicate warning and discard only the staged duplicate.
2. Create another DO for SAS so the AJC example stays unchanged. Type 14,110 ton, Amprah 362000 and Pijak Gas 500000. Show the calculated Rp5.607.820 and verify it.
3. Open Tambang first to show the pending gate. Return to Mitra, choose Hendro, enter fictional bank details, preview, issue and print. Issue Riko next.
4. Select AJC. Expand KBD and show two partners together, separated only where rates differ. Confirm SAS is excluded. Issue and open the combined invoice and lampiran.
5. Click an issued reference in the DO grid. Refresh and reprint from history. Keep the separate 53-trip example ready to demonstrate multi-page output.

**OpenCode completion report** — List changed files and routes, how to start and reset the demo, test results by ID and any unverified PDF pages. Generate both sample PDFs locally and open every page at print size. Compare to the supplied PDFs if accessible. Disclose missing brand assets, placeholder fields and any remaining visual differences. Preserve the frontend-only scope and explicitly report that this prototype provides no cross-device synchronization or production locking.

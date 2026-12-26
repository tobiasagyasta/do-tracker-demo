"use client";

import DataEditor, { CompactSelection, GridCellKind, type DataEditorRef, type GridSelection } from "@glideapps/glide-data-grid";
import { Copy, Plus, Sheet, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type {
  FormState, TransactionErrors, TransactionField, TransactionRow,
} from "./delivery-order-create-form-store";

const columns: { id: TransactionField; title: string; width: number }[] = [
  { id: "transactionNumber", title: "No SPB *", width: 146 },
  { id: "truckPlate", title: "No Polisi *", width: 130 },
  { id: "driverName", title: "Supir *", width: 160 },
  { id: "loadingDate", title: "Tgl Muat *", width: 130 },
  { id: "unloadingDate", title: "Tgl Bongkar", width: 130 },
  { id: "tonnage", title: "Tonase *", width: 105 },
  { id: "loadingLocation", title: "Lokasi Muat", width: 165 },
  { id: "unloadingLocation", title: "Lokasi Bongkar", width: 165 },
  { id: "category", title: "Kategori", width: 130 },
  { id: "salesRatePerTon", title: "Tarif Jual / Ton *", width: 150 },
  { id: "roadMoney", title: "Uang Jalan", width: 130 },
  { id: "partnerRatePerTon", title: "Tarif Mitra / Ton", width: 150 },
  { id: "gasMoney", title: "Uang Gas", width: 130 },
];

function normalize(field: TransactionField, raw: string) {
  const value = raw.trim();
  if (field === "truckPlate") return value.toUpperCase();
  if (field === "loadingDate" || field === "unloadingDate") {
    const parts = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
    if (parts) return `${parts[3]}-${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}`;
  }
  return value;
}

interface Props {
  form: FormState;
  rows: TransactionRow[];
  errors: TransactionErrors;
  createRow: () => TransactionRow;
  onChange: (rows: TransactionRow[]) => void;
  onDuplicateRow: (row: TransactionRow) => void;
  onRemoveRow: (row: TransactionRow) => void;
}

export default function TransactionGrid({
  form, rows, errors, createRow, onChange, onDuplicateRow, onRemoveRow,
}: Props) {
  const grid = useRef<DataEditorRef>(null);
  const [selection, setSelection] = useState<GridSelection>({
    columns: CompactSelection.empty(), rows: CompactSelection.empty(),
  });
  const active = selection.current?.cell[1] ?? 0;
  const [warning, setWarning] = useState("");
  const selected = rows[active];

  function apply(edits: [number, number, string][]) {
    const next = rows.slice();
    setWarning("");
    for (const [col, index, raw] of edits) {
      const field = columns[col].id;
      const value = normalize(field, raw);
      if (!value && !next[index]) continue;
      while (next.length <= index) next.push(createRow());
      next[index] = { ...next[index], [field]: value };
    }
    onChange(next);
  }

  function append(duplicate: boolean) {
    if (duplicate && selected) onDuplicateRow(selected);
    else onChange([...rows, createRow()]);
    requestAnimationFrame(() => grid.current?.scrollTo(0, rows.length));
  }

  return (
    <section id="transaction-grid" tabIndex={-1} className="scroll-mt-24 overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <h3 className="flex items-center gap-2 font-semibold">
          <Sheet className="size-5 text-primary" /> Transaksi Angkutan
          <span className="rounded bg-accent px-2 py-1 text-xs text-primary">{rows.length} baris</span>
        </h3>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={!selected} onClick={() => append(true)}>
            <Copy /> Duplikat
          </Button>
          <Button size="sm" variant="outline" disabled={!selected || rows.length === 1} onClick={() => onRemoveRow(selected)}>
            <Trash2 /> Hapus
          </Button>
          <Button size="sm" onClick={() => append(false)}><Plus /> Tambah Baris</Button>
        </div>
      </div>
      <p className="px-4 pb-3 text-xs leading-5 text-muted-foreground">
        Pilih sel lalu tempel dari Excel (Ctrl+V) tanpa judul kolom. Tanggal: DD/MM/YYYY atau YYYY-MM-DD. Angka tanpa pemisah ribuan. * Wajib diisi.
      </p>
      {warning && <p role="alert" className="px-4 pb-3 text-sm text-destructive">{warning}</p>}
      <DataEditor
        ref={grid}
        width="100%"
        height={354}
        columns={columns}
        rows={Math.max(8, rows.length + 1)}
        rowMarkers="number"
        rowSelect="none"
        rowHeight={36}
        headerHeight={40}
        getCellsForSelection
        fillHandle
        theme={{
          accentColor: "#087564", accentLight: "#dcf6ec", bgHeader: "#eaf1f5",
          textHeader: "#25465a", borderColor: "#dbe4ea", textDark: "#172f40",
          fontFamily: "Inter, sans-serif", headerFontStyle: "600 13px", baseFontStyle: "13px",
        }}
        gridSelection={selection}
        onGridSelectionChange={setSelection}
        getCellContent={([col, index]) => {
          const row = rows[index];
          const field = columns[col].id;
          const data = row?.[field] ?? "";
          const fallback = field === "loadingLocation" ? form.originMine :
            field === "unloadingLocation" ? form.destinationPort : "";
          const override = field in form && data && data !== form[field as keyof FormState];
          return {
            kind: GridCellKind.Text, allowOverlay: true, data,
            displayData: data || (row ? fallback : ""),
            contentAlign: field === "tonnage" || field in form ? "right" : "left",
            themeOverride: row && errors[row.clientId]?.[field]
              ? { bgCell: "#ffe4e6", textDark: "#be123c" }
              : override ? { bgCell: "#e1f8ef" }
              : !data ? { textDark: "#748798" } : undefined,
          };
        }}
        onCellsEdited={edits => {
          apply(edits.map(({ location: [x, y], value }) =>
            [x, y, value.kind === GridCellKind.Text ? value.data : ""]));
          return true;
        }}
        onPaste={([x, y], values) => {
          if (values.some(line => x + line.length > columns.length)) {
            setWarning("Kolom tidak cukup. Pilih sel lebih ke kiri atau kurangi kolom di Excel.");
            return false;
          }
          apply(values.flatMap((line, i) => line.map((value, j): [number, number, string] =>
            [x + j, y + i, value])));
          return false;
        }}
      />
      <div className="flex flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        <span>Baris aktif: {active + 1}</span>
        <span>Hijau: tarif khusus · Merah: periksa data</span>
      </div>
    </section>
  );
}

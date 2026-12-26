"use client";
import DataEditor, {
  CompactSelection,
  GridCellKind,
  type GridSelection,
  type DataEditorRef,
} from "@glideapps/glide-data-grid";
import { useRef, useState } from "react";
import { CheckCheck, Eye, Plus, Save, SquarePen, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOps } from "./store";
import { provideLookup } from "./lookup-editor";
import { provideDate } from "./date-editor";
import {
  encodeEvidence,
  MAX_IMAGE_FILES,
  MAX_WORKSPACE_BYTES,
} from "./evidence";
import {
  amounts,
  blank,
  category,
  fields,
  input,
  kgInput,
  key,
  links,
  masters,
  parse,
  rp,
  saveRows,
  status,
  ton,
  within,
  type Data,
  type EvidenceImage,
  type Field,
  type Input,
  type Master,
  type Trip,
} from "./domain";

const labels = {
  ...fields,
  images: "Bukti DO",
  band: "Kategori",
  base: "Total Amprah",
  pay: "Total Pembayaran",
  verified: "Verifikasi",
  partnerRef: "Invoice Mitra",
  mineRef: "Invoice Tambang",
};
type Column = keyof typeof labels;
const presets: Record<string, Column[]> = {
  Semua: [
    "no",
    "plate",
    "driver",
    "mitra",
    "load",
    "unload",
    "mine",
    "dest",
    "kg",
    "images",
    "band",
    "amp",
    "base",
    "gas",
    "pay",
    "rate",
    "road",
    "dp",
    "verified",
    "partnerRef",
    "mineRef",
  ],
  Tambang: [
    "no",
    "mine",
    "dest",
    "kg",
    "images",
    "rate",
    "road",
    "dp",
    "mitra",
    "partnerRef",
    "mineRef",
    "verified",
  ],
  Status: [
    "no",
    "verified",
    "partnerRef",
    "mineRef",
    "mitra",
    "mine",
    "dest",
    "plate",
    "kg",
    "images",
    "pay",
  ],
  Excel: Object.keys(fields) as Field[],
};
const empty = (): GridSelection => ({
  rows: CompactSelection.empty(),
  columns: CompactSelection.empty(),
});
const badges = [
  "Draft DO",
  "Siap Invoice Mitra",
  "Menunggu Mitra",
  "Siap Invoice Tambang",
  "Selesai Ditagih",
];
const colors = ["#94a3b8", "#148271", "#da932c", "#177ca0", "#304b65"];
const editable = (k: Column): k is Field => k in fields;
const fresh = (d: Data) => ({
  ...blank(),
  load: d.period.from,
  unload: d.period.to,
});
type BufferRows = Record<string, Input>;
export default function Grid({ d, q }: { d: Data; q: string }) {
  const router = useRouter(),
    update = useOps((s) => s.update),
    ref = useRef<DataEditorRef>(null);
  const [edits, stage] = useState<BufferRows>({}),
    [filter, setFilter] = useState(-1),
    [mitra, partner] = useState(""),
    [mine, pt] = useState(""),
    [preset, columns] = useState("Semua"),
    [form, open] = useState(""),
    [warning, warn] = useState(""),
    [selection, select] = useState(empty),
    [sort, order] = useState<{ k: Column; dir: number }>(),
    [review, validate] = useState<string[]>([]);
  const [applied, mark] = useState<Record<string, string>>({});
  const [pendingImages, setPendingImages] = useState<
    Record<string, EvidenceImage[]>
  >({});
  const [imageRow, setImageRow] = useState("");
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const l = links(d),
    byId = new Map(d.trips.map((r) => [r.id, r]));
  const period = d.trips.filter(
    (t) => within(t, d.period) || (!t.unload && !t.archived),
  );
  const states = [0, 1, 1, 2, 3];
  const drafting = filter === 0;
  const canRevert = filter === 1;
  const filtered = period.filter(
    (t) =>
      (!mitra || mitra === t.mitra) &&
      (!mine || mine === t.mine) &&
      key(Object.values(input(t, d.catalog)).join(" ")).includes(key(q)),
  );
  const cols = presets[preset];
  function content(t: Trip, v: Input, k: Column) {
    if (editable(k)) return v[k];
    if (k === "images") {
      const n = evidenceFor(t.id).length;
      return n ? `${n} foto · Lihat` : drafting ? "＋ Unggah foto" : "—";
    }
    if (k === "band") return t.kg ? category(t.kg) : "";
    if (k === "verified") return t.verified ? "Terverifikasi" : "Draft";
    if (k === "partnerRef")
      return l.mitra.get(t.id)?.number ?? (t.verified ? "Siap" : "—");
    if (k === "mineRef")
      return (
        l.mine.get(t.id)?.number ?? (l.mitra.has(t.id) ? "Siap" : "Menunggu")
      );
    try {
      const n = amounts(t)[k];
      return n === undefined ? "" : rp(n);
    } catch {
      return "";
    }
  }
  if (sort)
    filtered.sort(
      (a, b) =>
        sort.dir *
        content(a, input(a, d.catalog), sort.k).localeCompare(
          content(b, input(b, d.catalog), sort.k),
          "id",
          { numeric: true },
        ),
    );
  const list = filtered.filter(
    (t) => filter < 0 || status(t, l) === states[filter],
  );
  const draftIds = [
    ...filtered.filter((t) => !t.verified).map((t) => t.id),
    ...Object.keys(edits).filter(
      (id) =>
        !filtered.some((t) => t.id === id) &&
        (!id.startsWith("blank-") || byId.has(id)),
    ),
  ];
  for (let i = 0, count = 0; count < 5; i++)
    if (!byId.has(`blank-${i}`)) {
      draftIds.push(`blank-${i}`);
      if (!edits[`blank-${i}`]) count++;
    }
  const ids = drafting ? draftIds : list.map((t) => t.id);
  const values = (id: string) =>
    (drafting ? edits[id] : undefined) ??
    (byId.has(id) ? input(byId.get(id)!, d.catalog) : blank());
  const evidenceFor = (id: string) =>
    pendingImages[id] ?? byId.get(id)?.images ?? [];
  async function addEvidence(files: FileList | null) {
    if (
      !files?.length ||
      !drafting ||
      !imageRow ||
      byId.get(imageRow)?.verified
    )
      return;
    setUploading(true);
    try {
      const current = evidenceFor(imageRow);
      if (current.length + files.length > MAX_IMAGE_FILES)
        throw Error(`Maksimal ${MAX_IMAGE_FILES} foto per DO.`);
      const added = await Promise.all(Array.from(files, encodeEvidence));
      const result = [...current, ...added];
      const change =
        result.reduce((n, img) => n + img.data.length, 0) -
        current.reduce((n, img) => n + img.data.length, 0);
      if (
        JSON.stringify(useOps.getState().sets).length + change * 4 >
        MAX_WORKSPACE_BYTES
      )
        throw Error(
          "Ruang penyimpanan demo hampir penuh. Kurangi foto sebelum menambah lagi.",
        );
      setPendingImages({ ...pendingImages, [imageRow]: result });
      warn("");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setUploading(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }
  const duplicates = new Map<string, string>(),
    seen = new Map<string, string>();
  for (const id of new Set([...byId.keys(), ...Object.keys(edits)])) {
    const no = key(values(id).no);
    if (!no) continue;
    const other = seen.get(no);
    if (other) {
      duplicates.set(id, other);
      duplicates.set(other, id);
    }
    seen.set(no, id);
  }
  const bad = Object.keys(edits).find((id) => duplicates.has(id)),
    conflict = bad ? duplicates.get(bad) : undefined;
  const inspected = ids.map((id) => {
    const v = values(id),
      original = byId.get(id),
      pending = drafting && !!edits[id];
    const { row, errors } = parse(v, d.catalog, id, review.includes(id));
    return {
      v,
      // A verification attempt enables required-field checks, never a row lock.
      t: pending || !original ? { ...row, verified: false } : original,
      errors: drafting && (pending || original) ? errors : {},
      pending,
    };
  });
  const selected = selection.rows
    .toArray()
    .map((i) => ids[i])
    .filter(Boolean);
  const index = selection.current?.cell[1] ?? selection.rows.first() ?? -1;
  function focusCell(id: string, field: Field, startEditing = false) {
    const y = draftIds.indexOf(id);
    if (y < 0) return;
    const layout = cols.includes(field) ? preset : "Semua";
    const x = presets[layout].indexOf(field);
    columns(layout);
    select({
      ...empty(),
      current: {
        cell: [x, y],
        range: { x, y, width: 1, height: 1 },
        rangeStack: [],
      },
    });
    requestAnimationFrame(() => {
      ref.current?.scrollTo(x, y);
      ref.current?.focus();
      // Glide 6 lazy-loads its overlay and has no imperative edit command.
      // Start loading on Add so the operator gets a caret before typing.
      if (startEditing)
        requestAnimationFrame(() => {
          const focused = document.activeElement;
          if (focused?.matches('.ops canvas, .ops [role="gridcell"]'))
            focused.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "Enter",
                code: "Enter",
                bubbles: true,
                cancelable: true,
              }),
            );
        });
    });
  }
  function changePreset(next: string) {
    columns(next);
    if (selection.current) {
      const x = Math.max(
        0,
        presets[next].indexOf(cols[selection.current.cell[0]]),
      );
      select({
        ...selection,
        current: {
          cell: [x, index],
          range: { x, y: index, width: 1, height: 1 },
          rangeStack: [],
        },
      });
    }
    if (index >= 0)
      requestAnimationFrame(() => ref.current?.scrollTo(0, index));
  }
  const target = selected.length ? selected : ids[index] ? [ids[index]] : [];
  const picks = target.map((id) => inspected[ids.indexOf(id)]).filter(Boolean);
  function apply(changes: [number, number, string][]) {
    if (!drafting) return warn("Tabel terkunci. Ubah data di Draft DO.");
    const next = { ...edits },
      extra = new Map<number, string>();
    let blankIndex = Number(ids.at(-1)?.split("-")[1]) + 1;
    for (const [x, y, value] of changes) {
      const k = cols[x];
      if (!k) return warn("Kolom tidak cukup. Gunakan tampilan Excel.");
      while (byId.has(`blank-${blankIndex}`)) blankIndex++;
      const id = ids[y] ?? extra.get(y) ?? `blank-${blankIndex++}`;
      extra.set(y, id);
      if (byId.get(id)?.verified)
        return warn("DO terverifikasi terkunci. Seluruh perubahan dibatalkan.");
      if (!editable(k)) {
        if (value)
          return warn(
            "Kolom hasil terkunci. Gunakan tampilan Excel untuk tempel data.",
          );
        continue;
      }
      const local =
        (k === "load" || k === "unload") &&
        /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value.trim());
      const normalized = local
        ? `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}`
        : value.trim();
      next[id] = {
        ...(next[id] ?? values(id)),
        [k]: k === "kg" ? kgInput(normalized) : normalized,
      };
    }
    stage(next);
    warn("");
  }
  function save(mode: "verify" | "draft" | "unlock") {
    if (mode === "unlock") {
      if (
        !canRevert ||
        !target.length ||
        !picks.every(({ t }) => status(t, l) === 1)
      )
        return;
      if (
        !confirm(
          `Kembalikan ${target.length} DO ke Draft? Verifikasi ulang sebelum membuat Invoice Mitra.`,
        )
      )
        return;
    } else if (!drafting) return;
    try {
      const chosen = mode === "verify" ? target : [];
      const changes =
        mode === "draft"
          ? Object.fromEntries(
              [
                ...new Set([
                  ...Object.keys(edits),
                  ...Object.keys(pendingImages),
                ]),
              ].map((id) => [id, edits[id] ?? values(id)]),
            )
          : Object.fromEntries(
              chosen
                .filter((id) => edits[id] || pendingImages[id])
                .map((id) => [id, edits[id] ?? values(id)]),
            );
      if (mode === "verify") validate(chosen);
      if (bad && mode !== "unlock") {
        if (!form) focusCell(bad, "no");
        return;
      }
      if (!form && mode !== "unlock") {
        for (const id of mode === "verify" ? chosen : Object.keys(changes)) {
          if (byId.get(id)?.verified) continue;
          const { errors } = parse(
            values(id),
            d.catalog,
            id,
            mode === "verify",
          );
          const field = Object.keys(errors)[0] as Field | undefined;
          if (field) {
            focusCell(id, field);
            warn(
              `Baris ${ids.indexOf(id) + 1} · ${fields[field]}: ${errors[field]}`,
            );
            return;
          }
        }
      }
      update((d) => {
        const next = saveRows(
          d,
          changes,
          chosen,
          mode === "unlock" ? target : [],
        );
        next.trips = next.trips.map((t) =>
          pendingImages[t.id] ? { ...t, images: pendingImages[t.id] } : t,
        );
        if (
          JSON.stringify({
            ...useOps.getState().sets,
            [useOps.getState().active]: next,
          }).length > MAX_WORKSPACE_BYTES
        )
          throw Error(
            "Foto melebihi kapasitas penyimpanan demo. Hapus beberapa foto.",
          );
        return next;
      });
      const next = { ...edits };
      Object.keys(changes).forEach((id) => delete next[id]);
      stage(next);
      setPendingImages((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([id]) => !changes[id]),
        ),
      );
      select(empty());
      warn("");
      validate([]);
      open("");
      setImageRow("");
      if (mode === "unlock") setFilter(0);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  function add() {
    const id = draftIds.find((id) => !byId.has(id) && !edits[id])!;
    setFilter(0);
    stage({ ...edits, [id]: fresh(d) });
    focusCell(id, "no", true);
    warn("");
  }
  const row = form ? values(form) : blank(),
    parsed = parse(row, d.catalog, form, true),
    showErrors = review.includes(form),
    readonly = !drafting || !!byId.get(form)?.verified;
  function matchesFor(t: Trip) {
    return d.presets.filter(
      (p) =>
        p.mine === t.mine &&
        p.dest === t.dest &&
        t.kg &&
        p.band === category(t.kg) &&
        p.from <= t.unload &&
        p.to >= t.unload,
    );
  }
  const matches = matchesFor(parsed.row);
  const activeRow = inspected[index];
  const activePreset =
    drafting && activeRow && !activeRow.t.verified
      ? matchesFor(activeRow.t)
      : [];
  function applyPreset(id: string) {
    const row = values(id);
    const [p] = matchesFor(parse(row, d.catalog, id).row);
    if (!drafting || !p || byId.get(id)?.verified) return;
    if (
      [row.amp, row.gas, row.road, row.rate].some(Boolean) &&
      !confirm("Terapkan preset dan ganti keempat tarif?")
    )
      return;
    const { amp, gas, road, rate } = p;
    mark({ ...applied, [id]: p.id });
    stage({ ...edits, [id]: { ...row, amp, gas, road, rate } });
    warn("");
  }
  const stale = inspected.find(
    ({ t, pending }) =>
      pending &&
      applied[t.id] &&
      !matchesFor(t).some((p) => p.id === applied[t.id]),
  );
  function discard(id: string) {
    const next = { ...edits };
    delete next[id];
    stage(next);
    setPendingImages((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)),
    );
    validate(review.filter((r) => r !== id));
    warn("");
    open("");
    select(empty());
  }
  const notice = (
    <>
      {drafting && conflict && bad && (
        <div className="warn bar">
          Nomor DO sudah terdaftar · {values(bad).no} · {values(conflict).mitra}{" "}
          · {values(conflict).plate} · {values(conflict).unload}
          {ids.includes(conflict) &&
            ` · Baris ${ids.indexOf(bad) + 1} dan ${ids.indexOf(conflict) + 1}`}
          {!form && (
            <button onClick={() => focusCell(bad, "no", true)}>
              Perbaiki nomor
            </button>
          )}
          <button onClick={() => open(conflict)}>Lihat DO</button>
          <button onClick={() => discard(bad)}>Buang duplikat</button>
        </div>
      )}
      {stale && (
        <div className="warn">
          DO {stale.v.no}: preset tidak lagi sesuai. Periksa tarif manual.
        </div>
      )}
      {warning && <div className="warn">{warning}</div>}
    </>
  );
  const selKey = JSON.stringify([q, mine, mitra, d.period, sort]);
  const [lastKey, remember] = useState(selKey);
  if (lastKey !== selKey) {
    remember(selKey);
    select(empty());
    warn("");
  }
  return (
    <>
      <div className="stats">
        {badges.map((s, i) => (
          <button
            key={s}
            title={
              i === 1 || i === 2 ? "DO yang sama, dilihat dari dua antrean" : s
            }
            className={filter === i ? "active" : ""}
            aria-pressed={filter === i}
            onClick={() => {
              select(empty());
              warn("");
              setFilter(filter === i ? -1 : i);
            }}
          >
            <span className="dot" style={{ background: colors[i] }} />
            {s}
            <b>
              {period.filter((t) => status(t, l) === states[i]).length +
                (i === 0
                  ? Object.keys(edits).filter((id) => !byId.has(id)).length
                  : 0)}
            </b>
          </button>
        ))}
      </div>
      <section className="panel">
        <div className="actions">
          <select
            aria-label="Filter Mitra"
            value={mitra}
            onChange={(e) => partner(e.target.value)}
          >
            <option value="">Semua Mitra</option>
            {d.catalog.mitra.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter PT"
            value={mine}
            onChange={(e) => pt(e.target.value)}
          >
            <option value="">Semua PT</option>
            {d.catalog.mine.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Kolom"
            value={preset}
            onChange={(e) => changePreset(e.target.value)}
          >
            {Object.keys(presets).map((k) => (
              <option value={k} key={k}>
                Kolom: {k}
              </option>
            ))}
          </select>
          <span className="push" />
          {(drafting || filter === -1) && (
            <button onClick={add}>
              <Plus />
              Tambah Baris
            </button>
          )}
          <button disabled={!ids[index]} onClick={() => open(ids[index])}>
            {drafting ? <SquarePen /> : <Eye />}
            Detail
          </button>
          {drafting && (
            <button
              disabled={
                !Object.keys(edits).length && !Object.keys(pendingImages).length
              }
              onClick={() => save("draft")}
            >
              <Save />
              Simpan Draft{" "}
              {new Set([...Object.keys(edits), ...Object.keys(pendingImages)])
                .size || ""}
            </button>
          )}
          {canRevert && (
            <button
              title="Kembalikan ke draft"
              disabled={
                !picks.length ||
                !picks.every((r) => r.t.verified && !l.mitra.has(r.t.id))
              }
              onClick={() => save("unlock")}
            >
              <Undo2 />
              Kembalikan ke Draft
            </button>
          )}
          {drafting && (
            <button
              className="primary"
              onClick={() =>
                target.length
                  ? save("verify")
                  : warn("Pilih baris draft melalui nomor baris di kiri.")
              }
            >
              <CheckCheck />
              Verifikasi Terpilih
            </button>
          )}
        </div>
        <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
          <div style={{ position: "absolute", inset: 0 }}>
            <DataEditor
              ref={ref}
              width="100%"
              height="100%"
              columns={cols.map((k) => ({
                id: k,
                title:
                  labels[k] +
                  (sort?.k === k ? (sort.dir > 0 ? " ↑" : " ↓") : ""),
                width: Math.max(
                  k === "no"
                    ? 105
                    : k === "band"
                      ? 145
                      : ["dest", "mine"].includes(k)
                        ? 86
                        : 118,
                  labels[k].length * 7 + 35,
                ),
              }))}
              rows={ids.length}
              rowMarkers="both"
              rowSelect="multi"
              rowHeight={34}
              headerHeight={38}
              freezeColumns={1}
              provideEditor={(cell) => provideDate(cell) ?? provideLookup(cell)}
              drawCell={({ ctx, rect, cell }, draw) => {
                draw();
                const calendar = "calendar" in cell && cell.calendar;
                if (!calendar && !("lookup" in cell && cell.lookup)) return;
                const x = rect.x + rect.width - 12,
                  y = rect.y + rect.height / 2;
                ctx.save();
                ctx.strokeStyle = "#508078";
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                if (calendar) {
                  ctx.rect(x - 5, y - 5, 10, 10);
                  ctx.moveTo(x - 5, y - 2);
                  ctx.lineTo(x + 5, y - 2);
                  for (const dx of [-3, 3]) {
                    ctx.moveTo(x + dx, y - 7);
                    ctx.lineTo(x + dx, y - 4);
                  }
                } else {
                  ctx.moveTo(x - 4, y - 2);
                  ctx.lineTo(x, y + 2);
                  ctx.lineTo(x + 4, y - 2);
                }
                ctx.stroke();
                ctx.restore();
              }}
              getCellsForSelection
              gridSelection={selection}
              onGridSelectionChange={select}
              onFinishedEditing={(_, [step]) => {
                if (!drafting || !step || !selection.current) return;
                const [x, y] = selection.current.cell;
                let next = x + step;
                while (cols[next] && !editable(cols[next])) next += step;
                const field = cols[next];
                if (field && editable(field) && next !== x + step)
                  focusCell(ids[y], field);
              }}
              theme={{
                accentColor: "#087664",
                accentLight: "#d9f2ec",
                bgHeader: "#eaf1f5",
                textHeader: "#395369",
                textDark: "#20374b",
                borderColor: "#e0e7ed",
                fontFamily: "Inter,Arial,sans-serif",
                baseFontStyle: "13px",
                headerFontStyle: "600 12px",
              }}
              onHeaderClicked={(i) => {
                if (cols[i])
                  order({
                    k: cols[i],
                    dir: sort?.k === cols[i] ? -sort.dir : 1,
                  });
              }}
              onCellClicked={([x, y]) => {
                const k = cols[x],
                  doc =
                    k === "partnerRef"
                      ? l.mitra.get(ids[y])
                      : k === "mineRef"
                        ? l.mine.get(ids[y])
                        : null;
                if (k === "images" && ids[y]) {
                  setImageRow(ids[y]);
                  warn("");
                } else if (doc)
                  router.push(
                    `/operasional/invoice-${doc.kind === "mitra" ? "mitra" : "tambang"}?doc=${encodeURIComponent(doc.id)}`,
                  );
              }}
              getCellContent={([x, y]) => {
                const { t, v, errors, pending } = inspected[y],
                  k = cols[x],
                  data = content(t, v, k),
                  locked = !drafting || !editable(k) || t.verified;
                const calendar =
                  !locked && (k === "load" || k === "unload")
                    ? {
                        label: labels[k],
                        fallback: k === "load" ? d.period.from : d.period.to,
                        min: k === "unload" ? v.load : "",
                      }
                    : undefined;
                const lookup =
                  !locked && k in masters
                    ? { label: labels[k], options: d.catalog[k as Master] }
                    : undefined;
                const invalid =
                  (drafting && k === "no" && duplicates.has(t.id)) ||
                  (editable(k) && errors[k]);
                const currency = ["amp", "gas", "rate", "road", "dp"].includes(
                  k,
                );
                const displayData =
                  currency && editable(k) && t[k] !== undefined
                    ? rp(Number(t[k]))
                    : k === "kg"
                      ? kgInput(data)
                      : data;
                return {
                  kind: GridCellKind.Text,
                  lookup,
                  calendar,
                  activationBehaviorOverride:
                    lookup || calendar ? "single-click" : undefined,
                  data,
                  displayData,
                  allowOverlay: !locked,
                  readonly: locked,
                  contentAlign:
                    currency || ["base", "pay", "kg"].includes(k)
                      ? "right"
                      : "left",
                  themeOverride: {
                    bgCell: invalid
                      ? "#ffe4e6"
                      : pending
                        ? "#fff9e8"
                        : !editable(k)
                          ? "#f2f7fa"
                          : y % 2
                            ? "#fbfcfd"
                            : "#fff",
                    textDark: invalid
                      ? "#bf3624"
                      : k === "no" || k === "pay" || k.endsWith("Ref")
                        ? "#087664"
                        : "#21394b",
                  },
                };
              }}
              onCellsEdited={(cells) => {
                apply(
                  cells.map(({ location: [x, y], value }) => [
                    x,
                    y,
                    value.kind === GridCellKind.Text ? value.data : "",
                  ]),
                );
                return true;
              }}
              onPaste={([x, y], values) => {
                apply(
                  values.flatMap((line, i) =>
                    line.map((s, j): [number, number, string] => [
                      x + j,
                      y + i,
                      s,
                    ]),
                  ),
                );
                return false;
              }}
            />
          </div>
        </div>
        {!form && notice}
      </section>
      <footer>
        <b>
          {drafting
            ? inspected.filter((r) => r.pending || byId.has(r.t.id)).length
            : list.length}{" "}
          DO
        </b>
        {activePreset.length === 1 && (
          <button onClick={() => applyPreset(ids[index])}>
            Terapkan preset
          </button>
        )}
        {!drafting && Object.keys(edits).length > 0 && (
          <span className="muted">
            {Object.keys(edits).length} baris belum disimpan di Draft DO
          </span>
        )}
        {drafting && edits[ids[index]] && (
          <button onClick={() => discard(ids[index])}>
            Buang perubahan baris
          </button>
        )}
        <span className="push" />
        {selected.length} terpilih{" "}
        <b>
          {ton(
            selected.reduce(
              (n, id) => n + (inspected[ids.indexOf(id)].t.kg ?? 0),
              0,
            ),
          )}{" "}
          ton
        </b>
        <strong>
          {rp(
            selected.reduce((n, id) => {
              try {
                return n + (amounts(inspected[ids.indexOf(id)].t).pay ?? 0);
              } catch {
                return n;
              }
            }, 0),
          )}
        </strong>
      </footer>
      {form && (
        <div className="shade">
          <div className="modal">
            <div className="actions">
              <h2>{readonly ? "Detail DO" : "Entri DO"}</h2>
              <span className="push" />
              {readonly && <span className="pill">Terkunci</span>}
              <button onClick={() => open("")}>Tutup</button>
            </div>
            {notice}
            <div className="form">
              {(Object.keys(fields) as Field[]).map((k) => (
                <label key={k}>
                  {fields[k]}
                  <input
                    aria-label={fields[k]}
                    inputMode={k === "kg" ? "numeric" : undefined}
                    placeholder={k === "kg" ? "Contoh: 14110" : undefined}
                    disabled={readonly}
                    className={
                      (row[k] && parsed.errors[k]) ||
                      (showErrors && parsed.errors[k])
                        ? "invalid"
                        : ""
                    }
                    list={k in masters ? k : undefined}
                    type={k === "load" || k === "unload" ? "date" : "text"}
                    value={row[k]}
                    onChange={(e) => {
                      stage({
                        ...edits,
                        [form]: { ...row, [k]: e.target.value },
                      });
                      warn("");
                    }}
                    onBlur={() => {
                      if (k === "kg" && row.kg)
                        stage((current) => ({
                          ...current,
                          [form]: {
                            ...(current[form] ?? row),
                            kg: kgInput((current[form] ?? row).kg),
                          },
                        }));
                    }}
                  />
                  {k in masters && (
                    <datalist id={k}>
                      {d.catalog[k as Master].map((e) => (
                        <option key={e.id} value={e.name}>
                          {e.label}
                        </option>
                      ))}
                    </datalist>
                  )}
                  {(showErrors || row[k]) && parsed.errors[k]}
                </label>
              ))}
            </div>
            <div className="actions">
              Kategori: {content(parsed.row, row, "band")} · Total Amprah:{" "}
              {content(parsed.row, row, "base")} ·{" "}
              <b>Total Pembayaran: {content(parsed.row, row, "pay")}</b>
            </div>
            {!readonly && (
              <div className="actions">
                {matches.length === 1 ? (
                  <button onClick={() => applyPreset(form)}>
                    Terapkan preset
                  </button>
                ) : (
                  <small>Tarif manual · Periksa kategori & rute</small>
                )}
                <button onClick={() => discard(form)}>
                  Batalkan perubahan
                </button>
                <span className="push" />
                <button onClick={() => open("")}>Kembali ke grid</button>
                <button className="primary" onClick={() => save("draft")}>
                  Simpan Draft
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {imageRow && (
        <div
          className="shade"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setImageRow("");
          }}
        >
          <div className="modal" role="dialog" aria-label="Bukti DO">
            <div className="actions">
              <h2>Bukti DO · {values(imageRow).no || "Nomor belum diisi"}</h2>
              <span className="pill">
                {evidenceFor(imageRow).length} / {MAX_IMAGE_FILES} foto
              </span>
              <span className="push" />
              <button onClick={() => setImageRow("")}>Tutup</button>
            </div>
            <div className="pad muted">
              {drafting
                ? "Unggah JPG, PNG atau WebP. Simpan Draft untuk menyimpan foto dan DO."
                : "Foto dari DO terverifikasi; lampiran invoice tersimpan saat diterbitkan."}
            </div>
            {warning && <div className="warn">{warning}</div>}
            <div className="evidence-list">
              {evidenceFor(imageRow).map((img, i) => (
                <div key={img.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.data}
                    alt={`Bukti DO ${values(imageRow).no} foto ${i + 1}`}
                  />
                  <span>Foto {i + 1}</span>
                  {drafting && !byId.get(imageRow)?.verified && (
                    <button
                      onClick={() =>
                        setPendingImages({
                          ...pendingImages,
                          [imageRow]: evidenceFor(imageRow).filter(
                            (a) => a.id !== img.id,
                          ),
                        })
                      }
                    >
                      Hapus
                    </button>
                  )}
                </div>
              ))}
            </div>
            {drafting && !byId.get(imageRow)?.verified && (
              <div className="actions">
                <input
                  ref={uploadRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Pilih foto DO"
                  onChange={(e) => void addEvidence(e.target.files)}
                />
                <span className="push" />
                <button onClick={() => setImageRow("")}>
                  Kembali ke tabel
                </button>
                <button
                  className="primary"
                  disabled={uploading}
                  onClick={() => save("draft")}
                >
                  <Save /> Simpan Draft
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

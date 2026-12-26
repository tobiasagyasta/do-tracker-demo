"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  Printer,
  FileCheck,
  Eye,
  Plus,
} from "lucide-react";
import { draft } from "./demo";
import {
  amounts,
  category,
  eligible,
  find,
  input,
  key,
  links,
  rp,
  snapshot,
  status,
  sum,
  ton,
  within,
  type Data,
  type Draft,
  type Party,
  type Snapshot,
  type Trip,
} from "./domain";
import { useOps, useStorage } from "./store";

const title = (k: Party) => (k === "mitra" ? "Mitra" : "Tambang");
function preview(d: Data, f: Draft) {
  try {
    return { doc: snapshot(d, f) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
export default function Invoices({
  d,
  q,
  kind,
}: {
  d: Data;
  q: string;
  kind: Party;
}) {
  const m = kind === "mitra",
    l = links(d),
    update = useOps((s) => s.update);
  const [tab, setTab] = useState(0),
    [f, edit] = useState<Draft>(),
    [issued, view] = useState<Snapshot>(),
    [party, setParty] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const doc = d.issued.find(
      (x) => x.id === params.get("doc") && x.kind === kind,
    );
    if (doc) queueMicrotask(() => view(doc));
    if (params.get("party"))
      queueMicrotask(() => setParty(params.get("party")!));
  }, [d.issued, kind]);
  const ready = d.trips.filter(
    (t) => within(t, d.period) && status(t, l) === (m ? 1 : 2),
  );
  const waiting = d.trips.filter(
    (t) => within(t, d.period) && status(t, l) === 1,
  );
  const drafts = d.drafts.filter((x) => x.kind === kind),
    history = d.issued.filter((x) => x.kind === kind);
  if (issued)
    return (
      <Published
        doc={issued}
        d={d}
        close={() => {
          view(undefined);
          setTab(2);
          window.history.replaceState(null, "", location.pathname);
        }}
      />
    );
  if (f)
    return (
      <Builder
        {...{ d, f, edit }}
        close={() => edit(undefined)}
        done={(doc) => {
          edit(undefined);
          view(doc);
        }}
      />
    );
  const parties = d.catalog[kind].filter(
    (p) =>
      (!party || p.id === party) &&
      key(p.name + " " + p.label).includes(key(q)),
  );
  const docs = (tab === 1 ? drafts : history).filter((x) =>
    key(
      [
        x.number,
        "name" in x ? x.name : find(d.catalog, kind, x.party)?.name,
      ].join(" "),
    ).includes(key(q)),
  );
  return (
    <section className="panel">
      <div className="actions">
        {[
          `Siap Ditagih · ${ready.length}`,
          `Draft · ${drafts.length}`,
          `Riwayat · ${history.length}`,
          ...(m ? [] : [`Menunggu Invoice Mitra · ${waiting.length}`]),
        ].map((v, i) => (
          <button
            key={i}
            className={i === tab ? "active" : ""}
            onClick={() => setTab(i)}
          >
            {v}
          </button>
        ))}
        <span className="push" />
        {tab === 0 ? (
          <select
            aria-label="Pihak"
            value={party}
            onChange={(e) => setParty(e.target.value)}
          >
            <option value="">Semua {m ? "Mitra" : "PT"}</option>
            {d.catalog[kind].map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        ) : (
          tab !== 3 && <small>Semua periode</small>
        )}
      </div>
      <div className="scroll">
        {tab === 0 ? (
          <>
            <table>
              <thead>
                <tr>
                  <th>{m ? "Mitra" : "PT / Muat"}</th>
                  <th>DO</th>
                  <th>Tonase</th>
                  {m ? (
                    <>
                      <th>Total Amprah</th>
                      <th>Pijak Gas</th>
                      <th>Total Pembayaran</th>
                    </>
                  ) : (
                    <>
                      <th>Menunggu Mitra</th>
                      <th>Subtotal</th>
                    </>
                  )}
                  <th />
                </tr>
              </thead>
              <tbody>
                {parties.map((p) => {
                  const rows = ready.filter((t) => t[kind] === p.id),
                    pending = waiting.filter((t) => t.mine === p.id);
                  if (!rows.length && (m || !pending.length)) return null;
                  const a = sum(rows, (r) => amounts(r).base!),
                    g = sum(rows, (r) => r.gas!);
                  const doc =
                    !m && rows.length
                      ? preview(d, {
                          ...draft(d, kind, p.id, "preview"),
                          tax: "0",
                          dp: Object.fromEntries(rows.map((t) => [t.id, "0"])),
                        }).doc
                      : null;
                  return (
                    <tr key={p.id}>
                      <td>
                        <b>{p.label || p.name}</b>{" "}
                        {!m && <span className="pill">{p.name}</span>}
                      </td>
                      <td>{rows.length}</td>
                      <td>{ton(sum(rows, (t) => t.kg!))}</td>
                      {m ? (
                        <>
                          <td>{rp(a)}</td>
                          <td>{rp(g)}</td>
                          <td>
                            <b>{rp(a + g)}</b>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{pending.length}</td>
                          <td>{rp(doc?.subtotal ?? 0)}</td>
                        </>
                      )}
                      <td>
                        <button
                          className="primary push"
                          disabled={!rows.length}
                          onClick={() =>
                            edit(draft(d, kind, p.id, crypto.randomUUID()))
                          }
                        >
                          <Plus />
                          Buat Invoice
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!parties.some((p) => ready.some((t) => t[kind] === p.id)) && (
              <p className="pad muted">
                Belum ada DO siap ditagih.{" "}
                {m
                  ? "Verifikasi DO terlebih dahulu."
                  : "Terbitkan Invoice Mitra terlebih dahulu."}
              </p>
            )}
          </>
        ) : tab === 3 ? (
          <table>
            <thead>
              <tr>
                <th>No. DO</th>
                <th>Muat</th>
                <th>Mitra</th>
                <th>Tanggal Bongkar</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {waiting
                .filter((r) =>
                  key(Object.values(input(r, d.catalog)).join(" ")).includes(
                    key(q),
                  ),
                )
                .map((t) => {
                  const v = input(t, d.catalog);
                  return (
                    <tr key={t.id}>
                      <td>{v.no}</td>
                      <td>{v.mine}</td>
                      <td>{v.mitra}</td>
                      <td>{t.unload}</td>
                      <td>Menunggu Invoice Mitra</td>
                      <td>
                        <Link
                          href={`/operasional/invoice-mitra?party=${encodeURIComponent(t.mitra)}`}
                        >
                          Buka Mitra →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  {[
                    "Invoice",
                    "Tanggal",
                    "Pihak",
                    "Periode",
                    "DO",
                    "Tonase",
                    "Nominal",
                    "Status",
                    "",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {docs.map((x) => {
                  const issued = "issued" in x ? (x as Snapshot) : undefined,
                    doc = issued ?? preview(d, x).doc;
                  return (
                    <tr key={x.id}>
                      <td>
                        <b>{x.number}</b>
                      </td>
                      <td>{x.day}</td>
                      <td>
                        {doc?.name ?? find(d.catalog, kind, x.party)?.name}
                      </td>
                      <td>
                        {x.from} — {x.to}
                      </td>
                      <td>{x.ids.length}</td>
                      <td>{doc ? ton(doc.kg) : "—"}</td>
                      <td>{doc ? rp(doc.total) : "Periksa DO"}</td>
                      <td>
                        <span className="pill">
                          {issued ? "Terbit" : "Draft"}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => {
                            if (issued) view(issued);
                            else {
                              update((d) => ({
                                ...d,
                                period: { from: x.from, to: x.to },
                              }));
                              edit(x);
                            }
                          }}
                        >
                          Buka
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!docs.length && <p className="pad muted">Tidak ada dokumen.</p>}
          </>
        )}
      </div>
    </section>
  );
}
function Builder({
  d,
  f,
  edit,
  close,
  done,
}: {
  d: Data;
  f: Draft;
  edit: (v: Draft) => void;
  close: () => void;
  done: (v: Snapshot) => void;
}) {
  const m = f.kind === "mitra",
    commit = useOps((s) => s.commit);
  const [msg, say] = useState(""),
    [pdf, show] = useState(false),
    [tab, choose] = useState(0);
  const current = { ...f, ...d.period };
  const rows = eligible(d, current),
    { doc, error } = preview(d, current);
  const party = find(d.catalog, f.kind, f.party)!;
  const patch = (v: Partial<Draft>) => {
    edit({ ...current, ...v });
    say("");
  };
  function submit(issue: boolean) {
    try {
      if (issue) {
        const result = snapshot(d, current, true);
        if (
          !confirm(
            `Terbitkan ${result.ids.length} DO · ${rp(result.total)}? DO akan terkunci.`,
          )
        )
          return;
      }
      commit(current, issue);
      if (issue) {
        done(useOps.getState().sets[useOps.getState().active]!.issued[0]);
      } else
        say(
          useStorage.getState().error
            ? "Draft hanya di tab ini"
            : "Draft tersimpan",
        );
    } catch (e) {
      say((e as Error).message);
    }
  }
  const meta = {
    number: "No. Invoice",
    day: "Tanggal Invoice",
    ...(m
      ? { bank: "Bank", account: "Nomor Rekening", owner: "Atas Nama" }
      : { po: "PO Ref", tax: "PPh 23 (%)" }),
  };
  return (
    <>
      <section className="panel">
        <div className="actions">
          <button onClick={close}>
            <ArrowLeft />
            Antrean
          </button>
          <h2>{party.label || party.name}</h2>
          {!m && <span className="pill">Muat · {party.name}</span>}
          <span className="pill">DRAFT</span>
          <span className="push" />
          {m ? "KETERANGAN" : "DP Sewa per DO · PPh simulasi"}
        </div>
        <div className="form">
          {Object.entries(meta).map(([k, v]) => (
            <label key={k}>
              {v}
              <input
                maxLength={80}
                type={k === "day" ? "date" : "text"}
                value={String(current[k as keyof Draft])}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="actions">
          {(m
            ? ["Rincian DO"]
            : ["Pilih DO & DP", "Ringkasan", "Lampiran"]
          ).map((s, i) => (
            <button
              key={s}
              className={i === tab ? "active" : ""}
              onClick={() => choose(i)}
            >
              {s}
            </button>
          ))}
          <button
            onClick={() => {
              patch({ ids: rows.map((r) => r.id) });
              choose(0);
            }}
          >
            Segarkan · Pilih semua ({rows.length})
          </button>
          <span className="push" />
          {error && <span className="warn">{error}</span>}
          {msg && <b>{msg}</b>}
        </div>
        <div className="scroll">
          {tab === 0 ? (
            <Trips {...{ rows, d, f, patch }} />
          ) : (
            doc && <Groups doc={doc} expand={tab === 2} key={tab} />
          )}
        </div>
        {doc && <Totals doc={doc} />}
      </section>
      <footer>
        <button onClick={() => submit(false)}>Simpan Draft</button>
        <span className="push" />
        <button disabled={!doc} onClick={() => show(true)}>
          <Eye />
          Pratinjau
        </button>
        <button
          className="primary"
          disabled={!doc}
          onClick={() => submit(true)}
        >
          <FileCheck />
          Terbitkan Invoice {title(f.kind)}
        </button>
      </footer>
      {pdf && doc && <Viewer doc={doc} close={() => show(false)} />}
    </>
  );
}
function Trips({
  rows,
  d,
  f,
  patch,
}: {
  rows: Trip[];
  d: Data;
  f: Draft;
  patch: (v: Partial<Draft>) => void;
}) {
  const l = links(d),
    m = f.kind === "mitra";
  return (
    <table>
      <thead>
        <tr>
          <th>
            <input
              aria-label="Semua DO"
              type="checkbox"
              checked={!!rows.length && rows.every((r) => f.ids.includes(r.id))}
              onChange={(e) =>
                patch({ ids: e.target.checked ? rows.map((r) => r.id) : [] })
              }
            />
          </th>
          {[
            "No. DO",
            "No. Polisi",
            ...(m ? ["Supir", "Muat", "Bongkar"] : ["Mitra", "Invoice Mitra"]),
            "Rute",
            "Tonase",
            ...(m
              ? [
                  "Kategori",
                  "Amprah Mobil",
                  "Total Amprah",
                  "Pijak Gas",
                  "Total Pembayaran",
                ]
              : ["Harga Satuan", "Uang Jalan", "DP Sewa"]),
          ].map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => {
          const v = input(t, d.catalog),
            a = amounts(t);
          return (
            <tr key={t.id}>
              <td>
                <input
                  aria-label={v.no}
                  type="checkbox"
                  checked={f.ids.includes(t.id)}
                  onChange={(e) =>
                    patch({
                      ids: e.target.checked
                        ? [...f.ids, t.id]
                        : f.ids.filter((id) => id !== t.id),
                    })
                  }
                />
              </td>
              <td>{t.no}</td>
              <td>{v.plate}</td>
              {m ? (
                <>
                  <td>{v.driver}</td>
                  <td>{v.load}</td>
                  <td>{v.unload}</td>
                </>
              ) : (
                <>
                  <td>{v.mitra}</td>
                  <td>{l.mitra.get(t.id)?.number}</td>
                </>
              )}
              <td>
                {v.mine} → {v.dest}
              </td>
              <td>{ton(t.kg!)}</td>
              {m ? (
                <>
                  <td>{category(t.kg!)}</td>
                  <td>{rp(t.amp!)}</td>
                  <td>{rp(a.base!)}</td>
                  <td>{rp(t.gas!)}</td>
                  <td>
                    <b>{rp(a.pay!)}</b>
                  </td>
                </>
              ) : (
                <>
                  <td>{rp(t.rate!)}</td>
                  <td>{rp(t.road!)}</td>
                  <td>
                    <input
                      aria-label={"DP " + v.no}
                      style={{ width: 110 }}
                      value={f.dp[t.id] ?? v.dp}
                      onChange={(e) =>
                        patch({ dp: { ...f.dp, [t.id]: e.target.value } })
                      }
                    />
                  </td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
function Totals({ doc: f }: { doc: Snapshot }) {
  return (
    <footer>
      <b>
        {f.rows.length} DO · {ton(f.kg)} ton
      </b>
      {f.kind === "mitra" ? (
        <>
          Total Amprah {rp(f.base)} · Pijak Gas {rp(f.gas)}
        </>
      ) : (
        <>
          Subtotal {rp(f.subtotal)} · PPh 23 ({f.tax}%) {rp(f.withheld)} ·
          Setelah pajak {rp(f.subtotal - f.withheld)} · DP {rp(f.deposit)}
        </>
      )}
      <strong className="push">Total {rp(f.total)}</strong>
    </footer>
  );
}
function Groups({ doc, expand = false }: { doc: Snapshot; expand?: boolean }) {
  return doc.blocks.map((g) => (
    <details key={g.letter} open={expand}>
      <summary>
        {g.letter} · {g.title}
        <strong>
          {ton(g.kg)} ton · {rp(g.subtotal)}
        </strong>
      </summary>
      <div className="pad">
        Angkut {rp(g.freight)} · Uang Jalan {rp(g.travel)} · DP {rp(g.dp)}
        {" · "}
        {g.items.reduce((n, row) => n + (row.images?.length ?? 0), 0)} foto
        bukti DO
      </div>
      <table>
        <thead>
          <tr>
            {[
              "No.",
              "No. DO",
              "No. Polisi",
              "Mitra",
              "Invoice Mitra",
              "Bongkar",
              "Tonase",
              "DP Sewa",
            ].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.items.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td>
              <td>{r.no}</td>
              <td>{r.labels.plate}</td>
              <td>{r.labels.mitra}</td>
              <td>
                <Link
                  href={`/operasional/invoice-mitra?doc=${encodeURIComponent(r.source!)}`}
                >
                  {r.reference}
                </Link>
              </td>
              <td>{r.unload}</td>
              <td>{ton(r.kg)}</td>
              <td>{rp(r.dp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  ));
}
function Published({
  doc: f,
  d,
  close,
}: {
  doc: Snapshot;
  d: Data;
  close: () => void;
}) {
  const [pdf, show] = useState(false),
    m = f.kind === "mitra",
    update = useOps((s) => s.update),
    l = links(d);
  return (
    <section className="panel">
      <div className="actions">
        <button onClick={close}>
          <ArrowLeft />
          Riwayat
        </button>
        <h2>
          {f.number} · {f.name}
        </h2>
        <span className="pill">Terbit</span>
        {f.day} · Periode {f.from} — {f.to}
        <span className="push" />
        <button className="primary" onClick={() => show(true)}>
          <Printer />
          Cetak / Unduh PDF
        </button>
      </div>
      <div className="scroll">
        {m ? (
          <>
            <div className="actions">
              KETERANGAN · {f.bank} · {f.account} · {f.owner}
            </div>
            <table>
              <thead>
                <tr>
                  {[
                    "No. DO",
                    "Polisi",
                    "Supir",
                    "Muat",
                    "Bongkar",
                    "Tonase",
                    "Kategori",
                    "Amprah Mobil",
                    "Total Amprah",
                    "Pijak Gas",
                    "Total Pembayaran",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {f.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.no}</td>
                    <td>{r.labels.plate}</td>
                    <td>{r.labels.driver}</td>
                    <td>
                      {r.labels.mine} · {r.load}
                    </td>
                    <td>
                      {r.labels.dest} · {r.unload}
                    </td>
                    <td>{ton(r.kg)}</td>
                    <td>{r.band}</td>
                    <td>{rp(r.amp)}</td>
                    <td>{rp(r.base)}</td>
                    <td>{rp(r.gas)}</td>
                    <td>{rp(r.pay)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="actions">
              {d.catalog.mine.map((p) => {
                const n = d.trips.filter(
                  (t) => within(t, f) && t.mine === p.id && status(t, l) === 2,
                ).length;
                return n ? (
                  <span key={p.id} className="pill">
                    {p.name} · {n} siap
                  </span>
                ) : null;
              })}
              <Link
                className="push"
                href="/operasional/invoice-tambang"
                onClick={() =>
                  update((d) => ({ ...d, period: { from: f.from, to: f.to } }))
                }
              >
                Lanjut ke Invoice Tambang →
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="pad">
              PO Ref: {f.po} · {f.address}
            </div>
            <Groups doc={f} />
          </>
        )}
      </div>
      <Totals doc={f} />
      {pdf && <Viewer doc={f} close={() => show(false)} />}
    </section>
  );
}
function Viewer({ doc, close }: { doc: Snapshot; close: () => void }) {
  const [url, set] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    let active = true,
      src = "";
    import("./pdf")
      .then(({ build }) => {
        if (active) {
          src = URL.createObjectURL(build(doc).output("blob"));
          set(src);
        }
      })
      .catch((e) => warn(String(e)));
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [doc]);
  return (
    <div className="shade">
      <div className="modal pdf">
        <div className="actions">
          <b>
            {doc.issued ? "Terbit" : "DRAFT"} · {doc.number}
          </b>{" "}
          {error}
          <span className="push" />
          {url && (
            <>
              <a
                download={
                  `${title(doc.kind)}-${doc.code}-${doc.number}`.replace(
                    /[^\w-]/g,
                    "-",
                  ) + ".pdf"
                }
                href={url}
              >
                <Download />
                Unduh PDF
              </a>
              <button
                onClick={() => {
                  try {
                    (
                      document.getElementById("document") as HTMLIFrameElement
                    ).contentWindow!.print();
                  } catch {
                    warn("Unduh PDF untuk mencetak.");
                  }
                }}
              >
                <Printer />
                Cetak
              </button>
            </>
          )}
          <button onClick={close}>Tutup</button>
        </div>
        {url && <iframe id="document" title="Pratinjau PDF" src={url} />}
      </div>
    </div>
  );
}

import { useState } from "react";
import Link from "next/link";
import {
  categories,
  key,
  masters,
  date,
  money,
  type Data,
  type Entry,
  type Master,
  type Preset,
} from "./domain";
import { useOps, useStorage } from "./store";

const tabs = {
  ...masters,
  mine: "PT / Muat",
  tariff: "Preset tarif",
  issuer: "Penerbit",
  legacy: "Arsip lama",
};
const empty = { id: "", name: "", label: "", address: "" };
export default function MasterData({ d }: { d: Data }) {
  const [tab, set] = useState<keyof typeof tabs>("mitra"),
    [item, edit] = useState<Entry>(empty),
    [error, warn] = useState("");
  const update = useOps((s) => s.update),
    legacy = useStorage((s) => s.legacy);
  const [issuer, change] = useState(d.issuer);
  const defaults = {
    id: "",
    mine: d.catalog.mine[0].id,
    dest: d.catalog.dest[0].id,
    band: categories[0],
    ...d.period,
    amp: "",
    gas: "",
    rate: "",
    road: "",
  };
  const [preset, tariff] = useState<Preset>(defaults);
  function save(k: Master) {
    const record = {
      ...item,
      id: item.id || crypto.randomUUID(),
      name: item.name.trim(),
      label: item.label.trim(),
    };
    if (!record.name || (["mine", "dest"].includes(k) && !record.label))
      return warn("Lengkapi kode dan nama.");
    if (
      d.catalog[k].some(
        (x) =>
          x.id !== item.id &&
          [x.name, x.label]
            .filter(Boolean)
            .some((s) =>
              [key(record.name), key(record.label)].includes(key(s)),
            ),
      )
    )
      return warn("Nama atau kode sudah terdaftar.");
    if (
      k === "mine" &&
      item.id === "AJC" &&
      (record.name !== "AJC" || record.label !== "PT Anugerah Jambi Coalindo")
    )
      return warn("Pemetaan AJC tetap.");
    update((d) => ({
      ...d,
      catalog: {
        ...d.catalog,
        [k]: [...d.catalog[k].filter((e) => e.id !== item.id), record],
      },
    }));
    edit(empty);
    warn("");
  }
  function savePreset() {
    try {
      if (
        !date(preset.from) ||
        !date(preset.to) ||
        preset.from > preset.to ||
        !money(preset.amp) ||
        !money(preset.rate)
      )
        throw Error("Periksa tanggal dan tarif");
      money(preset.gas);
      money(preset.road);
      update((d) => ({
        ...d,
        presets: [
          ...d.presets.filter((p) => p.id !== preset.id),
          { ...preset, id: preset.id || crypto.randomUUID() },
        ],
      }));
      tariff(defaults);
      warn("");
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <section className="panel">
      <div className="actions">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((k) => (
          <button
            key={k}
            className={tab === k ? "active" : ""}
            onClick={() => {
              set(k);
              edit(empty);
              warn("");
            }}
          >
            {tabs[k]}
          </button>
        ))}
      </div>
      {error && <div className="warn">{error}</div>}
      <div className="scroll">
        {tab === "legacy" ? (
          <>
            {/* <div className="actions">
              Salinan baca-saja · Periksa nomor, tarif dan tautan invoice
              sebelum memasukkan ulang.
              <Link href="/delivery-orders">Buka prototipe lama ↗</Link>
            </div> */}
            <table>
              <tbody>
                {legacy.map((t) => (
                  <tr key={t.id}>
                    <td>{t.id}</td>
                    <td>{t.no}</td>
                    <td>
                      {legacy.filter((x) => key(x.no) === key(t.no)).length > 1
                        ? "Nomor ganda"
                        : "Perlu ditinjau"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : tab === "issuer" ? (
          <>
            <div className="form">
              {Object.entries({
                name: "Nama PT",
                address: "Alamat / kontak",
                bank: "Bank penerbit",
                sign: "Nama penanda tangan",
                role: "Jabatan",
              }).map(([k, v]) => (
                <label key={k}>
                  {v}
                  <input
                    maxLength={k === "sign" || k === "role" ? 34 : 100}
                    value={issuer[k as keyof typeof issuer]}
                    onChange={(e) => change({ ...issuer, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <div className="actions">
              <button
                className="primary"
                disabled={Object.values(issuer).some((s) => !s.trim())}
                onClick={() => {
                  update((d) => ({ ...d, issuer }));
                  warn("Penerbit disimpan");
                }}
              >
                Simpan
              </button>
            </div>
          </>
        ) : tab === "tariff" ? (
          <>
            <div className="form">
              {(["mine", "dest", "band"] as const).map((k) => (
                <label key={k}>
                  {k === "band" ? "Kategori" : masters[k]}
                  <select
                    value={preset[k]}
                    onChange={(e) => tariff({ ...preset, [k]: e.target.value })}
                  >
                    {k === "band"
                      ? categories.map((s) => <option key={s}>{s}</option>)
                      : d.catalog[k].map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                  </select>
                </label>
              ))}
              {Object.entries({
                from: "Dari",
                to: "Sampai",
                amp: "Amprah",
                gas: "Pijak Gas",
                rate: "Harga Satuan",
                road: "Uang Jalan",
              }).map(([k, v]) => (
                <label key={k}>
                  {v}
                  <input
                    type={["from", "to"].includes(k) ? "date" : "text"}
                    value={preset[k as keyof Preset]}
                    onChange={(e) => tariff({ ...preset, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <div className="actions">
              <button onClick={() => tariff(defaults)}>Baru</button>
              <button className="primary" onClick={savePreset}>
                Simpan preset
              </button>
            </div>
            <table>
              <tbody>
                {d.presets.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {d.catalog.mine.find((e) => e.id === p.mine)?.name} →{" "}
                      {d.catalog.dest.find((e) => e.id === p.dest)?.name}
                    </td>
                    <td>{p.band}</td>
                    <td>
                      {p.from} — {p.to}
                    </td>
                    <td>
                      {p.amp} / {p.gas} · {p.rate} / {p.road}
                    </td>
                    <td>
                      <button onClick={() => tariff(p)}>Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <>
            <div className="form">
              <label>
                {tab === "mine" || tab === "dest" ? "Kode" : tabs[tab]}
                <input
                  maxLength={100}
                  value={item.name}
                  onChange={(e) => edit({ ...item, name: e.target.value })}
                />
              </label>
              {(tab === "mine" || tab === "dest") && (
                <label>
                  Nama lengkap
                  <input
                    maxLength={150}
                    value={item.label}
                    onChange={(e) => edit({ ...item, label: e.target.value })}
                  />
                </label>
              )}
              {tab === "mine" && (
                <label>
                  Alamat tagihan
                  <input
                    maxLength={180}
                    value={item.address}
                    onChange={(e) => edit({ ...item, address: e.target.value })}
                  />
                </label>
              )}
            </div>
            <div className="actions">
              <button onClick={() => edit(empty)}>Baru</button>
              <button className="primary" onClick={() => save(tab)}>
                {item.id ? "Simpan perubahan" : "Tambah"}
              </button>
            </div>
            <table>
              <tbody>
                {d.catalog[tab].map((e) => (
                  <tr key={e.id}>
                    <td>
                      <b>{e.name}</b>
                    </td>
                    <td>{e.label}</td>
                    <td>{e.address}</td>
                    <td>
                      <button className="push" onClick={() => edit(e)}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  );
}

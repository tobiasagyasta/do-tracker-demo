import { isMatch } from "date-fns";
export const key = (s: string) => s.trim().toUpperCase();
export const ton = (n: number) => (n / 1000).toFixed(3).replace(".", ",");
export const num = (n: number) => n.toLocaleString("id-ID");
export const rp = (n: number) => "Rp" + num(n);
export function kgInput(s: string) {
  const text = s.trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(text)) return text;
  const value = Number(text.replaceAll(".", ""));
  return Number.isSafeInteger(value) ? num(value) : text;
}
export const categories = [
  "< 12 TON",
  "≥ 12 - < 13 TON",
  "≥ 13 - < 15 TON",
  "≥ 15 TON",
];
export const category = (n: number) =>
  categories[n < 12000 ? 0 : n < 13000 ? 1 : n < 15000 ? 2 : 3];
export function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}
function safe(n: number) {
  check(Number.isSafeInteger(n) && n >= 0, "Nilai di luar batas");
  return n;
}
export function decimal(s: string, digits = 3) {
  const [a, b = ""] = s.trim().split(/[.,]/);
  check(
    /^\d+([.,]\d+)?$/.test(s.trim()) && b.length <= digits,
    "Desimal tidak valid",
  );
  return safe(Number(a + b.padEnd(digits, "0")));
}
export function money(s: string) {
  check(/^(\d+|\d{1,3}(\.\d{3})+)$/.test(s.trim()), "Rupiah harus bulat");
  return safe(Number(s.replaceAll(".", "")));
}
function round(a: number, b: number, d = 1000) {
  return safe(
    Number((BigInt(safe(a)) * BigInt(safe(b)) + BigInt(d / 2)) / BigInt(d)),
  );
}
export const sum = <T>(list: T[], fn: (r: T) => number) =>
  list.reduce((v, r) => safe(v + fn(r)), 0);
export const date = (s: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) && isMatch(s, "yyyy-MM-dd");
export type Party = "mitra" | "mine";
export const masters = {
  plate: "No. Polisi",
  driver: "Supir",
  mitra: "Mitra",
  mine: "Muat",
  dest: "Bongkar",
};
export type Master = keyof typeof masters;
export type Entry = {
  id: string;
  name: string;
  label: string;
  address: string;
};
export type Catalog = Record<Master, Entry[]>;
export const fields = {
  no: "No. DO",
  plate: "No. Polisi",
  driver: "Supir",
  mitra: "Mitra",
  load: "Tgl Muat",
  unload: "Tgl Bongkar",
  mine: "Muat",
  dest: "Bongkar",
  kg: "Netto Tonase (kg)",
  amp: "Amprah Mobil",
  gas: "Pijak Gas",
  rate: "Harga Satuan Tambang",
  road: "Uang Jalan Tambang",
  dp: "DP Sewa",
};
export type Field = keyof typeof fields;
export type Input = Record<Field, string>;
export type EvidenceImage = {
  id: string;
  data: string; // Re-encoded JPEG with metadata removed, kept in the demo store.
  width: number;
  height: number;
};
export const blank = (): Input => ({
  no: "",
  plate: "",
  driver: "",
  mitra: "",
  load: "",
  unload: "",
  mine: "",
  dest: "",
  kg: "",
  amp: "",
  gas: "",
  rate: "",
  road: "",
  dp: "0",
});
export type Trip = Record<Master, string> & {
  id: string;
  no: string;
  load: string;
  unload: string;
  kg?: number;
  amp?: number;
  gas?: number;
  rate?: number;
  road?: number;
  dp?: number;
  verified: boolean;
  archived?: boolean;
  images?: EvidenceImage[];
};
export const find = (c: Catalog, k: Master, id: string) =>
  c[k].find((e) => e.id === id);
export function input(t: Trip, c: Catalog) {
  const v = blank();
  for (const k of Object.keys(v) as Field[]) {
    v[k] =
      k in masters
        ? (find(c, k as Master, String(t[k]))?.name ?? "")
        : k === "kg" && t.kg !== undefined
          ? num(t.kg)
          : String(t[k] ?? "");
  }
  return v;
}
export function parse(v: Input, c: Catalog, id: string, verify = false) {
  const errors: Partial<Input> = {};
  function read(k: Field): string | number | undefined {
    const s = v[k].trim();
    if (!s) {
      if (verify || k === "no") errors[k] = "Wajib diisi";
      return k in masters || ["load", "unload", "no"].includes(k)
        ? ""
        : undefined;
    }
    try {
      if (k in masters) {
        const e = c[k as Master].find(
          (e) => key(e.name) === key(s) || (e.label && key(e.label) === key(s)),
        );
        check(e, "Tidak ada di Master Data");
        return e.id;
      }
      if (k === "no") return s;
      if (k === "load" || k === "unload") {
        check(date(s), "Gunakan YYYY-MM-DD");
        return s;
      }
      if (k === "kg") {
        check(
          /^(\d+|\d{1,3}(\.\d{3})+)$/.test(s),
          "Masukkan kg bulat, contoh: 14110 atau 14.110",
        );
        const kg = safe(Number(s.replaceAll(".", "")));
        check(kg > 0, "Harus lebih dari nol");
        return kg;
      }
      const n = money(s);
      check(n || !["amp", "rate"].includes(k), "Harus lebih dari nol");
      return n;
    } catch (e) {
      errors[k] = (e as Error).message;
    }
  }
  const row = {
    id,
    verified: verify,
    ...Object.fromEntries(
      Object.keys(fields).map((k) => [k, read(k as Field)]),
    ),
  } as Trip;
  if (row.load && row.unload && row.load > row.unload)
    errors.unload = "Sebelum tanggal muat";
  try {
    amounts(row);
    round(row.kg ?? 0, row.rate ?? 0);
  } catch {
    errors.kg = "Nilai terlalu besar";
  }
  return { row, errors };
}
export function amounts(r: Trip) {
  const base = r.kg && r.amp ? round(r.kg, r.amp) : undefined;
  return {
    base,
    pay:
      base !== undefined && r.gas !== undefined
        ? safe(base + r.gas)
        : undefined,
  };
}
export type Period = { from: string; to: string };
export const within = (r: Trip, p: Period) =>
  !r.archived && (!p.from || r.unload >= p.from) && (!p.to || r.unload <= p.to);
export type Draft = Period & {
  id: string;
  kind: Party;
  party: string;
  ids: string[];
  number: string;
  day: string;
  bank: string;
  account: string;
  owner: string;
  po: string;
  tax: string;
  dp: Record<string, string>;
};
export type Line = Required<Omit<Trip, "archived">> & {
  labels: Input;
  destination: string;
  source?: string;
  reference?: string;
  band: string;
  base: number;
  pay: number;
};
export function letter(i: number): string {
  return (
    (i >= 26 ? letter(Math.floor(i / 26) - 1) : "") +
    String.fromCharCode(65 + (i % 26))
  );
}
export function groups(rows: Line[]) {
  const buckets = new Map<string, Line[]>();
  for (const r of rows) {
    const k = JSON.stringify([r.dest, r.rate, r.road]);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(r);
  }
  const rank = (s: string) =>
    ["KBD", "ATIONG/TEAP", "CMK/NIASO"].indexOf(s) === -1
      ? 3
      : ["KBD", "ATIONG/TEAP", "CMK/NIASO"].indexOf(s);
  return [...buckets.values()]
    .sort(
      ([a], [b]) =>
        b.road - a.road ||
        b.rate - a.rate ||
        rank(a.destination) - rank(b.destination) ||
        a.destination.localeCompare(b.destination) ||
        a.dest.localeCompare(b.dest),
    )
    .map((items, i) => {
      items.sort((a, b) => a.unload.localeCompare(b.unload));
      const { rate, road, destination } = items[0],
        kg = sum(items, (r) => r.kg),
        freight = round(kg, rate),
        travel = safe(road * items.length);
      return {
        letter: letter(i),
        title: `DO ${destination} (${items.length} Unit) harga ${rate % 1000 ? num(rate) : rate / 1000} + ${num(road)}`,
        items,
        kg,
        rate,
        road,
        freight,
        travel,
        subtotal: safe(freight + travel),
        dp: sum(items, (r) => r.dp),
      };
    });
}
export type Issuer = {
  name: string;
  address: string;
  bank: string;
  sign: string;
  role: string;
};
export type Snapshot = Draft & {
  issued: string;
  version: number;
  issuer: Issuer;
  name: string;
  code: string;
  address: string;
  rows: Line[];
  blocks: ReturnType<typeof groups>;
  kg: number;
  base: number;
  gas: number;
  subtotal: number;
  withheld: number;
  deposit: number;
  total: number;
};
export type Preset = {
  id: string;
  mine: string;
  dest: string;
  band: string;
  from: string;
  to: string;
  amp: string;
  gas: string;
  rate: string;
  road: string;
};
export type Data = {
  trips: Trip[];
  catalog: Catalog;
  issuer: Issuer;
  drafts: Draft[];
  issued: Snapshot[];
  period: Period;
  presets: Preset[];
};
export function links(d: Data) {
  const out = {
    mitra: new Map<string, Snapshot>(),
    mine: new Map<string, Snapshot>(),
  };
  for (const doc of d.issued)
    for (const id of doc.ids) out[doc.kind].set(id, doc);
  return out;
}
export function status(r: Trip, l: ReturnType<typeof links>) {
  return !r.verified ? 0 : l.mine.has(r.id) ? 3 : l.mitra.has(r.id) ? 2 : 1;
}
export function eligible(d: Data, f: Draft) {
  const l = links(d);
  return d.trips.filter(
    (t) =>
      within(t, f) &&
      t[f.kind] === f.party &&
      status(t, l) === (f.kind === "mitra" ? 1 : 2),
  );
}
export function validateNumber(d: Data, f: Draft) {
  check(!d.issued.some((x) => x.id === f.id), "Invoice sudah terbit");
  check(
    f.number.trim() &&
      ![...d.issued, ...d.drafts].some(
        (x) =>
          x.kind === f.kind && x.id !== f.id && key(x.number) === key(f.number),
      ),
    "Nomor invoice kosong atau sudah digunakan",
  );
}
export function snapshot(d: Data, f: Draft, issue = false): Snapshot {
  const m = f.kind === "mitra",
    party = find(d.catalog, f.kind, f.party),
    l = links(d);
  check(party, "Pihak tidak ditemukan");
  check(f.ids.length && new Set(f.ids).size === f.ids.length, "Pilih DO unik");
  const allowed = eligible(d, f),
    invalid = f.ids.filter((id) => !allowed.some((t) => t.id === id));
  check(
    !invalid.length,
    "DO tidak memenuhi syarat: " +
      invalid
        .map((id) => d.trips.find((t) => t.id === id)?.no ?? id)
        .join(", "),
  );
  const rows = allowed
    .filter((t) => f.ids.includes(t.id))
    .map((t) => {
      const labels = input(t, d.catalog),
        ref = l.mitra.get(t.id);
      check(
        !Object.keys(parse(labels, d.catalog, t.id, true).errors).length &&
          t.kg !== undefined &&
          Number.isSafeInteger(t.kg),
        `Periksa DO ${t.no}`,
      );
      return {
        ...t,
        labels,
        ...amounts(t),
        dp: !m && Object.hasOwn(f.dp, t.id) ? money(f.dp[t.id]) : t.dp,
        band: category(t.kg!),
        destination: find(d.catalog, "dest", t.dest)!.label,
        source: ref?.id,
        reference: ref?.number,
      } as Line;
    });
  const blocks = m ? [] : groups(rows),
    base = sum(rows, (r) => r.base),
    gas = sum(rows, (r) => r.gas),
    subtotal = m ? safe(base + gas) : sum(blocks, (g) => g.subtotal);
  const tax = m ? 0 : decimal(f.tax, 2);
  check(tax <= 10000, "PPh maksimal 100%");
  const withheld = round(subtotal, tax, 10000),
    deposit = m ? 0 : sum(rows, (r) => r.dp),
    total = subtotal - withheld - deposit;
  check(total >= 0, "Total tagihan negatif");
  if (issue) {
    validateNumber(d, f);
    check(
      date(f.day) && date(f.from) && date(f.to) && f.from <= f.to,
      "Periksa tanggal dan periode",
    );
    check(
      m ? f.bank.trim() && f.owner.trim() && f.account.trim() : f.po.trim(),
      m ? "Lengkapi rekening Mitra" : "Lengkapi PO Ref",
    );
  }
  return structuredClone({
    ...f,
    issued: issue ? new Date().toISOString() : "",
    version: 1,
    issuer: d.issuer,
    name: party.label || party.name,
    code: party.name,
    address: party.address,
    rows,
    blocks,
    kg: sum(rows, (r) => r.kg),
    base,
    gas,
    subtotal,
    withheld,
    deposit,
    total,
  });
}
export function issueDoc(d: Data, f: Draft): Data {
  const doc = snapshot(d, f, true);
  return {
    ...d,
    issued: [doc, ...d.issued],
    drafts: d.drafts.filter((x) => x.id !== f.id),
  };
}
export function saveRows(
  d: Data,
  edits: Record<string, Input>,
  verify: string[] = [],
  unlock: string[] = [],
) {
  const trips = d.trips.slice(),
    l = links(d);
  for (const id of new Set([...Object.keys(edits), ...verify, ...unlock])) {
    const i = trips.findIndex((t) => t.id === id),
      old = trips[i];
    check(!l.mitra.has(id) && !l.mine.has(id) && !old?.archived, "DO terkunci");
    if (unlock.includes(id)) {
      check(old?.verified && !edits[id], "Pilih DO terverifikasi");
      trips[i] = { ...old, verified: false };
      continue;
    }
    check(!old?.verified, "Kembalikan ke draft dahulu");
    const { row, errors } = parse(
      edits[id] ?? input(old, d.catalog),
      d.catalog,
      id,
      verify.includes(id),
    );
    for (const [k, v] of Object.entries(errors))
      throw Error(`${row.no || "DO"} · ${fields[k as Field]}: ${v}`);
    if (i < 0) trips.push(row);
    else trips[i] = { ...row, images: old.images };
  }
  check(
    new Set(trips.map((t) => key(t.no))).size === trips.length,
    "Nomor DO sudah terdaftar",
  );
  return { ...d, trips };
}

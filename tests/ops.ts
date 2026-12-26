import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { draft, seed, demoBank } from "../src/ops/demo";
import {
  amounts,
  category,
  decimal,
  input,
  kgInput,
  issueDoc,
  links,
  money,
  saveRows,
  snapshot,
  status,
  ton,
  within,
} from "../src/ops/domain";
import { build, words } from "../src/ops/pdf";

let d = seed("A");
const [r, b] = d.trips;
const v = input(r, d.catalog);
assert.equal(v.no, "004219");
assert.equal(v.kg, "12.450");
assert.equal(kgInput("14110"), "14.110");
assert.equal(kgInput("14.110"), "14.110");
assert.equal(kgInput("14,110"), "14,110");
assert.equal(kgInput("14.11"), "14.11");
const weighed = saveRows(d, { test: { ...v, no: "0099", kg: "14110" } }, [
  "test",
]).trips.at(-1)!;
assert.equal(weighed.kg, 14110);
assert.equal(input(weighed, d.catalog).kg, "14.110");
assert.equal(
  saveRows(d, { grouped: { ...v, no: "0100", kg: kgInput("14110") } }, [
    "grouped",
  ]).trips.at(-1)?.kg,
  14110,
);
assert.equal(ton(weighed.kg!), "14,110");
assert.equal(amounts(weighed).pay, 5607820);
assert.equal(money("5.607.820"), 5607820);
for (const s of ["1.2,3", "1.2222", "-1"]) assert.throws(() => decimal(s));
assert.throws(() => money("1.23"));
assert.deepEqual([11999, 12000, 12999, 13000, 14999, 15000].map(category), [
  "< 12 TON",
  "≥ 12 - < 13 TON",
  "≥ 12 - < 13 TON",
  "≥ 13 - < 15 TON",
  "≥ 13 - < 15 TON",
  "≥ 15 TON",
]);
assert.deepEqual(
  ["16", "17", "18", "19"].map((x) =>
    within({ ...r, load: "2025-01-01", unload: "2026-10-" + x }, d.period),
  ),
  [false, true, true, false],
);
for (const patch of [
  { unload: "2026-02-30" },
  { load: "2026-12-01" },
  { kg: "0" },
  { kg: "14.11" },
  { kg: "1.23.456" },
  { kg: "14,110" },
  { kg: "14110.5" },
  { road: "" },
  { rate: "0" },
  { gas: "-1" },
  { no: " 004219 " },
])
  assert.throws(() =>
    saveRows(d, { new: { ...v, no: "4219", ...patch } }, ["new"]),
  );
assert.throws(() =>
  saveRows(d, { x: { ...v, no: "abc" }, y: { ...v, no: " ABC " } }),
);
assert.throws(() =>
  saveRows({ ...d, trips: [{ ...r, archived: true }] }, { x: { ...v } }),
);
const extra = saveRows(d, { new: { ...v, no: "4219" } });
assert.equal(
  saveRows(extra, { new: { ...v, no: "4219" } }, ["new"]).trips.at(-1)
    ?.verified,
  true,
);
const m = { ...draft(d, "mitra", "Hendro", "m"), ...demoBank };
assert.throws(() => issueDoc({ ...d, drafts: [{ ...m, id: "other" }] }, m));
assert.throws(() => issueDoc(d, { ...m, ids: [r.id, r.id] }));
assert.throws(() => issueDoc(d, { ...m, ids: [] }));
assert.throws(() =>
  issueDoc({ ...d, trips: [{ ...r, road: undefined }] }, { ...m, ids: [r.id] }),
);
assert.equal(
  snapshot({ ...d, drafts: [m] }, { ...m, day: "2026-11-20" }).rows.length,
  3,
);
const ready = () => d.trips.filter((t) => status(t, links(d)) === 2).length;
assert.throws(() => issueDoc(d, { ...m, bank: "" }));
assert.throws(() => issueDoc(d, { ...m, ids: [r.id, b.id] }));
assert.throws(() =>
  issueDoc(d, { ...draft(d, "mine", "AJC", "bad"), ids: [r.id] }),
);
assert.equal(snapshot(d, m).account, "000123456");
assert.equal(ready(), 0);
d = issueDoc(d, m);
assert.equal(ready(), 3);
assert.equal(draft(d, "mine", "AJC", "aj").ids.length, 2);
assert.equal(draft(d, "mine", "SAS", "sa").ids.length, 1);
assert.throws(() => issueDoc(d, m));
assert.throws(() => issueDoc(d, { ...m, id: "stale", number: "other" }));
assert.throws(() => saveRows(d, { [r.id]: v }));
assert.throws(() => saveRows(d, {}, [], [r.id]));
d = issueDoc(d, { ...draft(d, "mitra", "Riko", "b"), ...demoBank });
const aj = draft(d, "mine", "AJC", "a");
assert.throws(() => issueDoc(d, { ...aj, ids: d.trips.map((x) => x.id) }));
const a = snapshot(d, aj, true);
assert.deepEqual([a.rows.length, a.blocks.length, a.kg], [5, 4, 67380]);
assert.equal(a.blocks.find((g) => g.items.length === 2)?.kg, 25590);
assert.equal(
  a.rows.some((r) => r.labels.mine === "SAS"),
  false,
);
const done = issueDoc(d, aj);
assert.throws(() => issueDoc(done, { ...aj, id: "repeat", number: "099" }));
assert.throws(() => saveRows(done, { [r.id]: v }));
done.catalog.mitra[0].name = "Renamed";
assert.equal(done.issued[0].rows[0].labels.mitra, "Hendro");
assert.equal(done.issued.at(-1)?.name, "Hendro");
assert.equal(done.issued.at(-1)?.account, "000123456");
assert.ok(build(a).output().includes("PDF"));
const B = seed("B"),
  C = seed("C");
const partner = snapshot(
  B,
  { ...draft(B, "mitra", "Hendro", "p"), ...demoBank, owner: "Hendro" },
  true,
);
assert.deepEqual(
  [partner.rows[0].pay, partner.kg, partner.base, partner.gas, partner.total],
  [5607820, 392230, 137663100, 16600000, 154263100],
);
const customer = draft(C, "mine", "AJC", "c"),
  f = snapshot(C, customer, true);
assert.deepEqual(
  f.blocks.map((g) => g.subtotal),
  [9105600, 62262900, 155416200, 5022500, 4611500, 9085000],
);
assert.deepEqual(
  [f.kg, f.subtotal, f.withheld, f.total],
  [694870, 245503700, 4910074, 240593626],
);
assert.equal(
  words(f.total),
  "Dua Ratus Empat Puluh Juta Lima Ratus Sembilan Puluh Tiga Ribu Enam Ratus Dua Puluh Enam Rupiah",
);
assert.equal(
  snapshot(C, { ...customer, dp: { [customer.ids[0]]: "100.000" } }).total,
  240493626,
);
assert.throws(() =>
  snapshot(C, { ...customer, dp: { [customer.ids[0]]: "999999999" } }),
);
assert.equal(
  f.blocks.reduce((n, g) => n + g.freight, 0),
  208461000,
);
assert.equal(
  f.blocks.reduce((n, g) => n + g.travel, 0),
  37042700,
);
assert.throws(() => build({ ...f, ids: f.ids.slice(1) }));
for (const [file, doc, pages] of [
  ["Mitra-Hendro-172", partner, 1],
  ["Tambang-AJC-073", f, 3],
] as const) {
  const pdf = build(doc);
  writeFileSync(`docs/${file}.pdf`, Buffer.from(pdf.output("arraybuffer")));
  console.log(file, pdf.getNumberOfPages(), doc.total);
  assert.equal(pdf.getNumberOfPages(), pages);
}
const dir = mkdtempSync(join(tmpdir(), "ojs-"));
console.log(dir);
const big = seed("C");
big.catalog.mine[0].label = "PT Angkutan Nusantara " + "Sejahtera ".repeat(12);
big.trips = Array.from({ length: 125 }, (_, i) => ({
  ...big.trips[0],
  id: "t" + i,
  no: "00000" + i,
}));
big.issued = [];
const bp = { ...draft(big, "mitra", "Hendro", "large"), ...demoBank };
const readyBig = issueDoc(big, bp);
const bf = draft(readyBig, "mine", "AJC", "big");
const large = build(snapshot(readyBig, bf, true));
const landscape = build(readyBig.issued[0]);
const single = build(snapshot(readyBig, { ...bf, ids: ["t0"] }, true));
assert.equal(single.getNumberOfPages(), 2);
assert.ok(large.getNumberOfPages() >= 5 && landscape.getNumberOfPages() >= 3);
big.trips = big.trips.slice(0, 28).map((r, i) => ({ ...r, rate: r.rate! + i }));
const multiple = issueDoc(big, { ...bp, ids: big.trips.map((t) => t.id) });
const many = build(
  snapshot(multiple, draft(multiple, "mine", "AJC", "many"), true),
);
for (const [name, doc] of Object.entries({
  large,
  landscape,
  single,
  many,
  ajc: build(a),
})) {
  writeFileSync(
    join(dir, name + ".pdf"),
    Buffer.from(doc.output("arraybuffer")),
  );
}

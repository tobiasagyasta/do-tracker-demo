import {
  eligible,
  issueDoc,
  key,
  type Data,
  type Party,
  type Draft,
  type Entry,
} from "./domain";
export const scenarios = {
  A: "A · Presentasi",
  B: "B · Mitra 30 DO",
  C: "C · Tambang 53 DO",
};
export type Scenario = keyof typeof scenarios;
const entries = (...names: string[]): Entry[] =>
  names.map((s) => {
    const [name, label = "", address = ""] = s.split("|");
    return { id: name, name, label, address };
  });
export function draft(d: Data, kind: Party, party: string, id: string): Draft {
  const used = [...d.drafts, ...d.issued].filter((x) => x.kind === kind);
  let n = kind === "mitra" ? 172 : 73;
  while (used.some((x) => key(x.number) === String(n).padStart(3, "0"))) n++;
  const f = {
    id,
    kind,
    party,
    ...d.period,
    number: String(n).padStart(3, "0"),
    day: d.period.to,
    bank: "",
    account: "",
    owner: "",
    po: "Tambang",
    tax: "2",
    dp: {},
    ids: [],
  };
  return { ...f, ids: eligible(d, f).map((t) => t.id) };
}
export const demoBank = {
  bank: "Bank Simulasi",
  owner: "Contoh Mitra",
  account: "000123456",
};
export function seed(s: Scenario): Data {
  const from = "2026-10-17",
    to = "2026-10-18";
  let d: Data = {
    period: { from, to },
    catalog: {
      mitra: entries("Hendro", "Riko"),
      driver: entries("Budi", "Rizal", "Hendra", "Dedi", "Agus"),
      plate: entries(
        "BH 8101 AA",
        "BH 8102 BB",
        "BH 8103 CC",
        "BH 8104 DD",
        "BH 8105 EE",
      ),
      mine: entries(
        "AJC|PT Anugerah Jambi Coalindo|Jl. Contoh No. 10, Jambi (Simulasi)",
        "SAS|PT Sinar Anugerah Sukses |Jambi (Simulasi)",
      ),
      dest: entries("KBD|KBD", "CMK|CMK/NIASO", "ATIONG|ATIONG/TEAP"),
    },
    issuer: {
      name: "PT Ombur Jadesi Sejahtera",
      address: "Jl. Simulasi No. 1, Jambi\noperasional@example.invalid",
      bank: "Bank Simulasi 00000001 a.n. OJS (Demo)",
      sign: "Yessy Herawati",
      role: "Direktur",
    },
    trips: [],
    drafts: [],
    issued: [],
    presets: [
      {
        id: "p1",
        mine: "SAS",
        dest: "CMK",
        band: "≥ 13 - < 15 TON",
        from,
        to,
        amp: "321000",
        gas: "700000",
        rate: "300000",
        road: "714300",
      },
    ],
  };
  function add(
    no: string,
    kg: number,
    mitra = "Hendro",
    mine = "AJC",
    dest = "KBD",
    amp = 362000,
    road = 714300,
    rate = 300000,
  ) {
    const i = d.trips.length,
      j = (i === 2 ? 0 : i) % 5;
    d.trips.push({
      id: s + no,
      no,
      kg,
      mitra,
      mine,
      dest,
      amp,
      gas: amp === 362000 ? 500000 : 700000,
      rate,
      road,
      dp: 0,
      load: from,
      unload: i < 2 ? from : to,
      verified: true,
      plate: d.catalog.plate[j].id,
      driver: d.catalog.driver[j].id,
    });
  }
  if (s === "A") {
    add("004219", 12450);
    add("004220", 13140, "Riko");
    add("004221", 15040, "Hendro", "AJC", "KBD", 362000, 510500);
    add("004222", 13640, "Hendro", "SAS", "CMK", 321000);
    add("004223", 13750, "Riko", "AJC", "CMK");
    add("004224", 13000, "Riko", "AJC", "KBD", 362000, 714300, 310000);
  } else if (s === "B") {
    const weights = [
      14110, 13190, 13640, 13810, 14110, 14630, 13420, 13350, 13750, 13870,
      13190, 12970, 11220, 10530, 10720, 11780, 11040, 12640, 13010, 13620,
      12530, 12850, 13060, 13490, 14630, 14320, 12330, 13740, 13050, 13630,
    ];
    weights.forEach((kg, i) =>
      add(
        String(220001 + i),
        kg,
        "Hendro",
        "AJC",
        "KBD",
        [2, 3, 19, 20, 23].includes(i + 1)
          ? 321000
          : [18, 21, 22].includes(i + 1)
            ? 320000
            : 362000,
      ),
    );
  } else {
    const balanced = (kg: number, n: number) =>
      Array.from(
        { length: n },
        (_, i) => Math.floor(kg / n) + Number(i < kg % n),
      );
    [
      [12450, 13140],
      balanced(176590, 13),
      balanced(437100, 34),
      [15040],
      [13670],
      [14160, 12720],
    ].forEach((arr, i) =>
      arr.forEach((kg) => {
        const j = d.trips.length;
        add(
          ["111623", "111620"][j] ?? String(112000 + j),
          kg,
          j % 2 ? "Riko" : "Hendro",
          "AJC",
          ["KBD", "ATIONG", "CMK"][i % 3],
          362000,
          i < 3 ? 714300 : 510500,
        );
      }),
    );
    for (const m of d.catalog.mitra)
      d = issueDoc(d, {
        ...draft(d, "mitra", m.id, "seed" + m.id),
        ...demoBank,
        owner: m.name,
      });
  }
  return d;
}

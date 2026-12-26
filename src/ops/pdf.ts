import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format, parseISO } from "date-fns";
import { id } from "date-fns/locale";
import { formatRupiahTerbilang } from "../lib/format";
import { check, rp, sum, ton, type Snapshot } from "./domain";

export const words = (n: number) =>
  formatRupiahTerbilang(n).replace(/\b[a-z]/g, (s) => s.toUpperCase());
const day = (s: string, short = false) =>
  s
    ? format(parseISO(s), short ? "dd-MMM" : "d MMMM yyyy", { locale: id })
    : "-";
const dash = (n: number) => (n ? rp(n) : "-");
export function build(f: Snapshot) {
  const partner = f.kind === "mitra",
    p = new jsPDF({
      orientation: partner ? "landscape" : "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
  const details = partner ? f.rows : f.blocks.flatMap((g) => g.items);
  const source = new Map(f.rows.map((r) => [r.id, r.kg]));
  const printed = new Map(details.map((r) => [r.id, r.kg]));
  check(
    f.ids.length &&
      new Set(f.ids).size === f.ids.length &&
      details.length === f.ids.length &&
      f.rows.length === f.ids.length &&
      f.ids.every((i) => source.has(i) && printed.get(i) === source.get(i)) &&
      sum(details, (r) => r.kg) === f.kg &&
      f.blocks.every((g) => sum(g.items, (r) => r.kg) === g.kg),
    "Rekonsiliasi DO atau tonase gagal",
  );
  if (partner) mitra(p, f);
  else {
    tambang(p, f);
    photoAppendix(p, f);
  }
  const pages = p.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    p.setPage(i);
    p.setFont("helvetica", "bold")
      .setFontSize(8)
      .text(
        `${f.issued ? "" : "DRAFT   /   "}SIMULASI     ${i} / ${pages}`,
        partner ? 287 : 195,
        partner ? 204 : 290,
        { align: "right" },
      );
  }
  return p;
}
function photoAppendix(p: jsPDF, f: Snapshot) {
  const rows = f.blocks.flatMap((g) => g.items);
  const count = rows.reduce((n, row) => n + (row.images?.length ?? 0), 0);
  if (!count) return;
  let sequence = 0;
  for (const row of rows) {
    for (const image of row.images ?? []) {
      sequence++;
      check(
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image.data) &&
          image.width > 0 &&
          image.height > 0,
        `Foto DO ${row.no} tidak valid`,
      );
      p.addPage("a4", "portrait");
      p.setFont("helvetica", "bold")
        .setFontSize(11)
        .text(`LAMPIRAN FOTO - INVOICE ${f.number}`, 15, 17);
      p.setLineWidth(0.2).line(15, 21, 195, 21);
      p.setFontSize(10).text(`Bukti DO: ${row.no}`, 15, 30);
      p.setFont("helvetica", "normal")
        .setFontSize(8)
        .text(
          `No. Polisi: ${row.labels.plate}   |   Foto ${sequence} dari ${count}`,
          15,
          36,
        );
      const fit = Math.min(180 / image.width, 238 / image.height);
      const width = image.width * fit,
        height = image.height * fit;
      p.addImage(
        image.data,
        "JPEG",
        105 - width / 2,
        42 + (238 - height) / 2,
        width,
        height,
        undefined,
        "FAST",
      );
    }
  }
}
function mitra(p: jsPDF, f: Snapshot) {
  const title = p
    .setFont("helvetica", "bold")
    .setFontSize(11)
    .splitTextToSize(
      "INVOICE HAULING BATUBARA MITRA " + f.name.toUpperCase(),
      275,
    );
  p.text(title, 148.5, 11, { align: "center" });
  const header = p
    .setFontSize(8)
    .setFont("helvetica", "normal")
    .splitTextToSize(
      `Tanggal     : ${day(f.day)}\nInvoice      : ${f.number}\nKepada     : ${f.issuer.name}`,
      270,
    );
  const top = 12 + title.length * 4.5;
  p.text(header, 10, top);
  const bank = p.splitTextToSize(
    `Bank                         : ${f.bank}\nNomor Rekening     : ${f.account}\nAtas Nama               : ${f.owner}`,
    265,
  );
  const widths = [8, 17, 23, 24, 15, 15, 13, 18, 20, 29, 23, 25, 20, 27];
  const span = (content: string) => ({ content, rowSpan: 2 });
  const total = [
    "",
    "",
    "",
    "TOTAL",
    "",
    "",
    "",
    "",
    ton(f.kg),
    "",
    "",
    rp(f.base),
    rp(f.gas),
    rp(f.total),
  ];
  autoTable(p, {
    startY: top + header.length * 3.5,
    margin: { left: 10, right: 10, top: 10, bottom: 17 + bank.length * 3.5 },
    theme: "grid",
    rowPageBreak: "avoid",
    styles: {
      fontSize: 7.2,
      textColor: 0,
      lineColor: 0,
      lineWidth: 0.13,
      cellPadding: { top: 0.45, bottom: 0.45, left: 0.6, right: 0.6 },
      valign: "middle",
      halign: "center",
    },
    headStyles: { fillColor: 237, textColor: 0, halign: "center" },
    footStyles: { fillColor: 240, textColor: 0 },
    showFoot: "lastPage",
    columnStyles: Object.fromEntries(
      widths.map((cellWidth, i) => [
        i,
        { cellWidth, halign: i >= 10 || i === 8 ? "right" : "center" },
      ]),
    ),
    head: [
      [
        ...["No", "Nomor DO", "No Polisi", "SUPIR"].map(span),
        { content: "Tanggal", colSpan: 2 },
        { content: "LOKASI", colSpan: 2 },
        ...[
          "Netto Tonase",
          "Kategori",
          "Amprah Mobil",
          "Total Amprah",
          "Pijak Gas",
          "Total Pembayaran",
        ].map(span),
      ],
      ["Muat", "Bongkar", "Muat", "Bongkar"],
    ],
    didParseCell: ({ section, column, cell }) => {
      if (section === "foot" && column.index >= 8) cell.styles.halign = "right";
    },
    body: f.rows.map((r, i) => [
      i + 1,
      r.no,
      r.labels.plate,
      r.labels.driver,
      day(r.load, true),
      day(r.unload, true),
      r.labels.mine,
      r.labels.dest,
      ton(r.kg),
      r.band.replace("≥", ">="),
      rp(r.amp),
      rp(r.base),
      rp(r.gas),
      rp(r.pay),
    ]),
    foot: [total],
  });
  const y = (p as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY;
  p.setFont("helvetica", "bold")
    .setFontSize(8)
    .text("KETERANGAN", 10, y + 5)
    .setFont("helvetica", "normal")
    .text(bank, 10, y + 9);
}
function tambang(p: jsPDF, f: Snapshot) {
  let y = 0,
    widths = [7, 80, 21, 25, 20, 27],
    stripe = false;
  p.setDrawColor(0).setLineWidth(0.18);
  function font(bold = false, size = 8) {
    return p.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
  }
  function wrap(text: string, width: number): string[] {
    return p.splitTextToSize(text, width);
  }
  function row(
    values: string[],
    height: number,
    bold = false,
    header = false,
    measure = false,
  ) {
    font(bold);
    const lines = values.map((v, i) => wrap(v, widths[i] - 2));
    const h = Math.max(
      height,
      Math.max(...lines.map((a) => a.length)) * 3.3 + 1,
    );
    if (measure) return h;
    if (header || stripe)
      p.setFillColor(header ? "#e5e5e5" : "#f6f6f6").rect(15, y, 180, h, "F");
    stripe = !stripe;
    let x = 15;
    lines.forEach((a, i) => {
      const w = widths[i],
        center = header || i === 0,
        right = i > 1 && !center;
      p.line(x, y, x, y + h);
      p.text(
        a,
        center ? x + w / 2 : right ? x + w - 1 : x + 1,
        y + (h - a.length * 3.3) / 2 + 2.7,
        { align: center ? "center" : right ? "right" : "left" },
      );
      x += w;
    });
    p.line(x, y, x, y + h);
    if (header) p.rect(15, y, 180, h);
    y += h;
    return h;
  }
  function end() {
    p.line(15, y, 195, y);
  }
  function summary(next = false) {
    if (next) p.addPage();
    font(true, 12);
    const company = wrap(f.issuer.name.toUpperCase(), 96);
    p.text(company, 15, 14);
    let left = 15 + company.length * 5;
    const address = font().splitTextToSize(f.issuer.address, 95);
    p.text(address, 15, left);
    left += address.length * 3.4 + 5;
    font(true, 17)
      .rect(119, 9, 76, 10)
      .text("INVOICE", 157, 16, { align: "center" });
    const meta = font().splitTextToSize(
      `Tanggal        : ${day(f.day)}\nNo. Invoice  : ${f.number}\nPO Ref         : ${f.po}`,
      76,
    );
    p.text(meta, 119, 25);
    const recipient = font(true, 9).splitTextToSize(
      `Kepada,\n${f.name}\n${f.address}`,
      97,
    );
    p.text(recipient, 15, left);
    y = Math.max(48, left + recipient.length * 3.8 + 2, 27 + meta.length * 3.4);
    row(
      ["No", "Keterangan", "Tonase", "Harga Satuan", "DP Sewa", "Jumlah"],
      7,
      true,
      true,
    );
  }
  function signature() {
    font().text("Hormat Kami,", 123, y + 6);
    const name = font(true).splitTextToSize(f.issuer.name, 72);
    p.text(name, 123, y + 10);
    font(true).text(f.issuer.sign, 123, y + 26 + name.length * 3.4);
    font().text(f.issuer.role, 123, y + 30 + name.length * 3.4);
  }
  summary();
  const terbilang = font(true).splitTextToSize(
    "Terbilang : " + words(f.total),
    176,
  );
  const bank = font().splitTextToSize(f.issuer.bank, 179);
  const signHeight =
    31 + font(true).splitTextToSize(f.issuer.name, 72).length * 3.4;
  const reserve = 47 + signHeight + (terbilang.length + bank.length) * 3.5;
  for (const [i, g] of f.blocks.entries()) {
    const data = [
      [g.letter, g.title, "", "", "", ""],
      [
        "",
        "Total Tonase (Rincian Terlampir)",
        ton(g.kg),
        rp(g.rate),
        g.dp ? rp(g.dp) : "",
        rp(g.freight),
      ],
      ["", "Uang Jalan", String(g.items.length), rp(g.road), "", rp(g.travel)],
      ["", "", "", "Sub Total", "", rp(g.subtotal)],
    ];
    const h = data.reduce(
      (n, a, j) => n + row(a, 5.4, j === 0 || j === 3, false, true),
      0,
    );
    if (y + h + (i === f.blocks.length - 1 ? reserve : 0) > 282) {
      end();
      summary(true);
    }
    data.forEach((a, j) => row(a, 5.4, j === 0 || j === 3));
  }
  row(["", "Total Tonase", ton(f.kg), "", "", ""], 6, true);
  end();
  [
    ["SUBTOTAL", rp(f.subtotal)],
    [`Pajak PPh.23 (${f.tax}%)`, rp(f.withheld)],
    ["Subtotal Setelah Potong Pajak", rp(f.subtotal - f.withheld)],
    ["DP Sewa Truk", dash(f.deposit)],
    ["TOTAL", rp(f.total)],
  ].forEach(([label, v], i) => {
    font(i === 4, 8.5)
      .text(label, 157, y + 4.2, { align: "right" })
      .rect(160, y, 35, 6)
      .text(v, 194, y + 4.2, { align: "right" });
    y += 6;
  });
  y += 3;
  const box = terbilang.length * 3.5 + 4;
  font(true)
    .rect(15, y, 180, box)
    .text(terbilang, 105, y + 4.5, { align: "center" });
  y += box + 4;
  font().text(bank, 15, y);
  y += bank.length * 3.5;
  signature();
  widths = [9, 99, 25, 22, 25];
  function attachment() {
    p.addPage();
    const title = font(true, 10).splitTextToSize(
      `Lampiran 1 - Invoice ${f.number}`,
      180,
    );
    p.text(title, 15, 13);
    y = 14 + title.length * 4.2;
    row(["No", "Keterangan", "No DO", "Tonase", "DP Sewa"], 8, true, true);
  }
  attachment();
  for (const g of f.blocks) {
    const heading = [g.letter, g.title, "", "", ""];
    g.items.forEach((r, i) => {
      const detail = [
        String(i + 1),
        `Pembayaran SPB No. ${r.no} - No.Pol. ${r.labels.plate}`,
        r.no,
        ton(r.kg),
        r.dp ? rp(r.dp) : "",
      ];
      const need =
        row(detail, 6.4, false, false, true) +
        (i === 0 ? row(heading, 6.4, true, false, true) : 0) +
        (i === g.items.length - 1 ? 6.4 : 0);
      if (y + need > 278) {
        end();
        attachment();
        if (i) row(heading, 6.4, true);
      }
      if (!i) row(heading, 6.4, true);
      row(detail, 6.4);
    });
    row(["", "Sub Total", "", ton(g.kg), ""], 6.4, true);
  }
  if (y + 7 + signHeight > 282) {
    end();
    attachment();
  }
  row(["", "Total Tonase", "", ton(f.kg), ""], 7, true);
  end();
  signature();
}

"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Mountain,
  RotateCcw,
  Table2,
  ReceiptText,
  Factory,
  Database,
  CalendarRange,
  Search,
  Calculator,
  Boxes,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { hydrate, useOps, useStorage } from "./store";
import { scenarios, type Scenario } from "./demo";
import { within, type Data } from "./domain";
import Invoices from "./invoices";
import MasterData from "./master";
import "./workspace.css";

const Grid = dynamic(() => import("./grid"), {
  ssr: false,
  loading: () => <p>Memuat lembar kerja…</p>,
});
const routes = [
  ["delivery-order", "Delivery Order", Table2],
  ["invoice-mitra", "Invoice Mitra", ReceiptText],
  ["invoice-tambang", "Invoice Tambang", Factory],
  ["master-data", "Master Data", Database],
] as const;
export default function Workspace() {
  const path = usePathname(),
    account = path === "/accounting",
    route = routes.find(([url]) => path.endsWith("/" + url)) ?? routes[0];
  const { ready, error } = useStorage(),
    { active, sets, switchTo } = useOps();
  useEffect(() => {
    void hydrate();
  }, []);
  if (!ready) return <div className="p-5">Memuat Operasional…</div>;
  return (
    <div className="ops">
      <header>
        <strong>
          <Mountain size={24} /> OJS
        </strong>
        <Link href="/operasional" className={!account ? "on" : ""}>
          <Boxes />
          Operasional
        </Link>
        <Link href="/accounting" className={account ? "on" : ""}>
          <Calculator />
          Accounting
        </Link>
        <span className="push" /> <small>Mode Demo</small>
        <select
          aria-label="Mode Demo"
          value={active}
          onChange={(e) => switchTo(e.target.value as Scenario)}
        >
          {Object.entries(scenarios).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          onClick={() => {
            if (
              confirm(
                `Reset Demo ${active}? Semua perubahan pada skenario ini akan hilang.`,
              )
            ) {
              switchTo(active, true);
              location.reload();
            }
          }}
        >
          <RotateCcw /> Reset Demo
        </Button>
      </header>
      {error && <div className="warn">{error}</div>}
      {account ? (
        <main>
          <h1>Modul Accounting belum tersedia</h1>
          <Link href="/operasional">Kembali ke Operasional</Link>
        </main>
      ) : (
        <>
          <nav>
            {routes.map(([url, title, Icon]) => (
              <Link
                className={route[0] === url ? "on" : ""}
                key={url}
                href={"/operasional/" + url}
              >
                <Icon />
                {title}
              </Link>
            ))}
            {/* <Link className="push" href="/dashboard">
              Prototipe lama ↗
            </Link> */}
          </nav>
          <Surface key={active + path} route={route} d={sets[active]!} />
        </>
      )}
    </div>
  );
}
function Surface({ route, d }: { route: (typeof routes)[number]; d: Data }) {
  const [q, search] = useState(""),
    update = useOps((s) => s.update);
  const master = route[0] === "master-data",
    grid = route[0] === "delivery-order";
  const inPeriod = d.trips.filter((t) => within(t, d.period)).length;
  return (
    <main>
      <div className="bar">
        <h1>{route[1]}</h1>
        {!master && (
          <>
            <span className="pill">{inPeriod} DO</span>
            <div className="push" />
            <label className="search">
              <Search />
              <input
                placeholder={
                  grid ? "Cari DO, polisi, supir…" : "Cari pihak atau invoice…"
                }
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <CalendarRange />
            Tanggal Bongkar
            {(["from", "to"] as const).map((k) => (
              <input
                key={k}
                aria-label={k === "from" ? "Mulai" : "Sampai"}
                type="date"
                value={d.period[k]}
                onChange={(e) => {
                  const v = e.target.value;
                  update((d) => ({ ...d, period: { ...d.period, [k]: v } }));
                }}
              />
            ))}
            <button
              onClick={() => {
                search("");
                update((d) => ({
                  ...d,
                  period: { from: "2026-10-17", to: "2026-10-18" },
                }));
              }}
            >
              Reset periode
            </button>
          </>
        )}
      </div>
      {!master &&
        (!d.period.from || !d.period.to || d.period.from > d.period.to) && (
          <p className="warn">Periksa periode Tanggal Bongkar.</p>
        )}
      {grid ? (
        <Grid d={d} q={q} />
      ) : master ? (
        <MasterData d={d} />
      ) : (
        <Invoices
          d={d}
          q={q}
          kind={route[0] === "invoice-mitra" ? "mitra" : "mine"}
        />
      )}
    </main>
  );
}

"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { seed, type Scenario } from "./demo";
import { issueDoc, validateNumber, type Draft, type Data } from "./domain";
import { MAX_WORKSPACE_BYTES } from "./evidence";

type Workspace = { active: Scenario; sets: Partial<Record<Scenario, Data>> };
type State = Workspace & {
  switchTo: (s: Scenario, reset?: boolean) => void;
  update: (fn: (d: Data) => Data) => void;
  commit: (f: Draft, issue: boolean) => void;
};
export const useStorage = create<{
  ready: boolean;
  error: string;
  legacy: { id: string; no: string }[];
}>(() => ({ ready: false, error: "", legacy: [] }));
let blocked = false;
const failed = () =>
  useStorage.setState({
    error: "Penyimpanan lokal gagal. Perubahan hanya tersedia di tab ini.",
  });
export const useOps = create<State>()(
  persist(
    (set, get) => ({
      active: "A",
      sets: {},
      switchTo: (s, reset) =>
        set((st) => ({
          active: s,
          sets: { ...st.sets, [s]: reset ? seed(s) : (st.sets[s] ?? seed(s)) },
        })),
      update: (fn) =>
        set((st) => ({
          sets: { ...st.sets, [st.active]: fn(st.sets[st.active]!) },
        })),
      commit: (f, issue) =>
        get().update((d) => {
          if (issue) {
            const next = issueDoc(d, f);
            if (
              JSON.stringify({
                ...get().sets,
                [get().active]: next,
              }).length > MAX_WORKSPACE_BYTES
            )
              throw Error(
                "Foto melebihi kapasitas penyimpanan demo. Kurangi foto sebelum menerbitkan invoice.",
              );
            return next;
          }
          validateNumber(d, f);
          return {
            ...d,
            drafts: [
              structuredClone(f),
              ...d.drafts.filter((x) => x.id !== f.id),
            ],
          };
        }),
    }),
    {
      name: "ojs-operasional-demo-v2",
      version: 2,
      skipHydration: true,
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => {
          try {
            if (!blocked) localStorage.setItem(k, v);
          } catch {
            failed();
          }
        },
        removeItem: (k) => localStorage.removeItem(k),
      })),
      partialize: ({ sets, active }) => ({ sets, active }),
      migrate: (old, v) => {
        if (v !== 1) throw Error("Versi tidak dikenal");
        const w = old as Workspace;
        for (const d of Object.values(w.sets)) d.presets ??= [];
        return w;
      },
      onRehydrateStorage: () => (_, error) => {
        if (error) {
          blocked = true;
          failed();
        }
      },
    },
  ),
);
export async function hydrate() {
  if (useStorage.getState().ready) return;
  await useOps.persist.rehydrate();
  const st = useOps.getState();
  if (!st.sets[st.active]) st.switchTo(st.active);
  try {
    const legacy = JSON.parse(
      localStorage.getItem("do-tracker-demo-store") ?? "null",
    )?.state;
    if (legacy)
      useStorage.setState({
        legacy: (legacy.deliveryOrders ?? []).map(
          (r: { id: string; doNumber: string }) => ({
            id: r.id,
            no: r.doNumber,
          }),
        ),
      });
  } catch {
    failed();
  }
  useStorage.setState({ ready: true });
}

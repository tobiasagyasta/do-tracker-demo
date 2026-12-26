"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";

import { QuickCreatePartner } from "@/components/partners/quick-create-partner";
import { StoreLoading } from "@/components/store-loading";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTonnage } from "@/lib/delivery-orders";
import {
  generateNextDeliveryOrderNumber,
  normalizeVehiclePlate,
} from "@/lib/delivery-order-creation";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  selectDeliveryOrderTransactions,
  selectDeliveryOrderDraft,
  selectDeliveryOrders,
  selectHasHydrated,
  selectPartners,
  selectSaveDeliveryOrderDraft,
  selectClearDeliveryOrderDraft,
} from "@/stores/demo-store";
import { useDemoStore } from "@/stores/demo-store-provider";
import type { CreateDeliveryOrderWithTransactionsInput } from "@/types/delivery-order";
import type { Partner } from "@/types/partner";

type SubmitMode = "detail" | "again";
type ParentField =
  | "customerName"
  | "partnerId"
  | "originMine"
  | "destinationPort"
  | "salesRatePerTon"
  | "roadMoney"
  | "partnerRatePerTon"
  | "gasMoney";
export type TransactionField =
  | "transactionNumber"
  | "truckPlate"
  | "driverName"
  | "loadingDate"
  | "unloadingDate"
  | "loadingLocation"
  | "unloadingLocation"
  | "tonnage"
  | "category"
  | "salesRatePerTon"
  | "roadMoney"
  | "partnerRatePerTon"
  | "gasMoney";
type DefaultRateField = Extract<
  ParentField,
  "salesRatePerTon" | "roadMoney" | "partnerRatePerTon" | "gasMoney"
>;

export interface FormState {
  customerName: string;
  partnerId: string;
  originMine: string;
  destinationPort: string;
  salesRatePerTon: string;
  roadMoney: string;
  partnerRatePerTon: string;
  gasMoney: string;
}

export interface TransactionRow {
  clientId: string;
  transactionNumber: string;
  truckPlate: string;
  driverName: string;
  loadingDate: string;
  unloadingDate: string;
  loadingLocation: string;
  unloadingLocation: string;
  tonnage: string;
  category: string;
  salesRatePerTon: string;
  roadMoney: string;
  partnerRatePerTon: string;
  gasMoney: string;
}

type FieldErrors = Partial<Record<ParentField, string>>;
export type TransactionErrors = Record<
  string,
  Partial<Record<TransactionField, string>>
>;

const TransactionGrid = dynamic(() => import("./transaction-grid"), {
  ssr: false,
});

const today = new Date().toISOString().slice(0, 10);

const initialForm: FormState = {
  customerName: "",
  partnerId: "",
  originMine: "",
  destinationPort: "",
  salesRatePerTon: "",
  roadMoney: "0",
  partnerRatePerTon: "",
  gasMoney: "0",
};

export function DeliveryOrderCreateFormStore() {
  const router = useRouter();
  const hasHydrated = useDemoStore(selectHasHydrated);
  const orders = useDemoStore(selectDeliveryOrders);
  const existingTransactions = useDemoStore(selectDeliveryOrderTransactions);
  const partners = useDemoStore(selectPartners);
  const persistedDraft = useDemoStore(selectDeliveryOrderDraft);
  const saveDeliveryOrderDraft = useDemoStore(selectSaveDeliveryOrderDraft);
  const clearDeliveryOrderDraft = useDemoStore(selectClearDeliveryOrderDraft);
  const createDeliveryOrderWithTransactions = useDemoStore(
    (state) => state.createDeliveryOrderWithTransactions,
  );
  const [form, setForm] = useState<FormState>(initialForm);
  const [rows, setRows] = useState<TransactionRow[]>(() => [
    createEmptyRow(initialForm),
  ]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [partnerSearch, setPartnerSearch] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitMode, setSubmitMode] = useState<SubmitMode | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [editingDraft, setEditingDraft] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);
  const quickCreateTriggerRef = useRef<HTMLButtonElement | null>(null);

  const activePartners = useMemo(
    () => partners.filter((partner) => partner.isActive),
    [partners],
  );
  const filteredPartners = useMemo(() => {
    const query = partnerSearch.trim().toLocaleLowerCase("id-ID");
    return query === ""
      ? activePartners
      : activePartners.filter((partner) =>
          [partner.name, partner.code].some((value) =>
            value.toLocaleLowerCase("id-ID").includes(query),
          ),
        );
  }, [activePartners, partnerSearch]);
  const selectedPartner = partners.find(
    (partner) => partner.id === form.partnerId,
  );
  const lastOrder = orders[0];
  const doNumberPreview = generateNextDeliveryOrderNumber(orders);
  const totals = calculateTotals(rows);
  const transactionErrors = submitAttempted ? validateForm().transactions : {};
  const errorList = getErrorList(errors, transactionErrors, rows);

  useEffect(() => {
    if (!hasHydrated || submitMode) return;

    const handle = window.setTimeout(() => {
      if (isEmptyDraft(form, rows)) return;
      setEditingDraft(true);
      saveDeliveryOrderDraft({
        ...form,
        transactions: rows,
        updatedAt: new Date().toISOString(),
      });
    }, 500);

    return () => window.clearTimeout(handle);
  }, [form, hasHydrated, rows, saveDeliveryOrderDraft, submitMode]);

  if (!hasHydrated) {
    return <StoreLoading />;
  }

  function updateField<Key extends keyof FormState>(
    key: Key,
    value: FormState[Key],
  ) {
    setForm((current) => {
      if (isDefaultRateField(key)) {
        const previousDefault = current[key];
        setRows((currentRows) =>
          currentRows.map((row) =>
            shouldUseUpdatedDefault(row[key], previousDefault)
              ? { ...row, [key]: value }
              : row,
          ),
        );
      }

      return { ...current, [key]: value };
    });
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function restoreDraft() {
    if (!persistedDraft) return;
    setEditingDraft(true);

    const partnerStillExists = partners.some(
      (partner) => partner.id === persistedDraft.partnerId,
    );
    setForm({
      customerName: persistedDraft.customerName,
      partnerId: partnerStillExists ? persistedDraft.partnerId : "",
      originMine: persistedDraft.originMine,
      destinationPort: persistedDraft.destinationPort,
      salesRatePerTon: persistedDraft.salesRatePerTon,
      roadMoney: persistedDraft.roadMoney,
      partnerRatePerTon: persistedDraft.partnerRatePerTon,
      gasMoney: persistedDraft.gasMoney,
    });
    setRows(
      persistedDraft.transactions.length > 0
        ? persistedDraft.transactions
        : [createEmptyRow(persistedDraft)],
    );
    setPartnerSearch(
      partnerStillExists
        ? (partners.find((partner) => partner.id === persistedDraft.partnerId)
            ?.name ?? "")
        : "",
    );
    setErrors(
      partnerStillExists
        ? {}
        : { partnerId: "Mitra di draft sudah tidak tersedia. Pilih Rikoaru." },
    );
    setDraftMessage(
      partnerStillExists
        ? "Draft dipulihkan."
        : "Draft dipulihkan, tetapi mitra lama tidak tersedia.",
    );
  }

  function discardDraft() {
    clearDeliveryOrderDraft();
    setDraftMessage("Draft dihapus.");
  }

  function useLastOrderTemplate() {
    if (!lastOrder) return;
    const nextForm: FormState = {
      customerName: lastOrder.customerName,
      partnerId:
        partners.find((partner) => partner.name === lastOrder.partnerName)
          ?.id ?? "",
      originMine: lastOrder.originMine,
      destinationPort: lastOrder.destinationPort,
      salesRatePerTon: String(lastOrder.defaultRates?.salesRatePerTon ?? ""),
      roadMoney: String(lastOrder.defaultRates?.roadMoney ?? 0),
      partnerRatePerTon: String(
        lastOrder.defaultRates?.partnerRatePerTon ?? "",
      ),
      gasMoney: String(lastOrder.defaultRates?.gasMoney ?? 0),
    };
    setForm(nextForm);
    setPartnerSearch(
      partners.find((partner) => partner.id === nextForm.partnerId)?.name ?? "",
    );
    setRows([createEmptyRow(nextForm)]);
    setDraftMessage(
      "Template DO terakhir digunakan. Nilai yang dipertahankan: tambang, mitra, origin, destination, dan default tarif.",
    );
  }

  function duplicateLastTransactionTemplate() {
    if (!lastOrder) return;
    const lastTransaction = existingTransactions.find(
      (transaction) => transaction.deliveryOrderId === lastOrder.id,
    );
    if (!lastTransaction) return;

    const row: TransactionRow = {
      clientId: createRowId(),
      transactionNumber: "",
      truckPlate: "",
      driverName: "",
      loadingDate: "",
      unloadingDate: "",
      loadingLocation: lastTransaction.loadingLocation,
      unloadingLocation: lastTransaction.unloadingLocation,
      tonnage: "",
      category: lastTransaction.category ?? "",
      salesRatePerTon: String(lastTransaction.salesRatePerTon),
      roadMoney: String(lastTransaction.roadMoney),
      partnerRatePerTon: String(lastTransaction.partnerRatePerTon),
      gasMoney: String(lastTransaction.gasMoney),
    };

    setRows((current) => [...current, row]);
    setDraftMessage(
      "Satu template transaksi ditambahkan. Nilai unik seperti SPB, truck, supir, tanggal, tonase, invoice, dan pembayaran dikosongkan.",
    );
  }

  function duplicateRow(row: TransactionRow) {
    const nextRow: TransactionRow = {
      ...row,
      clientId: createRowId(),
      transactionNumber: "",
      loadingDate: "",
      unloadingDate: "",
    };

    setRows((current) => [...current, nextRow]);
  }

  function removeRow(row: TransactionRow) {
    if (rows.length === 1) return;

    if (
      isNonEmptyRow(row) &&
      !window.confirm("Hapus transaksi yang sudah berisi data?")
    ) {
      return;
    }

    setRows((current) =>
      current.filter((candidate) => candidate.clientId !== row.clientId),
    );
  }

  function validateForm(): {
    parent: FieldErrors;
    transactions: TransactionErrors;
  } {
    const nextErrors: FieldErrors = {};
    const nextTransactionErrors: TransactionErrors = {};
    const existingNumbers = new Set(
      existingTransactions.map((transaction) =>
        transaction.transactionNumber.trim().toLocaleLowerCase("id-ID"),
      ),
    );
    const seenNumbers = new Set<string>();

    if (form.customerName.trim() === "")
      nextErrors.customerName = "Tambang wajib diisi.";
    if (form.partnerId === "") nextErrors.partnerId = "Mitra wajib dipilih.";
    if (form.originMine.trim() === "")
      nextErrors.originMine = "Lokasi asal wajib diisi.";
    if (form.destinationPort.trim() === "")
      nextErrors.destinationPort = "Lokasi tujuan wajib diisi.";
    validatePositiveNumber(
      form.salesRatePerTon,
      "Tarif jual per ton",
      "salesRatePerTon",
      nextErrors,
    );
    validateNonNegativeNumber(
      form.roadMoney,
      "Uang jalan",
      "roadMoney",
      nextErrors,
    );
    validateNonNegativeNumber(
      form.partnerRatePerTon,
      "Tarif mitra per ton",
      "partnerRatePerTon",
      nextErrors,
    );
    validateNonNegativeNumber(
      form.gasMoney,
      "Uang gas",
      "gasMoney",
      nextErrors,
    );

    rows.forEach((row) => {
      const rowErrors: Partial<Record<TransactionField, string>> = {};
      const numberKey = row.transactionNumber.trim().toLocaleLowerCase("id-ID");

      if (row.transactionNumber.trim() === "") {
        rowErrors.transactionNumber = "No SPB wajib diisi.";
      } else if (seenNumbers.has(numberKey) || existingNumbers.has(numberKey)) {
        rowErrors.transactionNumber = "No SPB sudah dipakai.";
      }

      seenNumbers.add(numberKey);
      if (row.truckPlate.trim() === "")
        rowErrors.truckPlate = "No polisi wajib diisi.";
      if (row.driverName.trim() === "")
        rowErrors.driverName = "Supir wajib diisi.";
      if (row.loadingDate.trim() === "")
        rowErrors.loadingDate = "Tanggal muat wajib diisi.";
      for (const field of ["loadingDate", "unloadingDate"] as const) {
        const date = row[field];
        if (
          date &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !Number.isFinite(Date.parse(date)) ||
            new Date(date).toISOString().slice(0, 10) !== date)
        ) {
          rowErrors[field] =
            `Tanggal ${field === "loadingDate" ? "muat" : "bongkar"} tidak valid.`;
        }
      }
      if (
        !rowErrors.loadingDate &&
        !rowErrors.unloadingDate &&
        row.unloadingDate &&
        row.loadingDate &&
        row.unloadingDate < row.loadingDate
      ) {
        rowErrors.unloadingDate = "Tanggal bongkar tidak boleh sebelum muat.";
      }
      validatePositiveNumber(row.tonnage, "Tonase", "tonnage", rowErrors);
      validatePositiveNumber(
        row.salesRatePerTon,
        "Tarif jual",
        "salesRatePerTon",
        rowErrors,
      );
      validateNonNegativeNumber(
        row.roadMoney,
        "Uang jalan",
        "roadMoney",
        rowErrors,
      );
      validateNonNegativeNumber(
        row.partnerRatePerTon,
        "Tarif mitra",
        "partnerRatePerTon",
        rowErrors,
      );
      validateNonNegativeNumber(
        row.gasMoney,
        "Uang gas",
        "gasMoney",
        rowErrors,
      );

      if (Object.keys(rowErrors).length > 0) {
        nextTransactionErrors[row.clientId] = rowErrors;
      }
    });

    return { parent: nextErrors, transactions: nextTransactionErrors };
  }

  function handleSubmit(mode: SubmitMode) {
    if (submitMode) return;

    setSubmitAttempted(true);
    const nextErrors = validateForm();
    setErrors(nextErrors.parent);

    if (
      Object.keys(nextErrors.parent).length > 0 ||
      Object.keys(nextErrors.transactions).length > 0
    ) {
      focusFirstInvalid(nextErrors.parent);
      return;
    }

    const input = buildInput({
      form,
      rows,
      doNumber: doNumberPreview,
      partnerName: selectedPartner?.name ?? "",
    });

    setSubmitMode(mode);
    const result = createDeliveryOrderWithTransactions(input);

    if (!result.ok) {
      setSubmitMode(null);
      setErrors((current) => ({
        ...current,
        customerName:
          result.reason === "duplicate-transaction-number"
            ? undefined
            : current.customerName,
      }));
      setSuccessMessage(`Gagal menyimpan: ${result.reason}`);
      return;
    }

    if (mode === "detail") {
      setSubmitAttempted(false);
      clearDeliveryOrderDraft();
      startTransition(() =>
        router.push(`/delivery-orders/${result.record.id}`),
      );
      return;
    }

    clearDeliveryOrderDraft();
    setForm((current) => ({
      ...initialForm,
      partnerId: current.partnerId,
      customerName: current.customerName,
      originMine: current.originMine,
      destinationPort: current.destinationPort,
      salesRatePerTon: current.salesRatePerTon,
      roadMoney: current.roadMoney,
      partnerRatePerTon: current.partnerRatePerTon,
      gasMoney: current.gasMoney,
    }));
    setRows([createEmptyRow(form)]);
    setErrors({});
    setSubmitAttempted(false);
    setSubmitMode(null);
    setSuccessMessage(
      `${result.record.doNumber} tersimpan dengan ${rows.length} transaksi.`,
    );
  }

  function handleQuickPartnerCreated(partner: Partner) {
    updateField("partnerId", partner.id);
    setPartnerSearch(partner.name);
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <Link
        href="/delivery-orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="size-4" />
        Kembali ke Tracking DO
      </Link>

      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Buat Delivery Order
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Isi informasi DO dan tarif, lalu tempel transaksi dari Excel.
        </p>
      </div>

      {successMessage ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {successMessage}
        </div>
      ) : null}

      {persistedDraft && !editingDraft ? (
        <div className="rounded-md border bg-card px-4 py-3 text-sm shadow-sm">
          <p className="font-medium">Draft Delivery Order tersedia</p>
          <p className="mt-1 text-muted-foreground">
            Draft terakhir disimpan {formatDraftTime(persistedDraft.updatedAt)}.
            Draft tidak dipulihkan otomatis.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={restoreDraft}>
              Lanjutkan Draft
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={discardDraft}
            >
              Hapus Draft
            </Button>
          </div>
        </div>
      ) : null}

      {lastOrder ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="font-medium">Gunakan data DO terakhir</p>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={useLastOrderTemplate}
            >
              Gunakan Template DO Terakhir
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={duplicateLastTransactionTemplate}
            >
              Duplikat Satu Baris Transaksi
            </Button>
          </div>
        </div>
      ) : null}

      {draftMessage ? (
        <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300">
          {draftMessage}
        </div>
      ) : null}

      {submitAttempted && errorList.length > 0 ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          <p className="font-medium">Periksa kembali data berikut:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errorList.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="space-y-5">
        <div className="grid gap-5 xl:grid-cols-2">
          <ParentInfoSection
            form={form}
            errors={errors}
            doNumberPreview={doNumberPreview}
            partnerSearch={partnerSearch}
            partners={filteredPartners}
            selectedPartner={selectedPartner}
            onPartnerSearchChange={setPartnerSearch}
            onFieldChange={updateField}
            onOpenQuickCreate={() => setIsQuickCreateOpen(true)}
            quickCreateTriggerRef={quickCreateTriggerRef}
          />
          <DefaultRateSection
            form={form}
            errors={errors}
            onFieldChange={updateField}
          />
        </div>
        <TransactionGrid
          form={form}
          rows={rows}
          errors={transactionErrors}
          createRow={() => createEmptyRow(form)}
          onDuplicateRow={duplicateRow}
          onRemoveRow={removeRow}
          onChange={setRows}
        />
        <aside>
          <SummaryCard totals={totals} />
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 border-t bg-background/95 p-4 backdrop-blur sm:-mx-6 lg:hidden">
        <div className="flex gap-2">
          <Link
            href="/delivery-orders"
            className={cn(buttonVariants({ variant: "outline" }), "flex-1")}
          >
            Batal
          </Link>
          <Button
            type="button"
            className="flex-1"
            disabled={Boolean(submitMode)}
            onClick={() => handleSubmit("detail")}
          >
            Simpan DO
          </Button>
        </div>
      </div>

      <div className="hidden justify-end gap-2 border-t pt-4 lg:flex">
        <Link
          href="/delivery-orders"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Batal
        </Link>
        <Button
          type="button"
          variant="outline"
          disabled={Boolean(submitMode)}
          onClick={() => handleSubmit("again")}
        >
          Simpan & Buat Lagi
        </Button>
        <Button
          type="button"
          disabled={Boolean(submitMode)}
          onClick={() => handleSubmit("detail")}
        >
          Simpan DO
        </Button>
      </div>

      <QuickCreatePartner
        open={isQuickCreateOpen}
        onOpenChange={setIsQuickCreateOpen}
        onCreated={handleQuickPartnerCreated}
        triggerRef={quickCreateTriggerRef}
      />
    </div>
  );
}

function ParentInfoSection({
  form,
  errors,
  doNumberPreview,
  partnerSearch,
  partners,
  selectedPartner,
  onPartnerSearchChange,
  onFieldChange,
  onOpenQuickCreate,
  quickCreateTriggerRef,
}: {
  form: FormState;
  errors: FieldErrors;
  doNumberPreview: string;
  partnerSearch: string;
  partners: Partner[];
  selectedPartner?: Partner;
  onPartnerSearchChange: (value: string) => void;
  onFieldChange: <Key extends keyof FormState>(
    key: Key,
    value: FormState[Key],
  ) => void;
  onOpenQuickCreate: () => void;
  quickCreateTriggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Informasi Delivery Order</CardTitle>
        <CardDescription>
          Nomor DO otomatis dibuat saat data disimpan.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <ReadOnlyField label="No DO" value={doNumberPreview} />
        <FormInput
          field="customerName"
          label="Tambang"
          required
          value={form.customerName}
          error={errors.customerName}
          onChange={(value) => onFieldChange("customerName", value)}
        />
        <div className="md:col-span-2">
          <label className="block text-sm font-medium">
            Mitra <span className="text-destructive">*</span>
            <span className="relative mt-2 block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                data-field="partnerId"
                value={partnerSearch}
                onChange={(event) => onPartnerSearchChange(event.target.value)}
                className={cn(
                  "h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/30",
                  errors.partnerId ? "border-destructive" : "",
                )}
                aria-invalid={Boolean(errors.partnerId)}
              />
            </span>
          </label>
          {errors.partnerId ? (
            <p className="mt-1 text-xs text-destructive">{errors.partnerId}</p>
          ) : null}
          <div className="mt-2 rounded-md border bg-background p-2">
            <div className="max-h-44 space-y-1 overflow-y-auto">
              {partners.length === 0 ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  Tidak ada mitra aktif yang cocok.
                </p>
              ) : (
                partners.map((partner) => (
                  <button
                    key={partner.id}
                    type="button"
                    onClick={() => {
                      onFieldChange("partnerId", partner.id);
                      onPartnerSearchChange(partner.name);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm hover:bg-muted",
                      selectedPartner?.id === partner.id
                        ? "bg-muted font-medium"
                        : "",
                    )}
                  >
                    <span>{partner.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {partner.code}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2 border-t pt-2">
              <Button
                ref={quickCreateTriggerRef}
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenQuickCreate}
              >
                <Plus />
                Tambah Rikoaru
              </Button>
              <Link
                href="/partners/new"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                )}
              >
                Form Lengkap Mitra
              </Link>
            </div>
          </div>
        </div>
        <FormInput
          field="originMine"
          label="Origin"
          required
          value={form.originMine}
          error={errors.originMine}
          onChange={(value) => onFieldChange("originMine", value)}
        />
        <FormInput
          field="destinationPort"
          label="Destination"
          required
          value={form.destinationPort}
          error={errors.destinationPort}
          onChange={(value) => onFieldChange("destinationPort", value)}
        />
      </CardContent>
    </Card>
  );
}

function DefaultRateSection({
  form,
  errors,
  onFieldChange,
}: {
  form: FormState;
  errors: FieldErrors;
  onFieldChange: <Key extends keyof FormState>(
    key: Key,
    value: FormState[Key],
  ) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tarif Dasar</CardTitle>
        <CardDescription>
          Baris transaksi baru mewarisi nilai ini dan tetap bisa diedit.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <FormInput
          field="salesRatePerTon"
          label="Tarif Jual / Ton"
          required
          inputMode="numeric"
          value={form.salesRatePerTon}
          error={errors.salesRatePerTon}
          onChange={(value) => onFieldChange("salesRatePerTon", value)}
        />
        <FormInput
          field="roadMoney"
          label="Uang Jalan / Rit"
          required
          inputMode="numeric"
          value={form.roadMoney}
          error={errors.roadMoney}
          onChange={(value) => onFieldChange("roadMoney", value)}
        />
        <FormInput
          field="partnerRatePerTon"
          label="Tarif Mitra / Ton"
          optional
          inputMode="numeric"
          value={form.partnerRatePerTon}
          error={errors.partnerRatePerTon}
          onChange={(value) => onFieldChange("partnerRatePerTon", value)}
        />
        <FormInput
          field="gasMoney"
          label="Uang Gas"
          optional
          inputMode="numeric"
          value={form.gasMoney}
          error={errors.gasMoney}
          onChange={(value) => onFieldChange("gasMoney", value)}
        />
      </CardContent>
    </Card>
  );
}

function SummaryCard({ totals }: { totals: Totals }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ringkasan</CardTitle>
        <CardDescription>
          Estimasi berdasarkan baris transaksi saat ini.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 xl:grid-cols-2">
        <SummaryLine label="Jumlah Transaksi" value={`${totals.count}`} />
        <SummaryLine
          label="Total Tonase"
          value={formatTonnage(totals.tonnage)}
        />
        <SummaryLine
          label="Estimasi Tagihan Customer"
          value={formatRupiah(totals.customerAmount)}
        />
        <SummaryLine
          label="Estimasi Pembayaran Mitra"
          value={formatRupiah(totals.partnerAmount)}
        />
        <p className="text-xs text-muted-foreground">
          Estimasi customer = tonase x tarif jual + uang jalan. Estimasi mitra =
          tonase x tarif mitra + uang gas.
        </p>
      </CardContent>
    </Card>
  );
}

function FormInput({
  field,
  label,
  value,
  onChange,
  error,
  required,
  optional,
  inputMode,
}: {
  field: ParentField;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  optional?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <label className="block text-sm font-medium">
      <span className="flex items-center gap-2">
        {label}
        {required ? <span className="text-destructive">*</span> : null}
        {optional ? (
          <span className="text-xs font-normal text-muted-foreground">
            Opsional
          </span>
        ) : null}
      </span>
      <input
        data-field={field}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        className={cn(
          "mt-2 h-9 w-full rounded-md border bg-background px-3 text-sm outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/30",
          error ? "border-destructive focus:border-destructive" : "",
        )}
      />
      {error ? (
        <span className="mt-1 block text-xs text-destructive">{error}</span>
      ) : null}
    </label>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        {value}
      </p>
    </div>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b pb-2 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-semibold">{value}</span>
    </div>
  );
}

interface Totals {
  count: number;
  tonnage: number;
  customerAmount: number;
  partnerAmount: number;
}

function createRowId(): string {
  return `trx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyRow(form: FormState): TransactionRow {
  return {
    clientId: createRowId(),
    transactionNumber: "",
    truckPlate: "",
    driverName: "",
    loadingDate: today,
    unloadingDate: "",
    loadingLocation: "",
    unloadingLocation: "",
    tonnage: "",
    category: "",
    salesRatePerTon: form.salesRatePerTon,
    roadMoney: form.roadMoney,
    partnerRatePerTon: form.partnerRatePerTon,
    gasMoney: form.gasMoney,
  };
}

function calculateTotals(rows: TransactionRow[]): Totals {
  return rows.reduce<Totals>(
    (totals, row) => {
      const tonnage = toNumber(row.tonnage);
      return {
        count: totals.count + 1,
        tonnage: totals.tonnage + tonnage,
        customerAmount:
          totals.customerAmount +
          tonnage * toNumber(row.salesRatePerTon) +
          toNumber(row.roadMoney),
        partnerAmount:
          totals.partnerAmount +
          tonnage * toNumber(row.partnerRatePerTon) +
          toNumber(row.gasMoney),
      };
    },
    { count: 0, tonnage: 0, customerAmount: 0, partnerAmount: 0 },
  );
}

function buildInput({
  form,
  rows,
  doNumber,
  partnerName,
}: {
  form: FormState;
  rows: TransactionRow[];
  doNumber: string;
  partnerName: string;
}): CreateDeliveryOrderWithTransactionsInput {
  const parentId = `do-${Date.now()}`;
  return {
    parent: {
      id: parentId,
      doNumber,
      customerName: form.customerName.trim(),
      partnerName,
      originMine: form.originMine.trim(),
      destinationPort: form.destinationPort.trim(),
      defaultRates: {
        salesRatePerTon: toNumber(form.salesRatePerTon),
        roadMoney: toNumber(form.roadMoney),
        partnerRatePerTon: toNumber(form.partnerRatePerTon),
        gasMoney: toNumber(form.gasMoney),
      },
    },
    transactions: rows.map((row) => ({
      id: `trx-${Date.now()}-${row.clientId}`,
      deliveryOrderId: parentId,
      transactionNumber: row.transactionNumber.trim(),
      truckPlate: normalizeVehiclePlate(row.truckPlate),
      driverName: row.driverName.trim(),
      loadingDate: row.loadingDate,
      unloadingDate: row.unloadingDate || undefined,
      loadingLocation: row.loadingLocation.trim() || form.originMine.trim(),
      unloadingLocation:
        row.unloadingLocation.trim() || form.destinationPort.trim(),
      tonnage: toNumber(row.tonnage),
      category: row.category.trim() || undefined,
      salesRatePerTon: toNumber(row.salesRatePerTon),
      roadMoney: toNumber(row.roadMoney),
      partnerRatePerTon: toNumber(row.partnerRatePerTon),
      gasMoney: toNumber(row.gasMoney),
    })),
  };
}

function toNumber(value: string): number {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function isDefaultRateField(field: keyof FormState): field is DefaultRateField {
  return (
    field === "salesRatePerTon" ||
    field === "roadMoney" ||
    field === "partnerRatePerTon" ||
    field === "gasMoney"
  );
}

function shouldUseUpdatedDefault(
  rowValue: string,
  previousDefault: string,
): boolean {
  return rowValue.trim() === "" || rowValue.trim() === previousDefault.trim();
}

function isNonEmptyRow(row: TransactionRow): boolean {
  return Object.entries(row).some(
    ([key, value]) => key !== "clientId" && String(value).trim() !== "",
  );
}

function isEmptyDraft(form: FormState, rows: TransactionRow[]): boolean {
  const parentIsEmpty = Object.entries(form).every(([key, value]) => {
    if (key === "roadMoney" || key === "gasMoney")
      return value === "0" || value === "";
    return String(value).trim() === "";
  });

  return (
    parentIsEmpty &&
    rows.length === 1 &&
    Object.entries(rows[0]).every(([key, value]) => {
      if (key === "clientId") return true;
      if (key === "loadingDate") return value === today;
      return value === (initialForm[key as keyof FormState] ?? "");
    })
  );
}

function formatDraftTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "sebelumnya";
  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function validatePositiveNumber<T extends string>(
  value: string,
  label: string,
  field: T,
  errors: Partial<Record<T, string>>,
) {
  if (value.trim() === "" || toNumber(value) <= 0)
    errors[field] = `${label} harus lebih dari 0.`;
}

function validateNonNegativeNumber<T extends string>(
  value: string,
  label: string,
  field: T,
  errors: Partial<Record<T, string>>,
) {
  if (
    value.trim() &&
    (!Number.isFinite(Number(value.replace(",", "."))) || toNumber(value) < 0)
  )
    errors[field] = `${label} harus berupa angka minimal 0.`;
}

function getErrorList(
  errors: FieldErrors,
  transactionErrors: TransactionErrors,
  rows: TransactionRow[],
): string[] {
  return [
    ...Object.values(errors).filter(Boolean),
    ...rows.flatMap((row, index) =>
      Object.values(transactionErrors[row.clientId] ?? {})
        .filter(Boolean)
        .map((error) => `Baris ${index + 1}: ${error}`),
    ),
  ] as string[];
}

function focusFirstInvalid(errors: FieldErrors) {
  const firstField = Object.keys(errors)[0];
  if (firstField) {
    document
      .querySelector<HTMLElement>(`[data-field="${firstField}"]`)
      ?.focus();
    return;
  }

  document.getElementById("transaction-grid")?.focus();
}

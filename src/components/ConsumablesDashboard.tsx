"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  clearAllConsumables,
  createConsumable,
  deleteConsumable,
  deleteConsumableImageByUrl,
  fetchConsumables,
  replaceAllConsumables,
  updateConsumable,
} from "@/lib/consumablesApi";
import {
  computeConsumableSummary,
  getConsumableStatus,
  getDaysRemaining,
  getReorderPoint,
  groupReorderBySupplier,
} from "@/lib/consumableMetrics";
import { exportConsumablesPdf } from "@/lib/pdfExport";
import { getSupabaseClient } from "@/lib/supabase";
import {
  ConsumableItem,
  ConsumableStatus,
  SupplierPoDraft,
} from "@/types/consumable";
import { ConsumableModal } from "./ConsumableModal";

const STATUS_BADGE: Record<ConsumableStatus, string> = {
  Critical:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  "Reorder Now":
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  Healthy:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
};

export function ConsumablesDashboard() {
  const [items, setItems] = useState<ConsumableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ConsumableStatus>(
    "All"
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ConsumableItem | null>(null);
  const [previewPo, setPreviewPo] = useState<SupplierPoDraft | null>(null);
  const [sentSuppliers, setSentSuppliers] = useState<Record<string, boolean>>(
    {}
  );
  const [toast, setToast] = useState<{
    message: string;
    tone: "info" | "error";
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback(
    (message: string, tone: "info" | "error" = "info") => {
      setToast({ message, tone });
    },
    []
  );

  const loadConsumables = useCallback(async () => {
    try {
      const data = await fetchConsumables();
      setItems(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Failed to load consumables from Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = useCallback(() => {
    setLoading(true);
    void loadConsumables();
  }, [loadConsumables]);

  useEffect(() => {
    let active = true;
    fetchConsumables()
      .then((data) => {
        if (!active) return;
        setItems(data);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Failed to load consumables from Supabase."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    let supabase;
    try {
      supabase = getSupabaseClient();
    } catch {
      return () => {
        active = false;
      };
    }

    const channel = supabase
      .channel("consumables-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "consumables" },
        () => {
          void loadConsumables();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [loadConsumables]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const summary = useMemo(() => computeConsumableSummary(items), [items]);
  const poDrafts = useMemo(() => groupReorderBySupplier(items), [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const status = getConsumableStatus(item);
      if (statusFilter !== "All" && status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const handleExportCsv = () => {
    const headers = [
      "SKU",
      "Name",
      "Supplier",
      "CurrentStock",
      "DailyBurnRate",
      "LeadTimeDays",
      "SafetyBufferDays",
      "UnitCostSAR",
      "UrgentFreightPremiumSAR",
      "ImageURL",
    ];
    const escape = (val: string | number | undefined) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = items.map((item) =>
      [
        item.sku,
        item.name,
        item.supplier,
        item.currentStock,
        item.dailyBurnRate,
        item.leadTimeDays,
        item.safetyBufferDays,
        item.unitCostSar,
        item.urgentFreightPremiumSar,
        item.imageUrl ?? "",
      ]
        .map(escape)
        .join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "consumables-export.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported consumables to CSV.");
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result ?? "");
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        showToast("CSV file is empty or missing rows.", "error");
        return;
      }
      const imported: ConsumableItem[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i]
          .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
          .map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
        if (cols.length < 8) continue;
        const sku = cols[0] || `CON-${i}`;
        imported.push({
          id: `con-imp-${Date.now()}-${i}`,
          sku,
          name: cols[1] || "Imported Consumable",
          supplier: cols[2] || "Unknown Supplier",
          currentStock: Number(cols[3]) || 0,
          dailyBurnRate: Number(cols[4]) || 0,
          leadTimeDays: Number(cols[5]) || 0,
          safetyBufferDays: Number(cols[6]) || 0,
          unitCostSar: Number(cols[7]) || 0,
          urgentFreightPremiumSar: Number(cols[8]) || 0,
          imageUrl: cols[9] || undefined,
        });
      }
      if (imported.length > 0) {
        try {
          setSyncing(true);
          const next = await replaceAllConsumables(imported);
          setItems(next);
          setLoadError(null);
          showToast(`Imported ${imported.length} consumable SKUs to Supabase.`);
        } catch (err) {
          showToast(
            err instanceof Error
              ? `Import failed: ${err.message}`
              : "Failed to import consumables to Supabase.",
            "error"
          );
        } finally {
          setSyncing(false);
        }
      } else {
        showToast("No valid consumable rows found in CSV.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleClearAll = async () => {
    try {
      setSyncing(true);
      const imageUrls = items.map((item) => item.imageUrl);
      await clearAllConsumables();
      setItems([]);
      setEditingItem(null);
      for (const url of imageUrls) {
        void deleteConsumableImageByUrl(url);
      }
      showToast("Cleared all consumables from Supabase.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to clear consumables.",
        "error"
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Consumables & Auto-Replenishment
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Prevent unplanned urgent purchases with burn-rate tracking,
              reorder triggers, and consolidated PO drafts
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportCsv}
              className="hidden"
            />
            <button
              type="button"
              disabled={syncing || loading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                exportConsumablesPdf(items);
                showToast("Exported consumables to PDF.");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              disabled={items.length === 0 || syncing}
              onClick={() => void handleClearAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add Consumable
            </button>
          </div>
        </div>

        {loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
            <span>Database error: {loadError}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          </div>
        )}

        {toast && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
              toast.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
                : "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200"
            }`}
          >
            {toast.message}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Consumable SKUs
              </span>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Boxes className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
              {summary.totalSkus}
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              Tracked packaging, labels & supplies
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Below Reorder Point
              </span>
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                <ShoppingCart className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
              {summary.belowReorderCount}
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              Grouped into {poDrafts.length} supplier PO draft
              {poDrafts.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Critical Stockout Risk
              </span>
              <div
                className={`rounded-lg p-2 ${
                  summary.criticalCount > 0
                    ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                    : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <div
              className={`mt-3 text-3xl font-bold ${
                summary.criticalCount > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {summary.criticalCount}
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              Days left ≤ supplier lead time
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Est. Monthly Spend
              </span>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Banknote className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100">
              SAR {summary.estMonthlySpendSar.toLocaleString()}
            </div>
            <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-400">
              Avoidable urgent fees: {summary.potentialSavingsSar.toLocaleString()} SAR
            </p>
          </div>
        </div>

        {poDrafts.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-xs dark:border-amber-900/70 dark:bg-slate-900">
            <div className="flex items-center justify-between bg-amber-50/80 px-5 py-3.5 dark:bg-amber-950/30">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Automated Reorder & PO Consolidation
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Batches low-stock consumables by supplier into scheduled POs
                    before emergency stockouts happen
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {poDrafts.map((draft) => {
                const isSent = !!sentSuppliers[draft.supplier];
                return (
                  <div
                    key={draft.supplier}
                    className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {draft.supplier}
                        </span>
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          {draft.items.length} SKU
                          {draft.items.length > 1 ? "s" : ""} to reorder
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        Recommended 30-day cover total:{" "}
                        <strong>
                          SAR {draft.totalOrderSar.toLocaleString()}
                        </strong>{" "}
                        • Avoids{" "}
                        {draft.avoidedUrgentPremiumSar.toLocaleString()} SAR in
                        urgent freight premiums
                      </p>
                    </div>

                    {isSent ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Draft PO Sent
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPreviewPo(draft)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <FileText className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        Generate Draft PO
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          items.length > 0 && (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                <strong>Automated Reorder Monitor:</strong> All consumable SKUs
                are above their lead-time-adjusted reorder points.
              </span>
            </div>
          )
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {(["All", "Critical", "Reorder Now", "Healthy"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      statusFilter === st
                        ? "bg-slate-900 text-white dark:bg-blue-600 dark:text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, name, supplier..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-3">SKU & Item</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Stock / Burn Rate</th>
                  <th className="px-4 py-3">Lead Time & Reorder Pt</th>
                  <th className="px-4 py-3">Days Left</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Unit Cost (SAR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading shared consumables from Supabase...
                      </span>
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      {items.length === 0
                        ? "No consumable SKUs yet. Click \"Add Consumable\" or \"Import CSV\" (e.g., sample-data/consumables-sample.csv) to get started."
                        : "No consumables match the current filters."}
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const reorderPt = getReorderPoint(item);
                    const daysLeft = getDaysRemaining(item);
                    const status = getConsumableStatus(item);

                    return (
                      <tr
                        key={item.id}
                        onClick={() => setEditingItem(item)}
                        className="cursor-pointer transition hover:bg-slate-50/90 dark:hover:bg-slate-800/60"
                      >
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                              {item.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                              )}
                            </div>
                            <div>
                              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                {item.sku}
                              </div>
                              <div className="text-slate-600 dark:text-slate-300">
                                {item.name}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle font-medium text-slate-800 dark:text-slate-200">
                          {item.supplier}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.currentStock.toLocaleString()} units
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.dailyBurnRate} / day
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="text-slate-700 dark:text-slate-300">
                            {item.leadTimeDays}d lead (+{item.safetyBufferDays}d
                            buffer)
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Reorder at {reorderPt.toLocaleString()} units
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle font-semibold text-slate-900 dark:text-slate-100">
                          {daysLeft >= 999 ? "∞" : `${daysLeft}d`}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[status]}`}
                          >
                            {status}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right align-middle">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            SAR {item.unitCostSar.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Urgent fee +{item.urgentFreightPremiumSar} SAR
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <span>
              Showing {filteredItems.length} of {items.length} consumable SKUs
            </span>
            <span>Click any row to edit stock, burn rate, or SKU image</span>
          </div>
        </section>
      </div>

      {showAddModal && (
        <ConsumableModal
          onClose={() => setShowAddModal(false)}
          onSave={async (newItem) => {
            const saved = await createConsumable(newItem);
            setItems((prev) => [
              saved,
              ...prev.filter((x) => x.id !== saved.id),
            ]);
            showToast(`Added SKU ${saved.sku}.`);
          }}
        />
      )}

      {editingItem && (
        <ConsumableModal
          initial={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={async (updated) => {
            const previousUrl = editingItem.imageUrl;
            const saved = await updateConsumable(updated);
            if (previousUrl && previousUrl !== saved.imageUrl) {
              void deleteConsumableImageByUrl(previousUrl);
            }
            setItems((prev) =>
              prev.map((x) => (x.id === saved.id ? saved : x))
            );
            showToast(`Updated SKU ${saved.sku}.`);
          }}
          onDelete={async (id) => {
            const previousUrl = editingItem.imageUrl;
            await deleteConsumable(id);
            if (previousUrl) {
              void deleteConsumableImageByUrl(previousUrl);
            }
            setItems((prev) => prev.filter((x) => x.id !== id));
            showToast("Removed consumable SKU.");
          }}
        />
      )}

      {previewPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/70">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Automated Purchase Order Draft
                </span>
                <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {previewPo.supplier}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPo(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div>
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Subject:{" "}
                </span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {previewPo.emailSubject}
                </span>
              </div>
              <hr className="border-slate-200 dark:border-slate-800" />
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {previewPo.emailBody}
              </pre>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewPo(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setSentSuppliers((prev) => ({
                    ...prev,
                    [previewPo.supplier]: true,
                  }));
                  showToast(`Draft PO sent to ${previewPo.supplier}.`);
                  setPreviewPo(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" />
                Send Draft PO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

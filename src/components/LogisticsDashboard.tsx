"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  FileDown,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { exportShipmentsPdf } from "@/lib/pdfExport";
import {
  computeSummary,
  generateAutomatedAlerts,
  getCostVariance,
  getDelayDays,
  isDisplayAtRisk,
} from "@/lib/shipmentMetrics";
import {
  clearAllShipments,
  createShipment,
  deleteShipment,
  fetchShipments,
  replaceAllShipments,
  updateShipment,
} from "@/lib/shipmentsApi";
import { getSupabaseClient } from "@/lib/supabase";
import {
  Shipment,
  ShipmentDirection,
  ShipmentStatus,
} from "@/types/shipment";
import { AddShipmentModal } from "./AddShipmentModal";
import { AutomationAlertsPanel } from "./AutomationAlertsPanel";
import { KpiCards } from "./KpiCards";
import { ShipmentDetailDrawer } from "./ShipmentDetailDrawer";

const STATUS_BADGE: Record<ShipmentStatus, string> = {
  Delivered:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  "In Transit":
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  Scheduled:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  Delayed:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  "Customs Hold":
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
};

export function LogisticsDashboard() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState<
    "All" | ShipmentDirection
  >("All");
  const [statusFilter, setStatusFilter] = useState<"All" | ShipmentStatus>(
    "All"
  );
  const [onlyDisplayRisk, setOnlyDisplayRisk] = useState(false);
  const [onlyOverBudget, setOnlyOverBudget] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedShipmentId, setSelectedShipmentId] = useState<string | null>(
    null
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

  const loadShipments = useCallback(async () => {
    try {
      const data = await fetchShipments();
      setShipments(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Failed to load shipments from Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = useCallback(() => {
    setLoading(true);
    void loadShipments();
  }, [loadShipments]);

  useEffect(() => {
    let active = true;
    fetchShipments()
      .then((data) => {
        if (!active) return;
        setShipments(data);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Failed to load shipments from Supabase."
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
      .channel("shipments-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shipments" },
        () => {
          void loadShipments();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [loadShipments]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const summary = useMemo(() => computeSummary(shipments), [shipments]);
  const alerts = useMemo(
    () => generateAutomatedAlerts(shipments),
    [shipments]
  );

  const filteredShipments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((s) => {
      if (directionFilter !== "All" && s.direction !== directionFilter) {
        return false;
      }
      if (statusFilter !== "All" && s.status !== statusFilter) {
        return false;
      }
      if (onlyDisplayRisk && !isDisplayAtRisk(s)) {
        return false;
      }
      if (onlyOverBudget && s.actualCost <= s.plannedCost) {
        return false;
      }
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.reference.toLowerCase().includes(q) ||
        s.partner.toLowerCase().includes(q) ||
        s.itemsSummary.toLowerCase().includes(q) ||
        s.carrier.toLowerCase().includes(q)
      );
    });
  }, [
    shipments,
    search,
    directionFilter,
    statusFilter,
    onlyDisplayRisk,
    onlyOverBudget,
  ]);

  const selectedShipment = useMemo(
    () => shipments.find((s) => s.id === selectedShipmentId) ?? null,
    [shipments, selectedShipmentId]
  );

  const handleExportCsv = () => {
    const headers = [
      "ID",
      "Reference",
      "Direction",
      "Partner",
      "Items",
      "Category",
      "Carrier",
      "PlannedArrival",
      "ActualOrETA",
      "DisplayDate",
      "Status",
      "PlannedCost",
      "ActualCost",
      "UrgentPurchase",
      "DelayReason",
    ];
    const escape = (val: string | number | boolean | undefined) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = shipments.map((s) =>
      [
        s.id,
        s.reference,
        s.direction,
        s.partner,
        s.itemsSummary,
        s.category,
        s.carrier,
        s.plannedArrival,
        s.actualOrEta,
        s.displayDate ?? "",
        s.status,
        s.plannedCost,
        s.actualCost,
        s.isUrgentPurchase ? "Yes" : "No",
        s.delayReason ?? "",
      ]
        .map(escape)
        .join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shipments-export.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported shipments to CSV.");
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
      const imported: Shipment[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i]
          .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
          .map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
        if (cols.length < 13) continue;
        imported.push({
          id: cols[0] || `SHP-IMP-${i}`,
          reference: cols[1] || "REF-IMP",
          direction: cols[2] === "Outbound" ? "Outbound" : "Inbound",
          partner: cols[3] || "Unknown Partner",
          itemsSummary: cols[4] || "Imported Items",
          category:
            cols[5] === "Display Fixtures"
              ? "Display Fixtures"
              : cols[5] === "Merchandise"
                ? "Merchandise"
                : "Consumables",
          carrier: cols[6] || "Standard Carrier",
          origin: cols[2] === "Outbound" ? "Central Warehouse" : "Supplier",
          destination: cols[2] === "Outbound" ? cols[3] : "Central Warehouse",
          plannedArrival: cols[7] || "2026-12-18",
          actualOrEta: cols[8] || cols[7] || "2026-12-18",
          displayDate: cols[9] || undefined,
          status: (["Scheduled", "In Transit", "Delayed", "Customs Hold", "Delivered"].includes(
            cols[10]
          )
            ? cols[10]
            : "Scheduled") as ShipmentStatus,
          plannedCost: Number(cols[11]) || 0,
          actualCost: Number(cols[12]) || 0,
          isUrgentPurchase: cols[13]?.toLowerCase() === "yes",
          delayReason: cols[14] || undefined,
        });
      }
      if (imported.length > 0) {
        try {
          setSyncing(true);
          const next = await replaceAllShipments(imported);
          setShipments(next);
          setLoadError(null);
          showToast(`Imported ${imported.length} shipments to Supabase.`);
        } catch (err) {
          showToast(
            err instanceof Error
              ? `Import failed: ${err.message}`
              : "Failed to import shipments to Supabase.",
            "error"
          );
        } finally {
          setSyncing(false);
        }
      } else {
        showToast("No valid shipment rows found in CSV.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleClearAll = async () => {
    try {
      setSyncing(true);
      await clearAllShipments();
      setShipments([]);
      setSelectedShipmentId(null);
      showToast("Cleared all shipments from Supabase.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to clear shipments.",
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
              Inbound & Outbound Shipments
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monitor planned vs. actual arrival dates, display schedule risks,
              and logistics spend in SAR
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
              disabled={shipments.length === 0}
              onClick={() => {
                exportShipmentsPdf(shipments);
                showToast("Exported shipments to PDF.");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              disabled={shipments.length === 0 || syncing}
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
              Add Shipment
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

        <KpiCards summary={summary} />

        <AutomationAlertsPanel
          alerts={alerts}
          onSelectShipment={(id) => setSelectedShipmentId(id)}
        />

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {(["All", "Inbound", "Outbound"] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirectionFilter(dir)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    directionFilter === dir
                      ? "bg-slate-900 text-white dark:bg-blue-600 dark:text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {dir}
                </button>
              ))}

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "All" | ShipmentStatus)
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="All">All Statuses</option>
                <option value="Delayed">Delayed</option>
                <option value="Customs Hold">Customs Hold</option>
                <option value="In Transit">In Transit</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Delivered">Delivered</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyDisplayRisk((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  onlyDisplayRisk
                    ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                    : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                At-Risk Display Only
              </button>

              <button
                type="button"
                onClick={() => setOnlyOverBudget((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  onlyOverBudget
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                Over Budget Only
              </button>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, PO/SO, partner, item..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-3">Shipment / Ref</th>
                  <th className="px-4 py-3">Direction</th>
                  <th className="px-4 py-3">Partner & Items</th>
                  <th className="px-4 py-3">Planned vs. ETA</th>
                  <th className="px-4 py-3">Display Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Logistics Cost</th>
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
                        Loading shared shipments from Supabase...
                      </span>
                    </td>
                  </tr>
                ) : filteredShipments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      {shipments.length === 0
                        ? "No shipments yet. Click \"Add Shipment\" or \"Import CSV\" (e.g., sample-data/shipments-sample.csv) to get started."
                        : "No shipments match the current filters."}
                    </td>
                  </tr>
                ) : (
                  filteredShipments.map((s) => {
                    const delayDays = getDelayDays(s);
                    const displayRisk = isDisplayAtRisk(s);
                    const costVar = getCostVariance(s);

                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedShipmentId(s.id)}
                        className="cursor-pointer transition hover:bg-slate-50/90 dark:hover:bg-slate-800/60"
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {s.id}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {s.reference} • {s.carrier}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              s.direction === "Inbound"
                                ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                                : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                            }`}
                          >
                            {s.direction === "Inbound" ? (
                              <ArrowDownLeft className="h-3 w-3" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" />
                            )}
                            {s.direction}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                            <span>{s.partner}</span>
                            {s.isUrgentPurchase && (
                              <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-purple-700 dark:bg-purple-950/70 dark:text-purple-300">
                                Urgent Buy
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                            {s.itemsSummary}
                          </div>
                          {s.delayReason && (
                            <div className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                              Note: {s.delayReason}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="text-slate-500 dark:text-slate-400">
                            Plan: {s.plannedArrival}
                          </div>
                          <div className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                            ETA: {s.actualOrEta}{" "}
                            {delayDays > 0 && (
                              <span className="ml-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                                +{delayDays}d
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          {s.displayDate ? (
                            <div>
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {s.displayDate}
                              </div>
                              {displayRisk ? (
                                <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                                  <AlertTriangle className="h-3 w-3" />
                                  At Risk
                                </span>
                              ) : (
                                <span className="mt-0.5 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  Safe
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-600">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[s.status]}`}
                          >
                            {s.status}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            SAR {s.actualCost.toLocaleString()}
                          </div>
                          <div
                            className={`text-[11px] ${
                              costVar.diff > 0
                                ? "font-medium text-rose-600 dark:text-rose-400"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            Plan SAR {s.plannedCost.toLocaleString()} (
                            {costVar.diff > 0 ? "+" : ""}
                            {costVar.diff.toLocaleString()} SAR)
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
              Showing {filteredShipments.length} of {shipments.length} shipments
            </span>
            <span>Click any row to update status, ETA, or freight cost</span>
          </div>
        </section>
      </div>

      {showAddModal && (
        <AddShipmentModal
          onClose={() => setShowAddModal(false)}
          onAdd={async (newShipment) => {
            const saved = await createShipment(newShipment);
            setShipments((prev) => [
              saved,
              ...prev.filter((item) => item.id !== saved.id),
            ]);
            showToast(`Added shipment ${saved.id}.`);
          }}
        />
      )}

      {selectedShipment && (
        <ShipmentDetailDrawer
          shipment={selectedShipment}
          onClose={() => setSelectedShipmentId(null)}
          onUpdate={async (updated) => {
            const saved = await updateShipment(updated);
            setShipments((prev) =>
              prev.map((item) => (item.id === saved.id ? saved : item))
            );
            showToast(`Updated ${saved.id}.`);
          }}
          onDelete={async (id) => {
            await deleteShipment(id);
            setShipments((prev) => prev.filter((item) => item.id !== id));
            showToast(`Removed ${id}.`);
          }}
        />
      )}
    </div>
  );
}

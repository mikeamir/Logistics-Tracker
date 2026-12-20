"use client";

import { useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import {
  getCostVariance,
  getDelayDays,
  isDisplayAtRisk,
} from "@/lib/shipmentMetrics";
import { Shipment, ShipmentStatus } from "@/types/shipment";

interface ShipmentDetailDrawerProps {
  shipment: Shipment;
  onClose: () => void;
  onUpdate: (updated: Shipment) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ShipmentDetailDrawer({
  shipment,
  onClose,
  onUpdate,
  onDelete,
}: ShipmentDetailDrawerProps) {
  const [status, setStatus] = useState<ShipmentStatus>(shipment.status);
  const [actualOrEta, setActualOrEta] = useState(shipment.actualOrEta);
  const [actualCost, setActualCost] = useState(String(shipment.actualCost));
  const [delayReason, setDelayReason] = useState(shipment.delayReason ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview: Shipment = {
    ...shipment,
    status,
    actualOrEta,
    actualCost: Number(actualCost) || 0,
    delayReason: delayReason.trim() || undefined,
  };

  const delayDays = getDelayDays(preview);
  const displayRisk = isDisplayAtRisk(preview);
  const costVar = getCostVariance(preview);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await onUpdate(preview);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update shipment."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setSaving(true);
      setError(null);
      await onDelete(shipment.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove shipment."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 dark:bg-black/60">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:border-l dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                {shipment.id}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {shipment.reference}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {shipment.direction} • {shipment.partner}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
        >
          <div className="space-y-5">
            {displayRisk && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div>
                  <p className="font-semibold">Display Schedule At Risk</p>
                  <p className="mt-0.5">
                    ETA ({actualOrEta}) is past the scheduled display date (
                    {shipment.displayDate}).
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {shipment.itemsSummary}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-slate-400 dark:text-slate-500">
                    Category:
                  </span>{" "}
                  {shipment.category}
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">
                    Carrier:
                  </span>{" "}
                  {shipment.carrier}
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">
                    Origin:
                  </span>{" "}
                  {shipment.origin}
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">
                    Dest:
                  </span>{" "}
                  {shipment.destination}
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">
                    Planned:
                  </span>{" "}
                  {shipment.plannedArrival}
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">
                    Display Date:
                  </span>{" "}
                  {shipment.displayDate ?? "—"}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Shipment Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="Scheduled">Scheduled</option>
                <option value="In Transit">In Transit</option>
                <option value="Delayed">Delayed</option>
                <option value="Customs Hold">Customs Hold</option>
                <option value="Delivered">Delivered</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Actual Delivery / Revised ETA
              </label>
              <input
                type="date"
                value={actualOrEta}
                onChange={(e) => setActualOrEta(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Schedule variance:{" "}
                <span
                  className={
                    delayDays > 0
                      ? "font-semibold text-rose-600 dark:text-rose-400"
                      : "font-semibold text-emerald-600 dark:text-emerald-400"
                  }
                >
                  {delayDays > 0
                    ? `+${delayDays} day(s) late`
                    : delayDays === 0
                      ? "On schedule"
                      : `${Math.abs(delayDays)} day(s) early`}
                </span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Actual / Revised Logistics Cost (SAR)
              </label>
              <input
                type="number"
                min="0"
                value={actualCost}
                onChange={(e) => setActualCost(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Planned: SAR {shipment.plannedCost.toLocaleString()} • Variance:{" "}
                <span
                  className={
                    costVar.diff > 0
                      ? "font-semibold text-rose-600 dark:text-rose-400"
                      : "font-semibold text-emerald-600 dark:text-emerald-400"
                  }
                >
                  {costVar.diff > 0 ? "+" : ""}
                  {costVar.diff.toLocaleString()} SAR ({costVar.percent.toFixed(1)}
                  %)
                </span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Delay / Cost Variance Reason
              </label>
              <textarea
                rows={3}
                value={delayReason}
                onChange={(e) => setDelayReason(e.target.value)}
                placeholder="Document root cause for supplier scorecard & cost audit..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Update Shipment"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { X } from "lucide-react";
import {
  Shipment,
  ShipmentCategory,
  ShipmentDirection,
  ShipmentStatus,
} from "@/types/shipment";

interface AddShipmentModalProps {
  onClose: () => void;
  onAdd: (shipment: Shipment) => Promise<void>;
}

const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

export function AddShipmentModal({ onClose, onAdd }: AddShipmentModalProps) {
  const today = "2026-12-17";
  const [direction, setDirection] = useState<ShipmentDirection>("Inbound");
  const [reference, setReference] = useState("PO-88450");
  const [partner, setPartner] = useState("");
  const [itemsSummary, setItemsSummary] = useState("");
  const [category, setCategory] = useState<ShipmentCategory>("Consumables");
  const [carrier, setCarrier] = useState("FedEx Freight");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("Central Warehouse");
  const [plannedArrival, setPlannedArrival] = useState(today);
  const [actualOrEta, setActualOrEta] = useState(today);
  const [displayDate, setDisplayDate] = useState("");
  const [status, setStatus] = useState<ShipmentStatus>("Scheduled");
  const [plannedCost, setPlannedCost] = useState("500");
  const [actualCost, setActualCost] = useState("500");
  const [delayReason, setDelayReason] = useState("");
  const [isUrgentPurchase, setIsUrgentPurchase] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partner.trim() || !itemsSummary.trim()) return;

    const newShipment: Shipment = {
      id: `SHP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      reference: reference.trim() || "PO-NEW",
      direction,
      partner: partner.trim(),
      itemsSummary: itemsSummary.trim(),
      category,
      carrier: carrier.trim() || "Standard Carrier",
      origin:
        origin.trim() ||
        (direction === "Inbound" ? "Supplier Hub" : "Central Warehouse"),
      destination: destination.trim() || "Central Warehouse",
      plannedArrival,
      actualOrEta,
      displayDate: displayDate || undefined,
      status,
      plannedCost: Number(plannedCost) || 0,
      actualCost: Number(actualCost) || 0,
      delayReason: delayReason.trim() || undefined,
      isUrgentPurchase,
    };

    try {
      setSaving(true);
      setError(null);
      await onAdd(newShipment);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save shipment."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/70">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Add New Shipment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Alerts and display-date risk checks run automatically on save.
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Direction
              </label>
              <select
                value={direction}
                onChange={(e) => {
                  const dir = e.target.value as ShipmentDirection;
                  setDirection(dir);
                  if (dir === "Outbound") {
                    setReference("SO-33125");
                    setOrigin("Central Warehouse");
                    setDestination("");
                  } else {
                    setReference("PO-88450");
                    setOrigin("");
                    setDestination("Central Warehouse");
                  }
                }}
                className={INPUT_CLASS}
              >
                <option value="Inbound">Inbound (Supplier)</option>
                <option value="Outbound">Outbound (Store/Client)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                PO / SO Reference
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ShipmentCategory)
                }
                className={INPUT_CLASS}
              >
                <option value="Consumables">Consumables</option>
                <option value="Merchandise">Merchandise</option>
                <option value="Display Fixtures">Display Fixtures</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {direction === "Inbound"
                  ? "Supplier Name *"
                  : "Destination Store / Client *"}
              </label>
              <input
                type="text"
                placeholder={
                  direction === "Inbound"
                    ? "e.g., Apex Packaging Co."
                    : "e.g., Downtown Flagship"
                }
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Carrier
              </label>
              <input
                type="text"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Items Summary *
            </label>
            <input
              type="text"
              placeholder="e.g., Thermal labels & shipping cartons (200 cases)"
              value={itemsSummary}
              onChange={(e) => setItemsSummary(e.target.value)}
              required
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Planned Arrival
              </label>
              <input
                type="date"
                value={plannedArrival}
                onChange={(e) => setPlannedArrival(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Actual / Current ETA
              </label>
              <input
                type="date"
                value={actualOrEta}
                onChange={(e) => setActualOrEta(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Product Display Date (Optional)
              </label>
              <input
                type="date"
                value={displayDate}
                onChange={(e) => setDisplayDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
                className={INPUT_CLASS}
              >
                <option value="Scheduled">Scheduled</option>
                <option value="In Transit">In Transit</option>
                <option value="Delayed">Delayed</option>
                <option value="Customs Hold">Customs Hold</option>
                <option value="Delivered">Delivered</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Planned Cost (SAR)
              </label>
              <input
                type="number"
                min="0"
                value={plannedCost}
                onChange={(e) => setPlannedCost(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Actual / Quoted Cost (SAR)
              </label>
              <input
                type="number"
                min="0"
                value={actualCost}
                onChange={(e) => setActualCost(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Delay / Variance Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Expedited air freight"
                value={delayReason}
                onChange={(e) => setDelayReason(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isUrgentPurchase}
                  onChange={(e) => setIsUrgentPurchase(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 dark:border-slate-600"
                />
                Mark as Unplanned / Urgent Purchase
              </label>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Shipment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

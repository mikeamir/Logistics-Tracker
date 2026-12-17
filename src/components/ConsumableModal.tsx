"use client";

import { useState } from "react";
import { ImagePlus, Trash2, X } from "lucide-react";
import { ConsumableItem } from "@/types/consumable";

interface ConsumableModalProps {
  initial?: ConsumableItem | null;
  onClose: () => void;
  onSave: (item: ConsumableItem) => void;
  onDelete?: (id: string) => void;
}

const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function ConsumableModal({
  initial,
  onClose,
  onSave,
  onDelete,
}: ConsumableModalProps) {
  const isEdit = !!initial;
  const [sku, setSku] = useState(initial?.sku ?? "CON-");
  const [name, setName] = useState(initial?.name ?? "");
  const [supplier, setSupplier] = useState(initial?.supplier ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [currentStock, setCurrentStock] = useState(
    String(initial?.currentStock ?? 100)
  );
  const [dailyBurnRate, setDailyBurnRate] = useState(
    String(initial?.dailyBurnRate ?? 10)
  );
  const [leadTimeDays, setLeadTimeDays] = useState(
    String(initial?.leadTimeDays ?? 5)
  );
  const [safetyBufferDays, setSafetyBufferDays] = useState(
    String(initial?.safetyBufferDays ?? 3)
  );
  const [unitCostSar, setUnitCostSar] = useState(
    String(initial?.unitCostSar ?? 25)
  );
  const [urgentFreightPremiumSar, setUrgentFreightPremiumSar] = useState(
    String(initial?.urgentFreightPremiumSar ?? 350)
  );
  const [imageError, setImageError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch {
      setImageError("Could not load that image file.");
    }
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim() || !supplier.trim()) return;

    onSave({
      id: initial?.id ?? `con-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sku: sku.trim(),
      name: name.trim(),
      supplier: supplier.trim(),
      imageUrl: imageUrl.trim() || undefined,
      currentStock: Math.max(0, Number(currentStock) || 0),
      dailyBurnRate: Math.max(0, Number(dailyBurnRate) || 0),
      leadTimeDays: Math.max(0, Number(leadTimeDays) || 0),
      safetyBufferDays: Math.max(0, Number(safetyBufferDays) || 0),
      unitCostSar: Math.max(0, Number(unitCostSar) || 0),
      urgentFreightPremiumSar: Math.max(
        0,
        Number(urgentFreightPremiumSar) || 0
      ),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/70">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isEdit ? `Edit SKU: ${initial.sku}` : "Add Consumable SKU"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reorder point and stockout alerts calculate automatically from burn
              rate and lead time.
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
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={name || "SKU preview"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImagePlus className="h-7 w-7 text-slate-400 dark:text-slate-500" />
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Upload SKU Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    Remove Image
                  </button>
                )}
              </div>

              <input
                type="url"
                value={imageUrl.startsWith("data:") ? "" : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste an image URL (https://...)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {imageError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {imageError}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                SKU Code *
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g., CON-BOX-L"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Item Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Corrugated Shipping Cartons (Large)"
                required
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Supplier *
              </label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="e.g., Riyadh Packaging Co."
                required
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Current Stock (Units)
              </label>
              <input
                type="number"
                min="0"
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Daily Burn Rate (Units/Day)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={dailyBurnRate}
                onChange={(e) => setDailyBurnRate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Supplier Lead Time (Days)
              </label>
              <input
                type="number"
                min="0"
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Safety Buffer (Days)
              </label>
              <input
                type="number"
                min="0"
                value={safetyBufferDays}
                onChange={(e) => setSafetyBufferDays(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Unit Cost (SAR)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={unitCostSar}
                onChange={(e) => setUnitCostSar(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Est. Urgent Freight Premium (SAR)
              </label>
              <input
                type="number"
                min="0"
                value={urgentFreightPremiumSar}
                onChange={(e) => setUrgentFreightPremiumSar(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {isEdit && onDelete && initial ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(initial.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove SKU
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {isEdit ? "Save Changes" : "Add Consumable"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

import {
  ConsumableItem,
  ConsumableStatus,
  SupplierPoDraft,
} from "@/types/consumable";

export function getReorderPoint(item: ConsumableItem): number {
  return Math.ceil(
    item.dailyBurnRate * (item.leadTimeDays + item.safetyBufferDays)
  );
}

export function getDaysRemaining(item: ConsumableItem): number {
  if (item.dailyBurnRate <= 0) return 999;
  return Math.floor(item.currentStock / item.dailyBurnRate);
}

export function getConsumableStatus(item: ConsumableItem): ConsumableStatus {
  const daysLeft = getDaysRemaining(item);
  const reorderPoint = getReorderPoint(item);
  if (daysLeft <= item.leadTimeDays) return "Critical";
  if (item.currentStock <= reorderPoint) return "Reorder Now";
  return "Healthy";
}

export function getRecommendedOrderQty(item: ConsumableItem): number {
  const target30Days = Math.ceil(item.dailyBurnRate * 30);
  const needed = Math.max(target30Days - item.currentStock, getReorderPoint(item));
  return Math.max(needed, 1);
}

export interface ConsumableSummary {
  totalSkus: number;
  belowReorderCount: number;
  criticalCount: number;
  estMonthlySpendSar: number;
  potentialSavingsSar: number;
}

export function computeConsumableSummary(
  items: ConsumableItem[]
): ConsumableSummary {
  const totalSkus = items.length;
  let belowReorderCount = 0;
  let criticalCount = 0;
  let estMonthlySpendSar = 0;
  let potentialSavingsSar = 0;

  for (const item of items) {
    const status = getConsumableStatus(item);
    if (status === "Critical") {
      criticalCount += 1;
      belowReorderCount += 1;
      potentialSavingsSar += item.urgentFreightPremiumSar;
    } else if (status === "Reorder Now") {
      belowReorderCount += 1;
      potentialSavingsSar += item.urgentFreightPremiumSar;
    }
    estMonthlySpendSar += Math.round(
      item.dailyBurnRate * 30 * item.unitCostSar
    );
  }

  return {
    totalSkus,
    belowReorderCount,
    criticalCount,
    estMonthlySpendSar,
    potentialSavingsSar,
  };
}

export function groupReorderBySupplier(
  items: ConsumableItem[]
): SupplierPoDraft[] {
  const grouped = new Map<string, SupplierPoDraft["items"]>();

  for (const item of items) {
    const status = getConsumableStatus(item);
    if (status === "Healthy") continue;
    const recommendedQty = getRecommendedOrderQty(item);
    const lineTotalSar = recommendedQty * item.unitCostSar;
    const list = grouped.get(item.supplier) ?? [];
    list.push({ item, recommendedQty, lineTotalSar, status });
    grouped.set(item.supplier, list);
  }

  const drafts: SupplierPoDraft[] = [];
  for (const [supplier, poItems] of grouped.entries()) {
    const totalOrderSar = poItems.reduce((s, x) => s + x.lineTotalSar, 0);
    const avoidedUrgentPremiumSar = poItems.reduce(
      (s, x) => s + x.item.urgentFreightPremiumSar,
      0
    );

    const lines = poItems
      .map(
        (x) =>
          `- ${x.item.sku} | ${x.item.name}: ${x.recommendedQty} units @ ${x.item.unitCostSar.toLocaleString()} SAR = ${x.lineTotalSar.toLocaleString()} SAR (${x.status})`
      )
      .join("\n");

    drafts.push({
      supplier,
      items: poItems,
      totalOrderSar,
      avoidedUrgentPremiumSar,
      emailSubject: `Scheduled Replenishment PO — ${supplier} (${poItems.length} item${poItems.length > 1 ? "s" : ""})`,
      emailBody: `Hello ${supplier} Sales Team,\n\nPlease process the following scheduled replenishment Purchase Order to maintain our standard stock cover:\n\n${lines}\n\nTotal Order Value: ${totalOrderSar.toLocaleString()} SAR\n\nPlease confirm expected dispatch and arrival dates.\n\nThank you,\nProcurement Team`,
    });
  }

  return drafts.sort((a, b) => b.totalOrderSar - a.totalOrderSar);
}

export type ConsumableStatus = "Critical" | "Reorder Now" | "Healthy";

export interface ConsumableItem {
  id: string;
  sku: string;
  name: string;
  supplier: string;
  imageUrl?: string;
  currentStock: number;
  dailyBurnRate: number;
  leadTimeDays: number;
  safetyBufferDays: number;
  unitCostSar: number;
  urgentFreightPremiumSar: number;
}

export interface SupplierPoDraft {
  supplier: string;
  items: {
    item: ConsumableItem;
    recommendedQty: number;
    lineTotalSar: number;
    status: ConsumableStatus;
  }[];
  totalOrderSar: number;
  avoidedUrgentPremiumSar: number;
  emailSubject: string;
  emailBody: string;
}

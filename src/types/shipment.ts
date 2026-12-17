export type ShipmentDirection = "Inbound" | "Outbound";

export type ShipmentStatus =
  | "Scheduled"
  | "In Transit"
  | "Delayed"
  | "Customs Hold"
  | "Delivered";

export type ShipmentCategory =
  | "Consumables"
  | "Merchandise"
  | "Display Fixtures";

export interface Shipment {
  id: string;
  reference: string;
  direction: ShipmentDirection;
  partner: string;
  itemsSummary: string;
  category: ShipmentCategory;
  carrier: string;
  origin: string;
  destination: string;
  plannedArrival: string; // YYYY-MM-DD
  actualOrEta: string; // YYYY-MM-DD
  displayDate?: string; // YYYY-MM-DD
  status: ShipmentStatus;
  plannedCost: number;
  actualCost: number;
  delayReason?: string;
  isUrgentPurchase?: boolean;
}

export interface AlertItem {
  id: string;
  shipmentId: string;
  severity: "critical" | "warning";
  type: "Display Risk" | "Delivery Delay" | "Cost Overrun";
  title: string;
  description: string;
  recommendedAction: string;
  emailRecipient: string;
  emailSubject: string;
  emailBody: string;
}

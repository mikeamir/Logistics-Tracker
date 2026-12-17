import { AlertItem, Shipment } from "@/types/shipment";

export function getDelayDays(shipment: Shipment): number {
  const planned = new Date(shipment.plannedArrival + "T00:00:00");
  const actual = new Date(shipment.actualOrEta + "T00:00:00");
  const diffMs = actual.getTime() - planned.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function isDisplayAtRisk(shipment: Shipment): boolean {
  if (!shipment.displayDate || shipment.status === "Delivered") return false;
  return shipment.actualOrEta > shipment.displayDate;
}

export function getCostVariance(shipment: Shipment): {
  diff: number;
  percent: number;
} {
  const diff = shipment.actualCost - shipment.plannedCost;
  const percent =
    shipment.plannedCost > 0 ? (diff / shipment.plannedCost) * 100 : 0;
  return { diff, percent };
}

export interface DashboardSummary {
  total: number;
  inboundCount: number;
  outboundCount: number;
  onTimeRate: number;
  delayedCount: number;
  displayRiskCount: number;
  totalPlannedCost: number;
  totalActualCost: number;
  costVariance: number;
  costVariancePercent: number;
  urgentCount: number;
}

export function computeSummary(shipments: Shipment[]): DashboardSummary {
  const total = shipments.length;
  const inboundCount = shipments.filter((s) => s.direction === "Inbound").length;
  const outboundCount = shipments.filter(
    (s) => s.direction === "Outbound"
  ).length;

  const delayedCount = shipments.filter(
    (s) =>
      s.status === "Delayed" ||
      s.status === "Customs Hold" ||
      getDelayDays(s) > 0
  ).length;

  const onTimeCount = total - delayedCount;
  const onTimeRate = total > 0 ? Math.round((onTimeCount / total) * 100) : 100;

  const displayRiskCount = shipments.filter(isDisplayAtRisk).length;

  const totalPlannedCost = shipments.reduce((sum, s) => sum + s.plannedCost, 0);
  const totalActualCost = shipments.reduce((sum, s) => sum + s.actualCost, 0);
  const costVariance = totalActualCost - totalPlannedCost;
  const costVariancePercent =
    totalPlannedCost > 0 ? (costVariance / totalPlannedCost) * 100 : 0;

  const urgentCount = shipments.filter((s) => s.isUrgentPurchase).length;

  return {
    total,
    inboundCount,
    outboundCount,
    onTimeRate,
    delayedCount,
    displayRiskCount,
    totalPlannedCost,
    totalActualCost,
    costVariance,
    costVariancePercent,
    urgentCount,
  };
}

export function generateAutomatedAlerts(shipments: Shipment[]): AlertItem[] {
  const alerts: AlertItem[] = [];

  for (const s of shipments) {
    const delayDays = getDelayDays(s);
    const displayRisk = isDisplayAtRisk(s);
    const { diff, percent } = getCostVariance(s);

    if (displayRisk && s.displayDate) {
      alerts.push({
        id: `alert-display-${s.id}`,
        shipmentId: s.id,
        severity: "critical",
        type: "Display Risk",
        title: `${s.id} threatens ${s.displayDate} product display`,
        description: `${s.partner} (${s.itemsSummary}) ETA is ${s.actualOrEta}, missing the scheduled display date (${s.displayDate}).`,
        recommendedAction:
          s.direction === "Inbound"
            ? "Escalate with supplier/carrier or allocate backup stock."
            : "Notify store merchandising team to adjust floor plan.",
        emailRecipient: "merchandising@company.com, ops-lead@company.com",
        emailSubject: `[URGENT] Display Date At Risk: ${s.reference} (${s.partner})`,
        emailBody: `Automated Alert from Logistics Control Tower:\n\nShipment ${s.id} (${s.reference}) for "${s.itemsSummary}" has an updated ETA of ${s.actualOrEta}, which is past the scheduled product display date of ${s.displayDate}.\n\nCurrent Status: ${s.status}\nReason: ${s.delayReason || "Carrier/Supplier delay"}\n\nPlease review backup inventory or adjust the store display schedule.`,
      });
    } else if (
      s.status === "Delayed" ||
      s.status === "Customs Hold" ||
      delayDays > 0
    ) {
      alerts.push({
        id: `alert-delay-${s.id}`,
        shipmentId: s.id,
        severity: "warning",
        type: "Delivery Delay",
        title: `${s.id} delayed by ${Math.max(delayDays, 1)} day(s)`,
        description: `${s.partner} (${s.carrier}) — ${s.delayReason || "Delayed in transit"}.`,
        recommendedAction: "Send automated status check-in to carrier/supplier.",
        emailRecipient: `dispatch@${s.partner.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
        emailSubject: `Delivery Status Check-In: ${s.reference} (${s.id})`,
        emailBody: `Hello ${s.partner} team,\n\nOur automated shipment tracker flagged ${s.reference} (${s.id}) as ${s.status} (Planned: ${s.plannedArrival}, Current ETA: ${s.actualOrEta}).\n\nPlease confirm the revised delivery window and any updated tracking details.\n\nThank you,\nProcurement & Logistics Team`,
      });
    }

    if (percent >= 15 && diff > 0) {
      alerts.push({
        id: `alert-cost-${s.id}`,
        shipmentId: s.id,
        severity: "warning",
        type: "Cost Overrun",
        title: `${s.id} is +${Math.round(percent)}% over freight budget`,
        description: `Actual cost SAR ${s.actualCost.toLocaleString()} vs planned SAR ${s.plannedCost.toLocaleString()} (+${diff.toLocaleString()} SAR).`,
        recommendedAction:
          "Audit freight invoice and review urgent-order root cause.",
        emailRecipient: "procurement-finance@company.com",
        emailSubject: `Freight Budget Variance Alert: ${s.reference} (+${diff} SAR)`,
        emailBody: `Automated Cost Control Alert:\n\nShipment ${s.id} (${s.reference}) exceeded its planned logistics budget of ${s.plannedCost} SAR by ${diff} SAR (+${Math.round(percent)}%).\n\nSupplier/Partner: ${s.partner}\nUrgent Purchase: ${s.isUrgentPurchase ? "Yes" : "No"}\nNotes: ${s.delayReason || "N/A"}\n\nPlease review for cost-recovery or carrier rate audit.`,
      });
    }
  }

  return alerts.sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === "critical" ? -1 : 1
  );
}

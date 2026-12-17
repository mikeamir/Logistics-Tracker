import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  computeConsumableSummary,
  getConsumableStatus,
  getDaysRemaining,
  getReorderPoint,
} from "@/lib/consumableMetrics";
import {
  computeSummary,
  getDelayDays,
  isDisplayAtRisk,
} from "@/lib/shipmentMetrics";
import { ConsumableItem } from "@/types/consumable";
import { Shipment } from "@/types/shipment";

export function exportShipmentsPdf(shipments: Shipment[]) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const summary = computeSummary(shipments);
  const timestamp = new Date().toLocaleString();

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text("Logistics Control Tower — Shipments Report", 40, 42);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${timestamp}   |   Total: ${summary.total} (${summary.inboundCount} Inbound, ${summary.outboundCount} Outbound)   |   On-Time: ${summary.onTimeRate}%   |   Display Risks: ${summary.displayRiskCount}   |   Total Spend: SAR ${summary.totalActualCost.toLocaleString()} (Plan: SAR ${summary.totalPlannedCost.toLocaleString()})`,
    40,
    60
  );

  autoTable(doc, {
    startY: 76,
    head: [
      [
        "ID / Ref",
        "Dir",
        "Partner",
        "Items",
        "Carrier",
        "Planned",
        "ETA / Actual",
        "Display Date",
        "Status",
        "Cost (SAR)",
      ],
    ],
    body: shipments.map((s) => {
      const delay = getDelayDays(s);
      const risk = isDisplayAtRisk(s);
      return [
        `${s.id}\n${s.reference}`,
        s.direction,
        s.partner,
        s.itemsSummary,
        s.carrier,
        s.plannedArrival,
        delay > 0 ? `${s.actualOrEta} (+${delay}d)` : s.actualOrEta,
        s.displayDate ? (risk ? `${s.displayDate} (AT RISK)` : s.displayDate) : "—",
        s.status,
        `SAR ${s.actualCost.toLocaleString()}\n(Plan ${s.plannedCost.toLocaleString()})`,
      ];
    }),
    styles: { fontSize: 8, cellPadding: 5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save("shipments-report.pdf");
}

export function exportConsumablesPdf(items: ConsumableItem[]) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const summary = computeConsumableSummary(items);
  const timestamp = new Date().toLocaleString();

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text("Logistics Control Tower — Consumables & Reorder Report", 40, 42);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${timestamp}   |   SKUs: ${summary.totalSkus}   |   Below Reorder: ${summary.belowReorderCount}   |   Critical: ${summary.criticalCount}   |   Est. Monthly Spend: SAR ${summary.estMonthlySpendSar.toLocaleString()}   |   Avoidable Urgent Fees: SAR ${summary.potentialSavingsSar.toLocaleString()}`,
    40,
    60
  );

  autoTable(doc, {
    startY: 76,
    head: [
      [
        "SKU",
        "Item Name",
        "Supplier",
        "Stock",
        "Burn/Day",
        "Lead Time",
        "Reorder Pt",
        "Days Left",
        "Status",
        "Unit Cost (SAR)",
      ],
    ],
    body: items.map((item) => {
      const reorderPt = getReorderPoint(item);
      const daysLeft = getDaysRemaining(item);
      const status = getConsumableStatus(item);
      return [
        item.sku,
        item.name,
        item.supplier,
        item.currentStock.toLocaleString(),
        String(item.dailyBurnRate),
        `${item.leadTimeDays}d (+${item.safetyBufferDays}d)`,
        reorderPt.toLocaleString(),
        daysLeft >= 999 ? "∞" : `${daysLeft}d`,
        status,
        `SAR ${item.unitCostSar.toLocaleString()}`,
      ];
    }),
    styles: { fontSize: 8, cellPadding: 5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save("consumables-report.pdf");
}

"use client";

import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Clock,
  Package,
} from "lucide-react";
import { DashboardSummary } from "@/lib/shipmentMetrics";

interface KpiCardsProps {
  summary: DashboardSummary;
}

export function KpiCards({ summary }: KpiCardsProps) {
  const isOverBudget = summary.costVariance > 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Shipments
          </span>
          <div className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Package className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {summary.total}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {summary.urgentCount} urgent
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <ArrowDownLeft className="h-3 w-3" />
            {summary.inboundCount} Inbound
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <ArrowUpRight className="h-3 w-3" />
            {summary.outboundCount} Outbound
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            On-Time Rate
          </span>
          <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {summary.onTimeRate}%
          </span>
          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
            {summary.delayedCount} delayed / held
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${
              summary.onTimeRate >= 80
                ? "bg-emerald-500"
                : summary.onTimeRate >= 60
                  ? "bg-amber-500"
                  : "bg-rose-500"
            }`}
            style={{ width: `${summary.onTimeRate}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Display Schedule Risks
          </span>
          <div
            className={`rounded-lg p-2 ${
              summary.displayRiskCount > 0
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span
            className={`text-3xl font-bold ${
              summary.displayRiskCount > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-900 dark:text-slate-100"
            }`}
          >
            {summary.displayRiskCount}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ETA past display date
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          {summary.displayRiskCount > 0
            ? "Early-warning: store launch dates affected"
            : "All scheduled display dates are currently safe"}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Logistics Spend
          </span>
          <div className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Banknote className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            SAR {summary.totalActualCost.toLocaleString()}
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${
              isOverBudget
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
            }`}
          >
            {isOverBudget ? "+" : ""}
            {summary.costVariancePercent.toFixed(1)}%
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          Planned budget: SAR {summary.totalPlannedCost.toLocaleString()} (
          {isOverBudget ? "+" : ""}
          {summary.costVariance.toLocaleString()} SAR)
        </p>
      </div>
    </div>
  );
}

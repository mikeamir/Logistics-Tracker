"use client";

import { useState } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Mail,
  Send,
  X,
} from "lucide-react";
import { AlertItem } from "@/types/shipment";

interface AutomationAlertsPanelProps {
  alerts: AlertItem[];
  onSelectShipment: (shipmentId: string) => void;
}

export function AutomationAlertsPanel({
  alerts,
  onSelectShipment,
}: AutomationAlertsPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [previewAlert, setPreviewAlert] = useState<AlertItem | null>(null);

  if (alerts.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          <strong>Automated Monitor:</strong> No active delivery delays, display
          schedule risks, or freight budget overruns detected.
        </span>
      </div>
    );
  }

  const criticalCount = alerts.filter((a) => a.severity === "critical").length;

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-xs dark:border-amber-900/70 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between bg-amber-50/80 px-5 py-3.5 text-left transition hover:bg-amber-50 dark:bg-amber-950/30 dark:hover:bg-amber-950/45"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Automated Early-Warning & Action Center
                </h2>
                <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900/70 dark:text-amber-200">
                  {alerts.length} active
                </span>
                {criticalCount > 0 && (
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                    {criticalCount} display risk
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Auto-detected exceptions from planned dates, display schedules,
                and freight budgets
              </p>
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          )}
        </button>

        {expanded && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {alerts.map((alert) => {
              const isSent = !!sentIds[alert.id];
              return (
                <div
                  key={alert.id}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        alert.severity === "critical"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase ${
                            alert.severity === "critical"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                          }`}
                        >
                          {alert.type}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectShipment(alert.shipmentId)}
                          className="text-sm font-semibold text-slate-900 hover:text-blue-600 hover:underline dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {alert.title}
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {alert.description}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Recommended: {alert.recommendedAction}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isSent ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Alert Dispatched
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPreviewAlert(alert)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Mail className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        Simulate Auto-Alert
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/70">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Simulated Automation Preview
                </span>
                <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Automated Notification Draft
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAlert(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div>
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  To:{" "}
                </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {previewAlert.emailRecipient}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Subject:{" "}
                </span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {previewAlert.emailSubject}
                </span>
              </div>
              <hr className="border-slate-200 dark:border-slate-800" />
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {previewAlert.emailBody}
              </pre>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewAlert(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setSentIds((prev) => ({ ...prev, [previewAlert.id]: true }));
                  setPreviewAlert(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" />
                Send Demo Notification
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

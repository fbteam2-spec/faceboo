"use client";

import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { RangePicker, Spinner } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { baht } from "@/lib/format";
import type { AlertItem, SettingsDTO } from "@/lib/types";

interface AlertsResp {
  alerts: AlertItem[];
  settings: SettingsDTO;
}

const STYLE: Record<string, { box: string; icon: string; label: string }> = {
  critical: { box: "border-red-200 bg-red-50", icon: "🛑", label: "ด่วน" },
  warning: { box: "border-amber-200 bg-amber-50", icon: "⚠️", label: "เตือน" },
  info: { box: "border-blue-200 bg-blue-50", icon: "ℹ️", label: "ข้อมูล" },
  success: { box: "border-green-200 bg-green-50", icon: "🚀", label: "โอกาส" },
};

export default function AlertsPage() {
  const [range, setRange] = useState("last_7d");
  const { data, loading } = useApi<AlertsResp>(`/api/alerts?range=${range}`);

  const counts = data
    ? data.alerts.reduce<Record<string, number>>((a, x) => {
        a[x.severity] = (a[x.severity] ?? 0) + 1;
        return a;
      }, {})
    : {};

  return (
    <div>
      <PageHeader
        title="ศูนย์แจ้งเตือน"
        subtitle="ตรวจจับแอดที่ผิดปกติจากเงื่อนไขที่ตั้งไว้ในหน้าตั้งค่า"
        right={<RangePicker value={range} onChange={setRange} />}
      />
      <div className="p-6 space-y-4">
        {loading && !data ? (
          <Spinner />
        ) : data && data.alerts.length > 0 ? (
          <>
            <div className="flex flex-wrap gap-2">
              {Object.entries(STYLE).map(([k, s]) =>
                counts[k] ? (
                  <span key={k} className={`badge ${s.box} text-slate-700`}>
                    {s.icon} {s.label} {counts[k]}
                  </span>
                ) : null
              )}
            </div>
            <div className="space-y-2">
              {data.alerts.map((a) => {
                const s = STYLE[a.severity];
                return (
                  <div key={a.id} className={`card border ${s.box} p-4`}>
                    <div className="flex items-start gap-3">
                      <span className="text-xl">{s.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-800">{a.title}</div>
                        <div className="text-sm text-slate-600">{a.detail}</div>
                        <div className="mt-1 text-xs text-slate-400">โฆษณา: {a.entityName}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="card p-10 text-center text-slate-400">
            <div className="text-3xl">✅</div>
            <div className="mt-2">ไม่มีการแจ้งเตือน ทุกอย่างปกติดี</div>
          </div>
        )}

        {data && (
          <div className="card p-4 text-xs text-slate-500">
            <div className="mb-1 font-semibold text-slate-600">เงื่อนไขที่ใช้ตรวจ (แก้ได้ในหน้าตั้งค่า)</div>
            <ul className="space-y-0.5">
              <li>• ใช้เงินเกิน {baht(data.settings.spendNoSaleLimit)} แต่ไม่มียอดขาย → แจ้งด่วน</li>
              <li>• CPA เกินเป้า {baht(data.settings.targetCpa)} × {data.settings.cpaAlertMultiplier} → เตือน</li>
              <li>• ROAS ต่ำกว่า {data.settings.roasAlertFloor} → ขาดทุน (ด่วน)</li>
              <li>• ROAS สูงกว่า {data.settings.profitSpikeRoas} → กำไรดีผิดปกติ (โอกาสสเกล)</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import EntityTree from "@/components/EntityTree";
import PageHeader from "@/components/PageHeader";
import { RangePicker, ScoreBadge, Spinner, StatCard } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { baht, pct, roasFmt } from "@/lib/format";
import type { DerivedMetrics, EntityNode, SettingsDTO } from "@/lib/types";

interface TreeResp {
  settings: SettingsDTO;
  campaigns: EntityNode[];
  totals: DerivedMetrics;
  accountScore: number;
}

export default function Dashboard() {
  const [range, setRange] = useState("last_7d");
  const { data, loading, reload } = useApi<TreeResp>(`/api/tree?range=${range}`);

  return (
    <div>
      <PageHeader
        title="แดชบอร์ดรายงานผล"
        subtitle="ภาพรวมโฆษณาทั้งบัญชี พร้อมคำแนะนำรายตัว"
        right={<RangePicker value={range} onChange={setRange} />}
      />

      <div className="p-6 space-y-6">
        {loading && !data ? (
          <Spinner />
        ) : data ? (
          <>
            {/* KPI ภาพรวม */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <StatCard label="ใช้จ่ายรวม" value={baht(data.totals.spend)} />
              <StatCard label="ยอดขายรวม" value={baht(data.totals.revenue)} />
              <StatCard
                label="ROAS เฉลี่ย"
                value={roasFmt(data.totals.roas)}
                tone={data.totals.roas >= data.settings.targetRoas ? "good" : "warn"}
                sub={`เป้า ${data.settings.targetRoas}x`}
              />
              <StatCard
                label="CPA เฉลี่ย"
                value={data.totals.conversions > 0 ? baht(data.totals.cpa) : "—"}
                tone={data.totals.cpa <= data.settings.targetCpa ? "good" : "warn"}
                sub={`เป้า ${baht(data.settings.targetCpa)}`}
              />
              <StatCard label="Conversion" value={String(data.totals.conversions)} />
              <StatCard
                label="กำไรโดยประมาณ"
                value={baht(data.totals.profit)}
                tone={data.totals.profit >= 0 ? "good" : "bad"}
                sub={`มาร์จิน ${pct(data.totals.profitMargin)}`}
              />
            </div>

            {/* แถวเสริม: สุขภาพบัญชี + metric รอง */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
              <div className="card p-4 flex items-center gap-4">
                <ScoreBadge score={data.accountScore} />
                <div>
                  <div className="text-xs font-medium text-slate-500">สุขภาพบัญชี</div>
                  <div className="text-sm font-semibold text-slate-800">
                    {data.accountScore >= 70
                      ? "แข็งแรงดี"
                      : data.accountScore >= 45
                      ? "พอใช้ ควรปรับ"
                      : "ต้องรีบแก้"}
                  </div>
                </div>
              </div>
              <StatCard label="CTR เฉลี่ย" value={pct(data.totals.ctr)} />
              <StatCard label="CPC เฉลี่ย" value={baht(data.totals.cpc, 2)} />
              <StatCard label="CPM เฉลี่ย" value={baht(data.totals.cpm)} />
            </div>

            {/* ตารางแยกตามแคมเปญ / ชุดโฆษณา / โฆษณา */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-700">
                  แยกตามแคมเปญ → ชุดโฆษณา → โฆษณา
                </h2>
                <button className="btn-ghost text-xs" onClick={reload}>
                  ↻ รีเฟรช
                </button>
              </div>
              <EntityTree campaigns={data.campaigns} reload={reload} />
            </div>
          </>
        ) : (
          <div className="text-slate-400">ไม่มีข้อมูล</div>
        )}
      </div>
    </div>
  );
}

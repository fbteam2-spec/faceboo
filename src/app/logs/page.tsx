"use client";

import PageHeader from "@/components/PageHeader";
import { Spinner } from "@/components/ui";
import { useApi } from "@/components/useApi";

interface Log {
  id: string;
  entityType: string;
  entityName: string;
  action: string;
  actor: string;
  reason: string;
  source: string;
  createdAt: string;
}

const TYPE_LABEL: Record<string, string> = {
  campaign: "แคมเปญ",
  ad_set: "ชุดโฆษณา",
  ad: "โฆษณา",
};

export default function LogsPage() {
  const { data, loading } = useApi<{ logs: Log[] }>("/api/logs");

  return (
    <div>
      <PageHeader title="ประวัติการสั่งงาน" subtitle="ใครสั่งเปิด/ปิดอะไร เมื่อไร เพราะอะไร" />
      <div className="p-6">
        {loading && !data ? (
          <Spinner />
        ) : data && data.logs.length > 0 ? (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="px-4 py-2">เวลา</th>
                  <th className="px-4 py-2">การกระทำ</th>
                  <th className="px-4 py-2">รายการ</th>
                  <th className="px-4 py-2">โดย</th>
                  <th className="px-4 py-2">เหตุผล</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100">
                    <td className="px-4 py-2 whitespace-nowrap text-slate-500">
                      {new Date(l.createdAt).toLocaleString("th-TH")}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={`badge ${
                          l.action === "PAUSE"
                            ? "bg-red-100 text-red-700 border-red-200"
                            : "bg-green-100 text-green-700 border-green-200"
                        }`}
                      >
                        {l.action === "PAUSE" ? "⏸ ปิด" : "▶ เปิด"}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <div className="font-medium text-slate-800">{l.entityName}</div>
                      <div className="text-xs text-slate-400">{TYPE_LABEL[l.entityType] ?? l.entityType}</div>
                    </td>
                    <td className="px-4 py-2 text-slate-600">{l.actor}</td>
                    <td className="px-4 py-2 text-slate-500">{l.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card p-10 text-center text-slate-400">ยังไม่มีประวัติการสั่งงาน</div>
        )}
      </div>
    </div>
  );
}

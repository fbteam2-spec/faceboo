"use client";

import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Spinner } from "@/components/ui";
import { useApi } from "@/components/useApi";

interface Rule {
  id: string;
  name: string;
  metric: string;
  operator: string;
  threshold: number;
  action: string;
  scope: string;
  enabled: boolean;
}

const METRIC_LABEL: Record<string, string> = {
  spend: "ใช้จ่าย (฿)",
  roas: "ROAS",
  cpa: "CPA (฿)",
  conversions: "Conversion",
  ctr: "CTR (%)",
  cpc: "CPC (฿)",
};
const OP_LABEL: Record<string, string> = { gt: ">", gte: "≥", lt: "<", lte: "≤" };
const ACTION_LABEL: Record<string, { t: string; c: string }> = {
  SUGGEST_PAUSE: { t: "แนะนำปิด", c: "bg-red-100 text-red-700 border-red-200" },
  SUGGEST_SCALE: { t: "แนะนำเพิ่มงบ", c: "bg-blue-100 text-blue-700 border-blue-200" },
  ALERT: { t: "แจ้งเตือน", c: "bg-amber-100 text-amber-700 border-amber-200" },
};

export default function RulesPage() {
  const { data, loading, reload } = useApi<{ rules: Rule[] }>("/api/rules");
  const [form, setForm] = useState({
    name: "",
    metric: "spend",
    operator: "gte",
    threshold: 0,
    action: "ALERT",
    scope: "ad",
  });
  const [busy, setBusy] = useState(false);

  async function toggle(r: Rule) {
    await fetch("/api/rules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: r.id, enabled: !r.enabled }),
    });
    reload();
  }
  async function remove(id: string) {
    if (!confirm("ลบกฎนี้?")) return;
    await fetch(`/api/rules?id=${id}`, { method: "DELETE" });
    reload();
  }
  async function add() {
    if (!form.name.trim()) return alert("กรุณาตั้งชื่อกฎ");
    setBusy(true);
    await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ ...form, name: "", threshold: 0 });
    setBusy(false);
    reload();
  }

  return (
    <div>
      <PageHeader
        title="กฎอัตโนมัติ"
        subtitle="ตั้งเงื่อนไขให้ระบบช่วยจับ — โหมดนี้ยัง 'แนะนำ' เท่านั้น ไม่สั่งปิด/เปิดเอง"
      />
      <div className="p-6 space-y-6">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          🔒 เพื่อความปลอดภัย ระบบจะ <b>แนะนำ</b> เท่านั้น การเปิด/ปิดจริงต้องกดยืนยันเองเสมอ
        </div>

        {/* ฟอร์มเพิ่มกฎ */}
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">+ เพิ่มกฎใหม่</h2>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
            <input
              className="md:col-span-2"
              placeholder="ชื่อกฎ เช่น 'CPA แพงเกิน'"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <select value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value })}>
              {Object.entries(METRIC_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select value={form.operator} onChange={(e) => setForm({ ...form, operator: e.target.value })}>
              {Object.entries(OP_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="ค่า"
              value={form.threshold}
              onChange={(e) => setForm({ ...form, threshold: Number(e.target.value) })}
            />
            <select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })}>
              {Object.entries(ACTION_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.t}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex justify-end">
            <button className="btn-primary" onClick={add} disabled={busy}>
              {busy ? "กำลังเพิ่ม..." : "เพิ่มกฎ"}
            </button>
          </div>
        </div>

        {/* รายการกฎ */}
        {loading && !data ? (
          <Spinner />
        ) : (
          <div className="space-y-2">
            {data?.rules.map((r) => {
              const a = ACTION_LABEL[r.action] ?? { t: r.action, c: "" };
              return (
                <div key={r.id} className="card flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggle(r)}
                      className={`relative h-5 w-9 rounded-full transition-colors ${
                        r.enabled ? "bg-brand" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                          r.enabled ? "translate-x-4" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                    <div>
                      <div className="font-medium text-slate-800">{r.name}</div>
                      <div className="text-xs text-slate-500">
                        ถ้า {METRIC_LABEL[r.metric] ?? r.metric} {OP_LABEL[r.operator]} {r.threshold} →{" "}
                        <span className={`badge ${a.c}`}>{a.t}</span>
                      </div>
                    </div>
                  </div>
                  <button className="text-slate-400 hover:text-bad text-sm" onClick={() => remove(r.id)}>
                    ลบ
                  </button>
                </div>
              );
            })}
            {data?.rules.length === 0 && (
              <div className="card p-8 text-center text-slate-400">ยังไม่มีกฎ</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

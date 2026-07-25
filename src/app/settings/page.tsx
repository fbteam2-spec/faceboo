"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Spinner } from "@/components/ui";
import { useApi } from "@/components/useApi";
import type { SettingsDTO } from "@/lib/types";

function Field({
  label,
  hint,
  value,
  onChange,
  step = "1",
  prefix,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
  step?: string;
  prefix?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-slate-700">{label}</label>
      {hint && <div className="text-xs text-slate-400">{hint}</div>}
      <div className="mt-1 flex items-center gap-2">
        {prefix && <span className="text-slate-400 text-sm">{prefix}</span>}
        <input
          type="number"
          step={step}
          className="w-full"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { data, loading } = useApi<SettingsDTO>("/api/settings");
  const [form, setForm] = useState<SettingsDTO | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (loading || !form) return <Spinner />;

  const set = (k: keyof SettingsDTO, v: number) => {
    setForm({ ...form, [k]: v });
    setSaved(false);
  };

  async function save() {
    setBusy(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setBusy(false);
    setSaved(true);
  }

  const margin = form.sellingPrice - form.productCost;

  return (
    <div>
      <PageHeader
        title="ตั้งค่าธุรกิจ"
        subtitle="ค่าเหล่านี้ใช้คำนวณกำไร คะแนน และการแจ้งเตือนทั้งหมด"
        right={
          <button className="btn-primary" onClick={save} disabled={busy}>
            {busy ? "กำลังบันทึก..." : saved ? "✓ บันทึกแล้ว" : "บันทึก"}
          </button>
        }
      />
      <div className="p-6 space-y-6 max-w-3xl">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">ต้นทุน & ราคา</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="ต้นทุนสินค้า / ชิ้น" prefix="฿" value={form.productCost} onChange={(v) => set("productCost", v)} />
            <Field label="ราคาขาย / ชิ้น" prefix="฿" value={form.sellingPrice} onChange={(v) => set("sellingPrice", v)} />
          </div>
          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            กำไรต่อชิ้น (ก่อนหักค่าแอด): <b className={margin >= 0 ? "text-good" : "text-bad"}>฿{margin.toLocaleString()}</b>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">เป้าหมาย</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="CPA เป้าหมาย" prefix="฿" value={form.targetCpa} onChange={(v) => set("targetCpa", v)} />
            <Field label="ROAS เป้าหมาย" step="0.1" value={form.targetRoas} onChange={(v) => set("targetRoas", v)} hint="เช่น 3 = คืน 3 เท่า" />
            <Field label="งบสูงสุด / วัน" prefix="฿" value={form.maxDailyBudget} onChange={(v) => set("maxDailyBudget", v)} />
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">เงื่อนไขการแจ้งเตือน</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field
              label="ใช้เงินเกินเท่านี้แต่ไม่มียอดขาย → เตือน"
              prefix="฿"
              value={form.spendNoSaleLimit}
              onChange={(v) => set("spendNoSaleLimit", v)}
            />
            <Field
              label="CPA เกินเป้ากี่เท่า → เตือน"
              step="0.1"
              value={form.cpaAlertMultiplier}
              onChange={(v) => set("cpaAlertMultiplier", v)}
              hint="เช่น 1.5 = เกินเป้า 1.5 เท่า"
            />
            <Field
              label="ROAS ต่ำกว่านี้ → ขาดทุน (เตือนด่วน)"
              step="0.1"
              value={form.roasAlertFloor}
              onChange={(v) => set("roasAlertFloor", v)}
              hint="ปกติ = 1 (จุดคุ้มค่าแอด)"
            />
            <Field
              label="ROAS สูงกว่านี้ → กำไรดีผิดปกติ"
              step="0.1"
              value={form.profitSpikeRoas}
              onChange={(v) => set("profitSpikeRoas", v)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

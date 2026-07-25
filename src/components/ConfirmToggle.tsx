"use client";

import { useState } from "react";
import type { EntityLevel, EntityStatus } from "@/lib/types";

const LEVEL_LABEL: Record<EntityLevel, string> = {
  campaign: "แคมเปญ",
  adset: "ชุดโฆษณา",
  ad: "โฆษณา",
};

export default function ConfirmToggle({
  level,
  id,
  name,
  status,
  onDone,
  size = "md",
}: {
  level: EntityLevel;
  id: string;
  name: string;
  status: EntityStatus;
  onDone?: () => void;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const target: EntityStatus = status === "ACTIVE" ? "PAUSED" : "ACTIVE";
  const isPause = target === "PAUSED";

  async function submit() {
    setBusy(true);
    try {
      const res = await fetch("/api/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level, id, name, status: target, reason, actor: "fbteam2" }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "error");
      setOpen(false);
      setReason("");
      onDone?.();
    } catch (e) {
      alert("เกิดข้อผิดพลาด: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const btnCls = size === "sm" ? "px-2 py-1 text-xs" : "";

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`${isPause ? "btn-ghost" : "btn-success"} ${btnCls}`}
      >
        {isPause ? "⏸ ปิด" : "▶ เปิด"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-md p-5">
            <h3 className="text-lg font-bold">
              ยืนยันการ{isPause ? "ปิด" : "เปิด"}
              {LEVEL_LABEL[level]}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {isPause
                ? "การปิดจะหยุดการใช้เงินของ"
                : "การเปิดจะทำให้เริ่มใช้เงินของ"}
              {LEVEL_LABEL[level]}นี้
            </p>
            <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm font-medium">
              {name}
            </div>

            {level !== "ad" && (
              <p className="mt-2 text-xs text-amber-600">
                ⚠️ การ{isPause ? "ปิด" : "เปิด"}{LEVEL_LABEL[level]} มีผลกับรายการย่อยทั้งหมดภายใน
              </p>
            )}

            <label className="mt-3 block text-xs font-medium text-slate-600">
              เหตุผล (บันทึกลงประวัติ)
            </label>
            <input
              className="mt-1 w-full"
              placeholder={isPause ? "เช่น ROAS ต่ำกว่าเป้า 3 วันติด" : "เช่น ปรับ creative ใหม่แล้ว"}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />

            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
                ยกเลิก
              </button>
              <button
                className={isPause ? "btn-danger" : "btn-success"}
                onClick={submit}
                disabled={busy}
              >
                {busy ? "กำลังบันทึก..." : `ยืนยัน${isPause ? "ปิด" : "เปิด"}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

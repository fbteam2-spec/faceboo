"use client";

import { RECO_COLOR, RECO_LABEL, scoreColor } from "@/lib/format";
import type { Recommendation } from "@/lib/types";

export function ScoreBadge({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const ring = score >= 70 ? "#16a34a" : score >= 45 ? "#f59e0b" : "#dc2626";
  const dim = size === "sm" ? 34 : 44;
  const stroke = size === "sm" ? 3 : 4;
  const r = (dim - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const off = circ * (1 - score / 100);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: dim, height: dim }}>
      <svg width={dim} height={dim} className="-rotate-90">
        <circle cx={dim / 2} cy={dim / 2} r={r} stroke="#e2e8f0" strokeWidth={stroke} fill="none" />
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={r}
          stroke={ring}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circ}
          strokeDashoffset={off}
          strokeLinecap="round"
        />
      </svg>
      <span className={`absolute font-bold ${scoreColor(score)} ${size === "sm" ? "text-xs" : "text-sm"}`}>
        {score}
      </span>
    </div>
  );
}

export function RecoBadge({ reco }: { reco: Recommendation }) {
  return <span className={`badge ${RECO_COLOR[reco]}`}>{RECO_LABEL[reco]}</span>;
}

export function StatusPill({ status }: { status: string }) {
  const active = status === "ACTIVE";
  return (
    <span
      className={`badge ${
        active ? "bg-green-50 text-green-700 border-green-200" : "bg-slate-100 text-slate-500 border-slate-200"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-good" : "bg-slate-400"}`} />
      {active ? "เปิดอยู่" : "ปิดอยู่"}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "good" | "bad" | "warn";
}) {
  const toneColor =
    tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : tone === "warn" ? "text-warn" : "text-slate-900";
  return (
    <div className="card p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${toneColor}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export function RangePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const opts = [
    { v: "today", l: "วันนี้" },
    { v: "last_3d", l: "3 วัน" },
    { v: "last_7d", l: "7 วัน" },
    { v: "last_14d", l: "14 วัน" },
    { v: "last_30d", l: "30 วัน" },
  ];
  return (
    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            value === o.v ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center p-12 text-slate-400">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand" />
      <span className="ml-3 text-sm">กำลังโหลด...</span>
    </div>
  );
}

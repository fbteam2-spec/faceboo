"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/", label: "แดชบอร์ด", icon: "📊" },
  { href: "/recommendations", label: "คำแนะนำ", icon: "🎯" },
  { href: "/alerts", label: "แจ้งเตือน", icon: "🔔" },
  { href: "/rules", label: "กฎอัตโนมัติ", icon: "⚙️" },
  { href: "/logs", label: "ประวัติการสั่งงาน", icon: "🕑" },
  { href: "/settings", label: "ตั้งค่า", icon: "🛠️" },
];

interface SourceStatus {
  source: string;
  connected: boolean;
  account?: string;
  message?: string;
}

export default function Sidebar() {
  const path = usePathname();
  const [status, setStatus] = useState<SourceStatus | null>(null);

  useEffect(() => {
    fetch("/api/meta-check")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  const isMeta = status?.source === "meta";
  const connected = status?.connected;

  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white p-4 flex flex-col">
      <div className="mb-6 px-2">
        <div className="text-lg font-bold text-brand flex items-center gap-2">
          <span>🛡️</span> Ads Guardian
        </div>
        <div className="text-xs text-slate-400 mt-0.5">ผู้ช่วยตัดสินใจยิงแอด</div>
      </div>
      <nav className="flex flex-col gap-1">
        {LINKS.map((l) => {
          const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`nav-link ${active ? "nav-link-active" : ""}`}
            >
              <span className="text-base">{l.icon}</span>
              {l.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto pt-4 text-[11px] px-2">
        {isMeta && connected ? (
          <div className="rounded-lg bg-green-50 border border-green-200 p-2 text-green-700">
            🟢 ต่อ <b>Meta จริง</b>
            {status?.account && <div className="truncate">{status.account}</div>}
          </div>
        ) : isMeta && !connected ? (
          <div className="rounded-lg bg-red-50 border border-red-200 p-2 text-red-700">
            🔴 <b>Meta ต่อไม่ติด</b>
            <div className="truncate">{status?.message}</div>
          </div>
        ) : (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-700">
            โหมด <b>Mock Data</b> — ยังไม่ต่อ Meta จริง
          </div>
        )}
      </div>
    </aside>
  );
}

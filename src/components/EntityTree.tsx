"use client";

import { useState } from "react";
import { baht, num, pct, roasFmt } from "@/lib/format";
import type { EntityNode } from "@/lib/types";
import ConfirmToggle from "./ConfirmToggle";
import { RecoBadge, ScoreBadge, StatusPill } from "./ui";

function MetricCells({ e }: { e: EntityNode }) {
  const m = e.metrics;
  const profitTone = m.profit > 0 ? "text-good" : m.profit < 0 ? "text-bad" : "text-slate-500";
  const roasTone = m.roas >= 3 ? "text-good" : m.roas >= 1 ? "text-slate-700" : "text-bad";
  return (
    <>
      <td className="px-3 py-2 text-right tabular-nums">{baht(m.spend)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{baht(m.revenue)}</td>
      <td className={`px-3 py-2 text-right tabular-nums font-semibold ${roasTone}`}>{roasFmt(m.roas)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{m.conversions > 0 ? baht(m.cpa) : "—"}</td>
      <td className="px-3 py-2 text-right tabular-nums">{baht(m.cpc, 1)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{pct(m.ctr)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{baht(m.cpm)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{num(m.conversions)}</td>
      <td className={`px-3 py-2 text-right tabular-nums font-semibold ${profitTone}`}>{baht(m.profit)}</td>
    </>
  );
}

function Row({
  e,
  depth,
  reload,
}: {
  e: EntityNode;
  depth: number;
  reload: () => void;
}) {
  const [open, setOpen] = useState(depth === 0);
  const hasChildren = (e.children?.length ?? 0) > 0;
  const pad = 12 + depth * 18;

  return (
    <>
      <tr className="border-t border-slate-100 hover:bg-slate-50">
        <td className="px-3 py-2 sticky left-0 bg-white" style={{ paddingLeft: pad }}>
          <div className="flex items-center gap-2 min-w-[240px]">
            {hasChildren ? (
              <button
                onClick={() => setOpen(!open)}
                className="text-slate-400 hover:text-slate-700 w-4"
              >
                {open ? "▾" : "▸"}
              </button>
            ) : (
              <span className="w-4" />
            )}
            <div className="min-w-0">
              <div className="truncate font-medium text-slate-800">{e.name}</div>
              <div className="text-[11px] uppercase text-slate-400">{e.level}</div>
            </div>
          </div>
        </td>
        <td className="px-3 py-2">
          <StatusPill status={e.status} />
        </td>
        <MetricCells e={e} />
        <td className="px-3 py-2 text-center">
          <div className="flex justify-center">
            <ScoreBadge score={e.scored.score} size="sm" />
          </div>
        </td>
        <td className="px-3 py-2 text-center">
          <RecoBadge reco={e.scored.recommendation} />
        </td>
        <td className="px-3 py-2 text-right">
          <ConfirmToggle
            level={e.level}
            id={e.id}
            name={e.name}
            status={e.status}
            onDone={reload}
            size="sm"
          />
        </td>
      </tr>
      {open &&
        e.children?.map((c) => <Row key={c.id} e={c} depth={depth + 1} reload={reload} />)}
    </>
  );
}

export default function EntityTree({
  campaigns,
  reload,
}: {
  campaigns: EntityNode[];
  reload: () => void;
}) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50">
            <th className="px-3 py-2 sticky left-0 bg-slate-50">ชื่อ</th>
            <th className="px-3 py-2">สถานะ</th>
            <th className="px-3 py-2 text-right">ใช้จ่าย</th>
            <th className="px-3 py-2 text-right">ยอดขาย</th>
            <th className="px-3 py-2 text-right">ROAS</th>
            <th className="px-3 py-2 text-right">CPA</th>
            <th className="px-3 py-2 text-right">CPC</th>
            <th className="px-3 py-2 text-right">CTR</th>
            <th className="px-3 py-2 text-right">CPM</th>
            <th className="px-3 py-2 text-right">Conv.</th>
            <th className="px-3 py-2 text-right">กำไร</th>
            <th className="px-3 py-2 text-center">คะแนน</th>
            <th className="px-3 py-2 text-center">คำแนะนำ</th>
            <th className="px-3 py-2 text-right">จัดการ</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => (
            <Row key={c.id} e={c} depth={0} reload={reload} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

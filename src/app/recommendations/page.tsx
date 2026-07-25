"use client";

import { useState } from "react";
import ConfirmToggle from "@/components/ConfirmToggle";
import PageHeader from "@/components/PageHeader";
import { RangePicker, RecoBadge, ScoreBadge, Spinner } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { baht, pct, roasFmt } from "@/lib/format";
import type { EntityNode, Recommendation } from "@/lib/types";

interface TreeResp {
  campaigns: EntityNode[];
}

function flatten(campaigns: EntityNode[]): EntityNode[] {
  const out: EntityNode[] = [];
  for (const c of campaigns)
    for (const s of c.children ?? []) for (const a of s.children ?? []) out.push(a);
  return out;
}

const GROUPS: { key: Recommendation; title: string; emoji: string; hint: string }[] = [
  { key: "PAUSE", title: "ควรปิด", emoji: "🛑", hint: "กำลังเสียเงินโดยไม่คุ้ม" },
  { key: "SCALE", title: "ควรเพิ่มงบ", emoji: "🚀", hint: "ทำกำไรดี ต่อยอดได้" },
  { key: "WATCH", title: "เฝ้าดู", emoji: "👀", hint: "ยังตัดสินไม่ได้ รอข้อมูลเพิ่ม" },
  { key: "KEEP", title: "ไปต่อ", emoji: "✅", hint: "ผ่านเป้า ปล่อยวิ่งต่อ" },
];

function AdCard({ ad, reload }: { ad: EntityNode; reload: () => void }) {
  const m = ad.metrics;
  const p = ad.scored.probability;
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-800">{ad.name}</div>
          <div className="mt-1 flex items-center gap-2">
            <RecoBadge reco={ad.scored.recommendation} />
            <span className="text-xs text-slate-400">{ad.status === "ACTIVE" ? "เปิดอยู่" : "ปิดอยู่"}</span>
          </div>
        </div>
        <ScoreBadge score={ad.scored.score} />
      </div>

      <ul className="mt-3 space-y-1 text-sm text-slate-600">
        {ad.scored.reasons.map((r, i) => (
          <li key={i} className="flex gap-1.5">
            <span className="text-slate-400">•</span>
            {r}
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-slate-50 p-2">
          <div className="text-slate-400">ROAS</div>
          <div className="font-semibold text-slate-800">{roasFmt(m.roas)}</div>
        </div>
        <div className="rounded-lg bg-slate-50 p-2">
          <div className="text-slate-400">ใช้จ่าย</div>
          <div className="font-semibold text-slate-800">{baht(m.spend)}</div>
        </div>
        <div className="rounded-lg bg-slate-50 p-2">
          <div className="text-slate-400">กำไร</div>
          <div className={`font-semibold ${m.profit >= 0 ? "text-good" : "text-bad"}`}>{baht(m.profit)}</div>
        </div>
      </div>

      {/* ความน่าจะเป็น */}
      <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/50 p-2.5 text-xs">
        <div className="mb-1 font-medium text-slate-500">การประเมินความน่าจะเป็น</div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">โอกาสถึงเป้า ROAS</span>
          <span className="font-semibold text-slate-800">{pct(p.pHitTargetRoas * 100, 0)}</span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-slate-200">
          <div className="h-1.5 rounded-full bg-brand" style={{ width: `${p.pHitTargetRoas * 100}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-slate-500">โอกาสทำกำไร</span>
          <span className="font-semibold text-slate-800">{pct(p.pProfitable * 100, 0)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
          <span>ช่วง ROAS (90%): {roasFmt(p.roasCI[0])}–{roasFmt(p.roasCI[1])}</span>
          <span>ความมั่นใจ {pct(p.confidence * 100, 0)}</span>
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <ConfirmToggle level="ad" id={ad.id} name={ad.name} status={ad.status} onDone={reload} size="sm" />
      </div>
    </div>
  );
}

export default function RecommendationsPage() {
  const [range, setRange] = useState("last_7d");
  const { data, loading, reload } = useApi<TreeResp>(`/api/tree?range=${range}`);
  const ads = data ? flatten(data.campaigns) : [];

  return (
    <div>
      <PageHeader
        title="คำแนะนำการตัดสินใจ"
        subtitle="แอดตัวไหนควรปิด ควรไปต่อ หรือควรเพิ่มงบ (ระบบแนะนำ — คุณเป็นคนกดเอง)"
        right={<RangePicker value={range} onChange={setRange} />}
      />
      <div className="p-6 space-y-6">
        {loading && !data ? (
          <Spinner />
        ) : (
          GROUPS.map((g) => {
            const list = ads.filter((a) => a.scored.recommendation === g.key);
            if (list.length === 0) return null;
            return (
              <section key={g.key}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-lg">{g.emoji}</span>
                  <h2 className="text-sm font-bold text-slate-800">{g.title}</h2>
                  <span className="badge bg-slate-100 text-slate-600 border-slate-200">{list.length}</span>
                  <span className="text-xs text-slate-400">— {g.hint}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {list.map((ad) => (
                    <AdCard key={ad.id} ad={ad} reload={reload} />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}

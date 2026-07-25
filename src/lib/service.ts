import { analyze, sumTotals } from "./metrics";
import { getProvider } from "./provider";
import type { DateRange } from "./provider/types";
import { getSettings } from "./settings";
import type {
  DerivedMetrics,
  EntityNode,
  RawTotals,
  SettingsDTO,
} from "./types";

const EMPTY: RawTotals = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  conversions: 0,
  revenue: 0,
};

export function rangeFromPreset(preset: string): DateRange {
  const until = new Date();
  until.setHours(23, 59, 59, 999);
  const since = new Date(until);
  const days =
    preset === "today"
      ? 1
      : preset === "last_3d"
      ? 3
      : preset === "last_14d"
      ? 14
      : preset === "last_30d"
      ? 30
      : 7; // default last_7d
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);
  return { since, until };
}

export interface Tree {
  settings: SettingsDTO;
  campaigns: EntityNode[];
  totals: DerivedMetrics;
  accountScore: number;
}

/** ดึงโครงสร้าง + metric + วิเคราะห์ ครบทุกระดับ */
export async function buildTree(preset = "last_7d"): Promise<Tree> {
  const provider = getProvider();
  const settings = await getSettings();
  const range = rangeFromPreset(preset);

  const [structure, metricMap] = await Promise.all([
    provider.getStructure(),
    provider.getMetrics(range),
  ]);

  const campaigns: EntityNode[] = structure.map((c) => {
    const adSets: EntityNode[] = c.adSets.map((s) => {
      const ads: EntityNode[] = s.ads.map((a) => {
        const totals = metricMap.get(a.id) ?? EMPTY;
        const { metrics, scored } = analyze(totals, settings, hashSeed(a.id));
        return {
          id: a.id,
          level: "ad" as const,
          name: a.name,
          status: a.status,
          parentId: s.id,
          metrics,
          scored,
        };
      });

      const setTotals = sumTotals(ads.map((a) => a.metrics));
      const { metrics, scored } = analyze(setTotals, settings, hashSeed(s.id));
      return {
        id: s.id,
        level: "adset" as const,
        name: s.name,
        status: s.status,
        dailyBudget: s.dailyBudget,
        parentId: c.id,
        metrics,
        scored,
        children: ads,
      };
    });

    const campTotals = sumTotals(adSets.map((s) => s.metrics));
    const { metrics, scored } = analyze(campTotals, settings, hashSeed(c.id));
    return {
      id: c.id,
      level: "campaign" as const,
      name: c.name,
      status: c.status,
      dailyBudget: c.dailyBudget,
      metrics,
      scored,
      children: adSets,
    };
  });

  const totals = analyze(
    sumTotals(campaigns.map((c) => c.metrics)),
    settings
  );

  return {
    settings,
    campaigns,
    totals: totals.metrics,
    accountScore: totals.scored.score,
  };
}

/** flatten ทุก ad ออกมาเป็น list (สำหรับ alerts / recommendations) */
export function flattenAds(campaigns: EntityNode[]): EntityNode[] {
  const ads: EntityNode[] = [];
  for (const c of campaigns) {
    for (const s of c.children ?? []) {
      for (const a of s.children ?? []) ads.push(a);
    }
  }
  return ads;
}

// seed จาก id เพื่อให้ Monte Carlo ให้ผลนิ่งต่อ entity เดิม
function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(31, h) + id.charCodeAt(i)) | 0;
  return Math.abs(h) % 100000;
}

export { EMPTY };

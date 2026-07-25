import { prisma } from "../prisma";
import type { EntityLevel, EntityStatus, RawTotals } from "../types";
import type {
  AdsDataProvider,
  DateRange,
  RawCampaign,
} from "./types";

const EMPTY: RawTotals = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  conversions: 0,
  revenue: 0,
};

/** Provider ที่อ่าน/เขียนข้อมูลจำลองในฐานข้อมูล (SQLite) */
export class MockProvider implements AdsDataProvider {
  readonly name = "mock";

  async getStructure(): Promise<RawCampaign[]> {
    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        adSets: {
          orderBy: { createdAt: "asc" },
          include: { ads: { orderBy: { createdAt: "asc" } } },
        },
      },
    });

    return campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status as EntityStatus,
      dailyBudget: c.dailyBudget,
      objective: c.objective,
      externalId: c.externalId,
      adSets: c.adSets.map((s) => ({
        id: s.id,
        name: s.name,
        status: s.status as EntityStatus,
        dailyBudget: s.dailyBudget,
        externalId: s.externalId,
        ads: s.ads.map((a) => ({
          id: a.id,
          name: a.name,
          status: a.status as EntityStatus,
          externalId: a.externalId,
        })),
      })),
    }));
  }

  async getMetrics(range: DateRange): Promise<Map<string, RawTotals>> {
    const rows = await prisma.metric.groupBy({
      by: ["adId"],
      where: { date: { gte: range.since, lte: range.until } },
      _sum: {
        spend: true,
        impressions: true,
        clicks: true,
        conversions: true,
        revenue: true,
      },
    });

    const map = new Map<string, RawTotals>();
    for (const r of rows) {
      map.set(r.adId, {
        spend: r._sum.spend ?? 0,
        impressions: r._sum.impressions ?? 0,
        clicks: r._sum.clicks ?? 0,
        conversions: r._sum.conversions ?? 0,
        revenue: r._sum.revenue ?? 0,
      });
    }
    return map;
  }

  async getDailyMetrics(range: DateRange) {
    const rows = await prisma.metric.findMany({
      where: { date: { gte: range.since, lte: range.until } },
      orderBy: { date: "asc" },
    });
    const map = new Map<string, { date: string; totals: RawTotals }[]>();
    for (const r of rows) {
      const key = r.adId;
      const arr = map.get(key) ?? [];
      arr.push({
        date: r.date.toISOString().slice(0, 10),
        totals: {
          spend: r.spend,
          impressions: r.impressions,
          clicks: r.clicks,
          conversions: r.conversions,
          revenue: r.revenue,
        },
      });
      map.set(key, arr);
    }
    return map;
  }

  async setStatus(
    level: EntityLevel,
    id: string,
    status: EntityStatus
  ): Promise<EntityStatus> {
    if (level === "campaign") {
      await prisma.campaign.update({ where: { id }, data: { status } });
    } else if (level === "adset") {
      await prisma.adSet.update({ where: { id }, data: { status } });
    } else {
      await prisma.ad.update({ where: { id }, data: { status } });
    }
    return status;
  }
}

export { EMPTY };

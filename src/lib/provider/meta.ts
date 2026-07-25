import type { EntityLevel, EntityStatus, RawTotals } from "../types";
import { graphGet, graphGetAll, graphPost, type GraphConfig } from "./graph";
import type { AdsDataProvider, DateRange, RawCampaign } from "./types";

/**
 * ต่อ Meta Marketing API (Graph API) จริง
 * -------------------------------------------------------------
 * เปิดใช้: ตั้งใน .env
 *   ADS_DATA_SOURCE="meta"
 *   META_ACCESS_TOKEN="..."       (System User หรือ long-lived token, สิทธิ์ ads_read + ads_management)
 *   META_AD_ACCOUNT_ID="123..."   (เลขบัญชี ไม่ต้องมี act_)
 *   META_API_VERSION="v21.0"      (ไม่ใส่ก็ได้)
 *   META_CONVERSION_ACTION="purchase"  (ชนิด action ที่ถือเป็น conversion, ไม่ใส่ก็ได้)
 *
 * ทุกอย่างที่เหลือ (คะแนน/คำแนะนำ/แจ้งเตือน) ใช้ซ้ำจาก MockProvider ได้เลย
 * เพราะ return เป็นรูปแบบเดียวกัน
 */

// รูปแบบ action ที่ Meta ส่งมา (actions / action_values)
interface ActionEntry {
  action_type: string;
  value: string;
}

// แถว insights ระดับ ad
interface InsightRow {
  ad_id?: string;
  date_start?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  actions?: ActionEntry[];
  action_values?: ActionEntry[];
}

// entity จากการ query โครงสร้าง (nested)
interface RawAdNode {
  id: string;
  name: string;
  status: string;
  effective_status?: string;
}
interface RawAdSetNode {
  id: string;
  name: string;
  status: string;
  daily_budget?: string;
  ads?: { data: RawAdNode[] };
}
interface RawCampaignNode {
  id: string;
  name: string;
  status: string;
  objective?: string;
  daily_budget?: string;
  adsets?: { data: RawAdSetNode[] };
}

const toStatus = (s: string): EntityStatus => (s === "ACTIVE" ? "ACTIVE" : "PAUSED");
const numOf = (s?: string) => (s ? Number(s) : 0);

export class MetaProvider implements AdsDataProvider {
  readonly name = "meta";
  private cfg: GraphConfig;
  private adAccountId: string;
  private convAction: string;

  constructor(
    accessToken = process.env.META_ACCESS_TOKEN,
    adAccountId = process.env.META_AD_ACCOUNT_ID
  ) {
    if (!accessToken || !adAccountId) {
      throw new Error(
        "MetaProvider ต้องตั้งค่า META_ACCESS_TOKEN และ META_AD_ACCOUNT_ID ใน .env ก่อน " +
          "(หรือกลับไปใช้ ADS_DATA_SOURCE=mock)"
      );
    }
    this.cfg = { accessToken, version: process.env.META_API_VERSION };
    this.adAccountId = adAccountId.replace(/^act_/, "");
    this.convAction = process.env.META_CONVERSION_ACTION ?? "purchase";
  }

  private act(path = ""): string {
    return `act_${this.adAccountId}${path}`;
  }

  private fmtDate(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  /** map action_type -> conversion (นับ purchase และ pixel purchase ต่าง ๆ) */
  private isConversion(type: string): boolean {
    return (
      type === this.convAction ||
      type === `offsite_conversion.fb_pixel_${this.convAction}` ||
      type.endsWith(`_${this.convAction}`)
    );
  }

  private sumAction(entries: ActionEntry[] | undefined): number {
    if (!entries) return 0;
    return entries
      .filter((e) => this.isConversion(e.action_type))
      .reduce((acc, e) => acc + numOf(e.value), 0);
  }

  private rowToTotals(r: InsightRow): RawTotals {
    return {
      spend: numOf(r.spend),
      impressions: numOf(r.impressions),
      clicks: numOf(r.clicks),
      conversions: this.sumAction(r.actions),
      revenue: this.sumAction(r.action_values),
    };
  }

  // ---------- โครงสร้าง Campaign > AdSet > Ad ----------
  async getStructure(): Promise<RawCampaign[]> {
    const fields =
      "id,name,status,objective,daily_budget," +
      "adsets.limit(200){id,name,status,daily_budget,ads.limit(500){id,name,status}}";

    const campaigns = await graphGetAll<RawCampaignNode>(
      this.act("/campaigns"),
      { fields, limit: "200" },
      this.cfg
    );

    return campaigns.map((c) => ({
      id: c.id,
      externalId: c.id,
      name: c.name,
      status: toStatus(c.status),
      objective: c.objective ?? "",
      dailyBudget: numOf(c.daily_budget),
      adSets: (c.adsets?.data ?? []).map((s) => ({
        id: s.id,
        externalId: s.id,
        name: s.name,
        status: toStatus(s.status),
        dailyBudget: numOf(s.daily_budget),
        ads: (s.ads?.data ?? []).map((a) => ({
          id: a.id,
          externalId: a.id,
          name: a.name,
          status: toStatus(a.status),
        })),
      })),
    }));
  }

  // ---------- metric รวมต่อ ad ----------
  async getMetrics(range: DateRange): Promise<Map<string, RawTotals>> {
    const rows = await graphGetAll<InsightRow>(
      this.act("/insights"),
      {
        level: "ad",
        fields: "ad_id,spend,impressions,clicks,actions,action_values",
        time_range: JSON.stringify({
          since: this.fmtDate(range.since),
          until: this.fmtDate(range.until),
        }),
        limit: "500",
      },
      this.cfg
    );

    const map = new Map<string, RawTotals>();
    for (const r of rows) {
      if (r.ad_id) map.set(r.ad_id, this.rowToTotals(r));
    }
    return map;
  }

  // ---------- metric รายวันต่อ ad (สำหรับกราฟ trend) ----------
  async getDailyMetrics(range: DateRange) {
    const rows = await graphGetAll<InsightRow>(
      this.act("/insights"),
      {
        level: "ad",
        fields: "ad_id,spend,impressions,clicks,actions,action_values",
        time_range: JSON.stringify({
          since: this.fmtDate(range.since),
          until: this.fmtDate(range.until),
        }),
        time_increment: "1",
        limit: "500",
      },
      this.cfg
    );

    const map = new Map<string, { date: string; totals: RawTotals }[]>();
    for (const r of rows) {
      if (!r.ad_id) continue;
      const arr = map.get(r.ad_id) ?? [];
      arr.push({ date: r.date_start ?? "", totals: this.rowToTotals(r) });
      map.set(r.ad_id, arr);
    }
    return map;
  }

  // ---------- เปิด/ปิด entity ----------
  async setStatus(
    _level: EntityLevel,
    id: string,
    status: EntityStatus
  ): Promise<EntityStatus> {
    await graphPost(id, { status }, this.cfg);
    return status;
  }

  /** ตรวจว่า token/บัญชีใช้ได้ไหม (เรียกจาก /api/meta-check) */
  async healthCheck(): Promise<{ ok: boolean; account?: string; error?: string }> {
    try {
      const res = await graphGet<{ id: string; name?: string; account_status?: number }>(
        this.act(),
        { fields: "id,name,account_status" },
        this.cfg
      );
      return { ok: true, account: res.name ?? res.id };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }
}

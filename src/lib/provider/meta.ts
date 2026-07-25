import type { EntityLevel, EntityStatus, RawTotals } from "../types";
import type { AdsDataProvider, DateRange, RawCampaign } from "./types";

/**
 * โครง Provider สำหรับต่อ Meta Ads API จริงในอนาคต
 * -------------------------------------------------------------
 * แผนการต่อจริง (ยังไม่เปิดใช้ใน MVP):
 *  1) ใช้ META_ACCESS_TOKEN + META_AD_ACCOUNT_ID จาก env
 *  2) getStructure()  -> GET /act_{id}/campaigns?fields=name,status,daily_budget,objective
 *                        แล้ว nested adsets/ads (หรือเรียก edge แยก)
 *  3) getMetrics()    -> GET /act_{id}/insights?level=ad&fields=spend,impressions,clicks,
 *                        actions,action_values&time_range=...
 *                        (map action_type=purchase -> conversions/revenue)
 *  4) setStatus()     -> POST /{entity_id} {status: ACTIVE|PAUSED}
 *
 * ทางเลือก: เรียกผ่าน Facebook MCP tools ที่มีอยู่แล้ว (ads_get_ad_entities,
 * ads_activate_entity, ads_update_entity) แทนการยิง Graph API ตรง ๆ
 */
export class MetaProvider implements AdsDataProvider {
  readonly name = "meta";

  constructor(
    private accessToken = process.env.META_ACCESS_TOKEN,
    private adAccountId = process.env.META_AD_ACCOUNT_ID
  ) {}

  private notReady(): never {
    throw new Error(
      "MetaProvider ยังไม่เปิดใช้งานใน MVP นี้ — ตั้ง ADS_DATA_SOURCE=mock ไว้ก่อน " +
        "เมื่อพร้อมต่อจริง ให้ implement เมธอดในไฟล์ src/lib/provider/meta.ts"
    );
  }

  async getStructure(): Promise<RawCampaign[]> {
    return this.notReady();
  }

  async getMetrics(_range: DateRange): Promise<Map<string, RawTotals>> {
    return this.notReady();
  }

  async getDailyMetrics(_range: DateRange) {
    return this.notReady();
  }

  async setStatus(
    _level: EntityLevel,
    _id: string,
    _status: EntityStatus
  ): Promise<EntityStatus> {
    return this.notReady();
  }
}

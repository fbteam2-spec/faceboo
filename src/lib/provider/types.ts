import type { EntityLevel, EntityStatus, RawTotals } from "../types";

export interface DateRange {
  since: Date;
  until: Date;
}

export interface RawAd {
  id: string;
  name: string;
  status: EntityStatus;
  externalId?: string | null;
}

export interface RawAdSet {
  id: string;
  name: string;
  status: EntityStatus;
  dailyBudget: number;
  externalId?: string | null;
  ads: RawAd[];
}

export interface RawCampaign {
  id: string;
  name: string;
  status: EntityStatus;
  dailyBudget: number;
  objective: string;
  externalId?: string | null;
  adSets: RawAdSet[];
}

/**
 * แหล่งข้อมูลโฆษณา — ตัวแทนของ "ที่มาของข้อมูล"
 * ตอนนี้มี MockProvider (อ่าน/เขียน DB) พอต่อ Meta จริง
 * แค่เขียน MetaProvider ที่ implement interface นี้แล้วสลับใน getProvider()
 */
export interface AdsDataProvider {
  readonly name: string;

  /** โครงสร้าง Campaign > AdSet > Ad ทั้งหมด */
  getStructure(): Promise<RawCampaign[]>;

  /** metric รวมต่อ 1 ad ในช่วงเวลาที่กำหนด (key = adId) */
  getMetrics(range: DateRange): Promise<Map<string, RawTotals>>;

  /** metric รายวันต่อ 1 ad (สำหรับกราฟ trend) */
  getDailyMetrics(range: DateRange): Promise<Map<string, { date: string; totals: RawTotals }[]>>;

  /** เปิด/ปิด entity (คืน status ใหม่) */
  setStatus(level: EntityLevel, id: string, status: EntityStatus): Promise<EntityStatus>;
}

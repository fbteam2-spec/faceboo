// ชนิดข้อมูลกลางที่ใช้ทั้ง UI และ API

export type EntityLevel = "campaign" | "adset" | "ad";
export type EntityStatus = "ACTIVE" | "PAUSED";

/** metric ดิบที่รวมแล้วในช่วงเวลาหนึ่ง */
export interface RawTotals {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
}

/** metric ที่คำนวณต่อยอดแล้ว (derived) */
export interface DerivedMetrics extends RawTotals {
  roas: number; // revenue / spend
  cpa: number; // spend / conversions
  cpc: number; // spend / clicks
  ctr: number; // clicks / impressions (%)
  cpm: number; // spend / impressions * 1000
  cvr: number; // conversions / clicks (%)
  profit: number; // กำไรโดยประมาณ (บาท)
  profitMargin: number; // profit / revenue (%)
}

export type Recommendation = "SCALE" | "KEEP" | "WATCH" | "PAUSE";

export interface Probability {
  /** ความน่าจะเป็นที่ ROAS จะถึงเป้า (จาก Monte Carlo) 0..1 */
  pHitTargetRoas: number;
  /** ความน่าจะเป็นที่แอดจะทำกำไร (profit > 0) 0..1 */
  pProfitable: number;
  /** ช่วงความเชื่อมั่นของ ROAS ที่แท้จริง [p05, p95] */
  roasCI: [number, number];
  /** ระดับความมั่นใจของข้อมูล 0..1 (ยิ่ง conversion เยอะยิ่งมั่นใจ) */
  confidence: number;
}

export interface Scored {
  score: number; // 0..100 คะแนนความน่าลงทุน
  recommendation: Recommendation;
  reasons: string[]; // เหตุผลภาษาคน
  probability: Probability;
}

export interface EntityNode {
  id: string;
  level: EntityLevel;
  name: string;
  status: EntityStatus;
  dailyBudget?: number; // สตางค์
  parentId?: string;
  metrics: DerivedMetrics;
  scored: Scored;
  children?: EntityNode[];
}

export interface SettingsDTO {
  currency: string;
  productCost: number;
  sellingPrice: number;
  targetCpa: number;
  targetRoas: number;
  maxDailyBudget: number;
  spendNoSaleLimit: number;
  cpaAlertMultiplier: number;
  roasAlertFloor: number;
  profitSpikeRoas: number;
}

export type AlertSeverity = "critical" | "warning" | "info" | "success";

export interface AlertItem {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  entityLevel: EntityLevel;
  entityId: string;
  entityName: string;
  metricValue?: number;
}

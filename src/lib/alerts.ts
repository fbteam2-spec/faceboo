import type { AlertItem, EntityNode, SettingsDTO } from "./types";

/**
 * ประเมินแจ้งเตือนจากแต่ละแอด (ระดับ ad) ตามเงื่อนไขในหน้าตั้งค่า
 * - ใช้เงินเยอะแต่ไม่มียอดขาย
 * - CPA สูงเกินเป้า
 * - ROAS ต่ำกว่าจุดคุ้มทุน
 * - กำไรดีผิดปกติ (โอกาสสเกล)
 */
export function evaluateAlerts(ads: EntityNode[], settings: SettingsDTO): AlertItem[] {
  const alerts: AlertItem[] = [];

  for (const ad of ads) {
    const m = ad.metrics;
    const base = {
      entityLevel: ad.level,
      entityId: ad.id,
      entityName: ad.name,
    } as const;

    // 1) ใช้เงินเยอะ แต่ conversion = 0
    if (m.conversions === 0 && m.spend >= settings.spendNoSaleLimit) {
      alerts.push({
        id: `${ad.id}-nosale`,
        severity: "critical",
        title: "ใช้เงินแล้วแต่ยังไม่มียอดขาย",
        detail: `ใช้ไป ฿${m.spend.toFixed(0)} ยังไม่มี conversion เลย ควรพิจารณาปิด`,
        metricValue: m.spend,
        ...base,
      });
      continue; // เคสนี้รุนแรงสุดแล้ว ไม่ต้องเช็คอย่างอื่นซ้ำ
    }

    // 2) ROAS ต่ำกว่าจุดคุ้มทุน = ขาดทุน
    if (m.spend >= settings.spendNoSaleLimit && m.roas > 0 && m.roas < settings.roasAlertFloor) {
      alerts.push({
        id: `${ad.id}-lowroas`,
        severity: "critical",
        title: "ROAS ต่ำกว่าจุดคุ้มทุน",
        detail: `ROAS ${m.roas.toFixed(2)} (ต่ำกว่า ${settings.roasAlertFloor}) กำลังขาดทุน ฿${Math.abs(
          m.profit
        ).toFixed(0)}`,
        metricValue: m.roas,
        ...base,
      });
    }

    // 3) CPA สูงเกินเป้า
    if (m.conversions > 0 && m.cpa > settings.targetCpa * settings.cpaAlertMultiplier) {
      alerts.push({
        id: `${ad.id}-highcpa`,
        severity: "warning",
        title: "CPA สูงเกินเป้า",
        detail: `CPA ฿${m.cpa.toFixed(0)} แพงกว่าเป้า ฿${settings.targetCpa} (x${(
          m.cpa / settings.targetCpa
        ).toFixed(2)})`,
        metricValue: m.cpa,
        ...base,
      });
    }

    // 4) ROAS ต่ำกว่าเป้า (แต่ยังไม่ขาดทุน) — เตือนเบา
    if (
      m.conversions > 0 &&
      m.roas >= settings.roasAlertFloor &&
      m.roas < settings.targetRoas &&
      m.spend >= settings.spendNoSaleLimit
    ) {
      alerts.push({
        id: `${ad.id}-underroas`,
        severity: "warning",
        title: "ROAS ยังไม่ถึงเป้า",
        detail: `ROAS ${m.roas.toFixed(2)} ต่ำกว่าเป้า ${settings.targetRoas}`,
        metricValue: m.roas,
        ...base,
      });
    }

    // 5) กำไรดีผิดปกติ — ข่าวดี ชวนสเกล
    if (m.roas >= settings.profitSpikeRoas && m.conversions >= 3) {
      alerts.push({
        id: `${ad.id}-spike`,
        severity: "success",
        title: "กำไรดีผิดปกติ 🚀",
        detail: `ROAS พุ่งถึง ${m.roas.toFixed(2)} กำไร ฿${m.profit.toFixed(
          0
        )} — โอกาสเพิ่มงบเพื่อสเกล`,
        metricValue: m.roas,
        ...base,
      });
    }
  }

  // เรียงตามความรุนแรง
  const order = { critical: 0, warning: 1, info: 2, success: 3 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

import type {
  DerivedMetrics,
  Probability,
  RawTotals,
  Recommendation,
  Scored,
  SettingsDTO,
} from "./types";

const safeDiv = (a: number, b: number) => (b > 0 ? a / b : 0);

/** รวม metric ดิบหลายแถวเป็นก้อนเดียว */
export function sumTotals(rows: RawTotals[]): RawTotals {
  return rows.reduce<RawTotals>(
    (acc, r) => ({
      spend: acc.spend + r.spend,
      impressions: acc.impressions + r.impressions,
      clicks: acc.clicks + r.clicks,
      conversions: acc.conversions + r.conversions,
      revenue: acc.revenue + r.revenue,
    }),
    { spend: 0, impressions: 0, clicks: 0, conversions: 0, revenue: 0 }
  );
}

/**
 * คำนวณ metric ต่อยอด (ROAS, CPA, CPC, CTR, CPM, กำไรโดยประมาณ)
 * กำไร = ยอดขาย - ต้นทุนสินค้า(ต่อ conversion) - ค่าแอด
 */
export function derive(totals: RawTotals, settings: SettingsDTO): DerivedMetrics {
  const { spend, impressions, clicks, conversions, revenue } = totals;
  const cogs = conversions * settings.productCost; // ต้นทุนสินค้าทั้งหมด
  const profit = revenue - cogs - spend;
  return {
    ...totals,
    roas: safeDiv(revenue, spend),
    cpa: safeDiv(spend, conversions),
    cpc: safeDiv(spend, clicks),
    ctr: safeDiv(clicks, impressions) * 100,
    cpm: safeDiv(spend, impressions) * 1000,
    cvr: safeDiv(conversions, clicks) * 100,
    profit,
    profitMargin: safeDiv(profit, revenue) * 100,
  };
}

// -------------------- ความน่าจะเป็น (Bayesian + Monte Carlo) --------------------

// RNG แบบ seed ได้ เพื่อให้ผลนิ่ง (mulberry32)
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// สุ่มค่าจาก Gamma distribution (Marsaglia & Tsang) เพื่อประกอบเป็น Beta
function sampleGamma(shape: number, rand: () => number): number {
  if (shape < 1) {
    const u = rand();
    return sampleGamma(1 + shape, rand) * Math.pow(u, 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    let x = 0;
    let v = 0;
    do {
      // Box–Muller เพื่อได้ค่า normal
      const u1 = rand();
      const u2 = rand();
      x = Math.sqrt(-2 * Math.log(u1 || 1e-12)) * Math.cos(2 * Math.PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rand();
    if (u < 1 - 0.0331 * x * x * x * x) return d * v;
    if (Math.log(u || 1e-12) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

function sampleBeta(a: number, b: number, rand: () => number): number {
  const x = sampleGamma(a, rand);
  const y = sampleGamma(b, rand);
  return x / (x + y);
}

/**
 * ประเมินความน่าจะเป็นด้วยการจำลอง:
 * - โมเดล conversion rate เป็น Beta(conv+1, clicks-conv+1) (Bayesian posterior)
 * - จำลอง conversion ในอนาคตแล้วคำนวณ ROAS/กำไร กระจายตัว
 * - ตอบว่า "โอกาสถึงเป้า ROAS" และ "โอกาสทำกำไร" เท่าไร
 */
export function estimateProbability(
  totals: RawTotals,
  settings: SettingsDTO,
  seed = 1234
): Probability {
  const { clicks, conversions, spend, revenue } = totals;

  // ไม่มีข้อมูลพอ -> คืนค่ากลาง ๆ ความมั่นใจต่ำ
  if (clicks < 1 || spend <= 0) {
    return {
      pHitTargetRoas: revenue / Math.max(spend, 1) >= settings.targetRoas ? 0.5 : 0.2,
      pProfitable: 0.3,
      roasCI: [0, safeDiv(revenue, spend) * 2],
      confidence: 0,
    };
  }

  const rand = mulberry32(seed + Math.round(spend) + conversions * 7 + clicks * 13);
  const revenuePerConv = conversions > 0 ? revenue / conversions : settings.sellingPrice;
  const iterations = 2000;

  let hitTarget = 0;
  let profitable = 0;
  const roasSamples: number[] = [];

  for (let i = 0; i < iterations; i++) {
    // อัตรา conversion ที่แท้จริงตาม posterior
    const cvr = sampleBeta(conversions + 1, clicks - conversions + 1, rand);
    const expectedConv = cvr * clicks;
    const simRevenue = expectedConv * revenuePerConv;
    const simRoas = simRevenue / spend;
    const simProfit = simRevenue - expectedConv * settings.productCost - spend;
    roasSamples.push(simRoas);
    if (simRoas >= settings.targetRoas) hitTarget++;
    if (simProfit > 0) profitable++;
  }

  roasSamples.sort((a, b) => a - b);
  const q = (p: number) => roasSamples[Math.min(roasSamples.length - 1, Math.floor(p * roasSamples.length))];

  // ความมั่นใจ: อิงจำนวน conversion (30 conv ≈ มั่นใจเต็ม)
  const confidence = Math.min(1, conversions / 30);

  return {
    pHitTargetRoas: hitTarget / iterations,
    pProfitable: profitable / iterations,
    roasCI: [q(0.05), q(0.95)],
    confidence,
  };
}

// -------------------- คะแนนความน่าลงทุน 0..100 --------------------

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

/**
 * ให้คะแนน 0..100 โดยถ่วงน้ำหนักหลายมิติ:
 *  - ROAS เทียบเป้า (35%)
 *  - CPA เทียบเป้า (20%)
 *  - โอกาสทำกำไร (probability) (20%)
 *  - คุณภาพ funnel: CTR + CVR (15%)
 *  - ความมั่นใจของข้อมูล (10%)
 */
export function scoreEntity(
  m: DerivedMetrics,
  settings: SettingsDTO,
  prob: Probability
): number {
  // ยังไม่มี spend เลย -> ยังตัดสินไม่ได้
  if (m.spend <= 0) return 50;

  const roasScore = clamp(m.roas / (settings.targetRoas || 1)); // ถึงเป้า = 1
  const cpaScore =
    m.conversions > 0 ? clamp(settings.targetCpa / (m.cpa || settings.targetCpa)) : 0.2;
  const profitProbScore = clamp(prob.pProfitable);
  // benchmark คร่าว ๆ ของอุตสาหกรรม e-commerce: CTR ~1.5%, CVR ~3%
  const ctrScore = clamp(m.ctr / 1.5);
  const cvrScore = clamp(m.cvr / 3);
  const funnelScore = 0.5 * ctrScore + 0.5 * cvrScore;
  const confScore = prob.confidence;

  const raw =
    0.35 * roasScore +
    0.2 * cpaScore +
    0.2 * profitProbScore +
    0.15 * funnelScore +
    0.1 * confScore;

  return Math.round(clamp(raw) * 100);
}

// -------------------- คำแนะนำ (แนะนำเท่านั้น ไม่สั่งอัตโนมัติ) --------------------

export function recommend(
  m: DerivedMetrics,
  settings: SettingsDTO,
  prob: Probability,
  score: number
): { recommendation: Recommendation; reasons: string[] } {
  const reasons: string[] = [];

  // 1) ใช้เงินเยอะแต่ยังไม่มี conversion -> ควรปิด
  if (m.conversions === 0 && m.spend >= settings.spendNoSaleLimit) {
    reasons.push(
      `ใช้เงินไป ฿${m.spend.toFixed(0)} แต่ยังไม่มี conversion (เกินลิมิต ฿${settings.spendNoSaleLimit})`
    );
    return { recommendation: "PAUSE", reasons };
  }

  // 2) ROAS ต่ำมาก / CPA แพงเกิน -> ควรปิด
  if (m.spend >= settings.spendNoSaleLimit) {
    if (m.roas > 0 && m.roas < settings.roasAlertFloor) {
      reasons.push(`ROAS ${m.roas.toFixed(2)} ต่ำกว่าจุดคุ้มทุน (${settings.roasAlertFloor}) = ขาดทุน`);
      return { recommendation: "PAUSE", reasons };
    }
    if (m.conversions > 0 && m.cpa > settings.targetCpa * settings.cpaAlertMultiplier) {
      reasons.push(
        `CPA ฿${m.cpa.toFixed(0)} แพงกว่าเป้า (฿${settings.targetCpa}) เกิน ${settings.cpaAlertMultiplier} เท่า`
      );
      return { recommendation: "PAUSE", reasons };
    }
  }

  // 3) ROAS ดีเกินเป้า + มั่นใจสูง -> ควรเพิ่มงบ
  if (
    m.roas >= settings.targetRoas * 1.2 &&
    prob.pHitTargetRoas >= 0.7 &&
    m.conversions >= 5
  ) {
    reasons.push(
      `ROAS ${m.roas.toFixed(2)} สูงกว่าเป้า และโอกาสทำเป้าซ้ำ ${(prob.pHitTargetRoas * 100).toFixed(0)}%`
    );
    reasons.push("ตัวนี้กำลังทำกำไรดี — พิจารณาเพิ่มงบเพื่อสเกล");
    return { recommendation: "SCALE", reasons };
  }

  // 4) ผ่านเป้า -> ไปต่อ
  if (m.roas >= settings.targetRoas && m.profit > 0) {
    reasons.push(`ROAS ${m.roas.toFixed(2)} ถึงเป้า และกำไร ฿${m.profit.toFixed(0)}`);
    return { recommendation: "KEEP", reasons };
  }

  // 5) ก้ำกึ่ง -> เฝ้าดู
  if (prob.confidence < 0.3) {
    reasons.push("ข้อมูลยังน้อย (conversion ไม่พอ) — เก็บข้อมูลเพิ่มก่อนตัดสินใจ");
  } else {
    reasons.push(`ROAS ${m.roas.toFixed(2)} ยังไม่ถึงเป้า (${settings.targetRoas}) — จับตาใกล้ชิด`);
  }
  return { recommendation: "WATCH", reasons };
}

/** รวมทุกอย่าง: totals -> derived + probability + score + recommendation */
export function analyze(totals: RawTotals, settings: SettingsDTO, seed = 1234): {
  metrics: DerivedMetrics;
  scored: Scored;
} {
  const metrics = derive(totals, settings);
  const probability = estimateProbability(totals, settings, seed);
  const score = scoreEntity(metrics, settings, probability);
  const { recommendation, reasons } = recommend(metrics, settings, probability, score);
  return {
    metrics,
    scored: { score, recommendation, reasons, probability },
  };
}

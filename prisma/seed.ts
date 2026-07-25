import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---- seeded RNG เพื่อให้ข้อมูล mock นิ่งทุกครั้งที่ seed ----
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260725);
const jitter = (base: number, pct: number) => base * (1 + (rand() * 2 - 1) * pct);
const randint = (lo: number, hi: number) => Math.floor(lo + rand() * (hi - lo + 1));

const DAYS = 30;
const SELLING_PRICE = 590;

type Profile =
  | "winner" // ROAS สูง ควรสเกล
  | "solid" // ผ่านเป้าพอดี
  | "borderline" // ก้ำกึ่ง
  | "loser" // ขาดทุน ควรปิด
  | "nosale" // ใช้เงินแต่ไม่มียอดขาย
  | "fresh"; // เพิ่งเริ่ม ข้อมูลน้อย

interface DailyRow {
  date: Date;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
}

function genDaily(profile: Profile): DailyRow[] {
  const rows: DailyRow[] = [];
  const today = new Date("2026-07-25T00:00:00.000Z");

  // พารามิเตอร์ target ต่อ profile
  const cfg: Record<Profile, { convPerDay: number; targetRoas: number; ctr: number; cpc: number; activeDays: number }> = {
    winner: { convPerDay: 6, targetRoas: 5.2, ctr: 2.4, cpc: 4.5, activeDays: DAYS },
    solid: { convPerDay: 4, targetRoas: 3.2, ctr: 1.6, cpc: 6.0, activeDays: DAYS },
    borderline: { convPerDay: 2.5, targetRoas: 2.0, ctr: 1.1, cpc: 8.0, activeDays: DAYS },
    loser: { convPerDay: 1.2, targetRoas: 0.8, ctr: 0.6, cpc: 12.0, activeDays: DAYS },
    nosale: { convPerDay: 0, targetRoas: 0, ctr: 0.5, cpc: 10.0, activeDays: 6 },
    fresh: { convPerDay: 1.5, targetRoas: 2.8, ctr: 1.4, cpc: 6.5, activeDays: 3 },
  };

  const c = cfg[profile];

  for (let d = DAYS - 1; d >= 0; d--) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - d);

    // แอดที่ activeDays น้อย = มีข้อมูลเฉพาะช่วงท้าย ๆ
    if (d > c.activeDays - 1) continue;

    const conversions = Math.max(0, Math.round(jitter(c.convPerDay, 0.5)));
    const revenue = conversions * jitter(SELLING_PRICE, 0.05);
    // spend มาจาก revenue/targetRoas; nosale ให้ spend คงที่
    let spend: number;
    if (profile === "nosale") {
      spend = jitter(55, 0.25);
    } else {
      spend = c.targetRoas > 0 ? revenue / jitter(c.targetRoas, 0.15) : jitter(60, 0.2);
      if (conversions === 0) spend = jitter(40, 0.3);
    }
    const clicks = Math.max(1, Math.round(spend / jitter(c.cpc, 0.2)));
    const impressions = Math.max(clicks, Math.round((clicks / (c.ctr / 100)) * jitter(1, 0.1)));

    rows.push({
      date,
      spend: Math.round(spend * 100) / 100,
      impressions,
      clicks,
      conversions,
      revenue: Math.round(revenue * 100) / 100,
    });
  }
  return rows;
}

interface AdSpec { name: string; profile: Profile; status?: "ACTIVE" | "PAUSED" }
interface AdSetSpec { name: string; budget: number; status?: "ACTIVE" | "PAUSED"; ads: AdSpec[] }
interface CampSpec { name: string; objective: string; budget: number; status?: "ACTIVE" | "PAUSED"; adSets: AdSetSpec[] }

const PLAN: CampSpec[] = [
  {
    name: "แคมเปญ | ครีมกันแดด – ยอดขาย",
    objective: "OUTCOME_SALES",
    budget: 100000,
    adSets: [
      {
        name: "กลุ่มเป้าหมาย | ผู้หญิง 25-40 กรุงเทพ",
        budget: 50000,
        ads: [
          { name: "โฆษณา | วิดีโอรีวิว 15 วิ", profile: "winner" },
          { name: "โฆษณา | ภาพก่อน-หลัง", profile: "solid" },
        ],
      },
      {
        name: "กลุ่มเป้าหมาย | Lookalike 1%",
        budget: 40000,
        ads: [
          { name: "โฆษณา | คอลลาจโปรโมชั่น", profile: "borderline" },
          { name: "โฆษณา | ข้อความโปรลด 50%", profile: "loser" },
        ],
      },
    ],
  },
  {
    name: "แคมเปญ | อาหารเสริม – ยอดขาย",
    objective: "OUTCOME_SALES",
    budget: 80000,
    adSets: [
      {
        name: "กลุ่มเป้าหมาย | สายสุขภาพ 30-50",
        budget: 45000,
        ads: [
          { name: "โฆษณา | รีวิวลูกค้าจริง", profile: "solid" },
          { name: "โฆษณา | ทดสอบภาพใหม่", profile: "nosale" },
        ],
      },
      {
        name: "กลุ่มเป้าหมาย | Retargeting 14 วัน",
        budget: 30000,
        ads: [
          { name: "โฆษณา | เตือนของในตะกร้า", profile: "winner" },
          { name: "โฆษณา | คอนเทนต์ใหม่ (เพิ่งเริ่ม)", profile: "fresh" },
        ],
      },
    ],
  },
  {
    name: "แคมเปญ | เสื้อผ้าแฟชั่น – ทดสอบ",
    objective: "OUTCOME_SALES",
    budget: 60000,
    status: "PAUSED",
    adSets: [
      {
        name: "กลุ่มเป้าหมาย | วัยรุ่น 18-24",
        budget: 30000,
        status: "PAUSED",
        ads: [
          { name: "โฆษณา | รีลแฟชั่น", profile: "borderline", status: "PAUSED" },
          { name: "โฆษณา | โปรโมชั่นคอลเลกชัน", profile: "loser", status: "PAUSED" },
        ],
      },
    ],
  },
];

async function main() {
  console.log("🌱 กำลังล้างข้อมูลเดิม...");
  await prisma.metric.deleteMany();
  await prisma.ad.deleteMany();
  await prisma.adSet.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.actionLog.deleteMany();
  await prisma.automationRule.deleteMany();

  // ตั้งค่าเริ่มต้น
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      currency: "THB",
      productCost: 150,
      sellingPrice: SELLING_PRICE,
      targetCpa: 200,
      targetRoas: 3.0,
      maxDailyBudget: 2000,
      spendNoSaleLimit: 300,
      cpaAlertMultiplier: 1.5,
      roasAlertFloor: 1.0,
      profitSpikeRoas: 5.0,
    },
  });

  console.log("🌱 กำลังสร้างแคมเปญ + ข้อมูลรายวัน...");
  let extId = 1000;
  for (const camp of PLAN) {
    const campaign = await prisma.campaign.create({
      data: {
        externalId: `c_${extId++}`,
        name: camp.name,
        objective: camp.objective,
        dailyBudget: camp.budget,
        status: camp.status ?? "ACTIVE",
      },
    });
    for (const set of camp.adSets) {
      const adSet = await prisma.adSet.create({
        data: {
          externalId: `s_${extId++}`,
          campaignId: campaign.id,
          name: set.name,
          dailyBudget: set.budget,
          status: set.status ?? "ACTIVE",
        },
      });
      for (const ad of set.ads) {
        const created = await prisma.ad.create({
          data: {
            externalId: `a_${extId++}`,
            adSetId: adSet.id,
            name: ad.name,
            status: ad.status ?? "ACTIVE",
          },
        });
        const rows = genDaily(ad.profile);
        await prisma.metric.createMany({
          data: rows.map((r) => ({ adId: created.id, ...r })),
        });
      }
    }
  }

  // กฎอัตโนมัติเริ่มต้น (โหมดแนะนำ)
  await prisma.automationRule.createMany({
    data: [
      { name: "ใช้เงินเกิน ฿300 แต่ไม่มียอดขาย → แนะนำปิด", metric: "spend", operator: "gte", threshold: 300, action: "SUGGEST_PAUSE", scope: "ad" },
      { name: "ROAS เกิน 4 → แนะนำเพิ่มงบ", metric: "roas", operator: "gte", threshold: 4, action: "SUGGEST_SCALE", scope: "ad" },
      { name: "CPA เกิน ฿300 → แจ้งเตือน", metric: "cpa", operator: "gt", threshold: 300, action: "ALERT", scope: "ad" },
    ],
  });

  // ตัวอย่างประวัติการสั่งงาน
  await prisma.actionLog.create({
    data: {
      entityType: "ad",
      entityId: "seed",
      entityName: "โฆษณา | โปรโมชั่นคอลเลกชัน",
      action: "PAUSE",
      actor: "fbteam2",
      reason: "ROAS ต่ำกว่าจุดคุ้มทุนติดต่อกัน 3 วัน",
      source: "manual",
    },
  });

  const counts = {
    campaigns: await prisma.campaign.count(),
    adSets: await prisma.adSet.count(),
    ads: await prisma.ad.count(),
    metrics: await prisma.metric.count(),
  };
  console.log("✅ เสร็จแล้ว:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

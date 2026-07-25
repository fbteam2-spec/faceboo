import { prisma } from "./prisma";
import type { SettingsDTO } from "./types";

const DEFAULTS: SettingsDTO = {
  currency: "THB",
  productCost: 150,
  sellingPrice: 590,
  targetCpa: 200,
  targetRoas: 3.0,
  maxDailyBudget: 2000,
  spendNoSaleLimit: 300,
  cpaAlertMultiplier: 1.5,
  roasAlertFloor: 1.0,
  profitSpikeRoas: 5.0,
};

export async function getSettings(): Promise<SettingsDTO> {
  const row = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!row) {
    await prisma.settings.create({ data: { id: 1, ...DEFAULTS } });
    return { ...DEFAULTS };
  }
  return {
    currency: row.currency,
    productCost: row.productCost,
    sellingPrice: row.sellingPrice,
    targetCpa: row.targetCpa,
    targetRoas: row.targetRoas,
    maxDailyBudget: row.maxDailyBudget,
    spendNoSaleLimit: row.spendNoSaleLimit,
    cpaAlertMultiplier: row.cpaAlertMultiplier,
    roasAlertFloor: row.roasAlertFloor,
    profitSpikeRoas: row.profitSpikeRoas,
  };
}

export async function updateSettings(patch: Partial<SettingsDTO>): Promise<SettingsDTO> {
  const current = await getSettings();
  const merged = { ...current, ...patch };
  await prisma.settings.upsert({
    where: { id: 1 },
    update: merged,
    create: { id: 1, ...merged },
  });
  return merged;
}

export { DEFAULTS as DEFAULT_SETTINGS };

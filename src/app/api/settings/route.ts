import { NextRequest, NextResponse } from "next/server";
import { getSettings, updateSettings } from "@/lib/settings";
import type { SettingsDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getSettings());
}

export async function PUT(req: NextRequest) {
  let patch: Partial<SettingsDTO>;
  try {
    patch = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  // แปลงเป็นตัวเลข + กันค่าติดลบ
  const numericKeys: (keyof SettingsDTO)[] = [
    "productCost",
    "sellingPrice",
    "targetCpa",
    "targetRoas",
    "maxDailyBudget",
    "spendNoSaleLimit",
    "cpaAlertMultiplier",
    "roasAlertFloor",
    "profitSpikeRoas",
  ];
  const clean: Partial<SettingsDTO> = {};
  for (const k of numericKeys) {
    if (patch[k] !== undefined) {
      const v = Number(patch[k]);
      if (!Number.isNaN(v) && v >= 0) (clean as Record<string, number>)[k] = v;
    }
  }
  if (patch.currency) clean.currency = String(patch.currency);

  const updated = await updateSettings(clean);
  return NextResponse.json(updated);
}

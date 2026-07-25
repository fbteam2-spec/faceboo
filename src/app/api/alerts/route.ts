import { NextRequest, NextResponse } from "next/server";
import { evaluateAlerts } from "@/lib/alerts";
import { buildTree, flattenAds } from "@/lib/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const preset = req.nextUrl.searchParams.get("range") ?? "last_7d";
  const tree = await buildTree(preset);
  const ads = flattenAds(tree.campaigns);
  const alerts = evaluateAlerts(ads, tree.settings);
  return NextResponse.json({ alerts, settings: tree.settings });
}

import { NextResponse } from "next/server";
import { MetaProvider } from "@/lib/provider/meta";

export const dynamic = "force-dynamic";

/** ตรวจสถานะการเชื่อมต่อ Meta API — เปิด /api/meta-check เพื่อทดสอบ token/บัญชี */
export async function GET() {
  const source = (process.env.ADS_DATA_SOURCE ?? "mock").toLowerCase();
  if (source !== "meta") {
    return NextResponse.json({
      source,
      connected: false,
      message: "ตอนนี้ใช้โหมด mock อยู่ — ตั้ง ADS_DATA_SOURCE=meta ใน .env เพื่อต่อ Meta จริง",
    });
  }
  try {
    const provider = new MetaProvider();
    const health = await provider.healthCheck();
    return NextResponse.json({
      source: "meta",
      connected: health.ok,
      account: health.account,
      message: health.ok ? `เชื่อมต่อสำเร็จ: ${health.account}` : health.error,
    });
  } catch (e) {
    return NextResponse.json({
      source: "meta",
      connected: false,
      message: (e as Error).message,
    });
  }
}

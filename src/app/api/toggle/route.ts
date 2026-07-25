import { NextRequest, NextResponse } from "next/server";
import { getProvider } from "@/lib/provider";
import { prisma } from "@/lib/prisma";
import type { EntityLevel, EntityStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Body {
  level: EntityLevel;
  id: string;
  name: string;
  status: EntityStatus; // status ใหม่ที่ต้องการ
  reason?: string;
  actor?: string;
}

/** เปิด/ปิด entity + บันทึกประวัติ */
export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const { level, id, name, status, reason = "", actor = "ผู้ใช้งาน" } = body;
  if (!level || !id || !status) {
    return NextResponse.json({ error: "ต้องระบุ level, id, status" }, { status: 400 });
  }

  try {
    const provider = getProvider();
    const newStatus = await provider.setStatus(level, id, status);

    const entityType = level === "adset" ? "ad_set" : level;
    await prisma.actionLog.create({
      data: {
        entityType,
        entityId: id,
        entityName: name ?? id,
        action: status === "ACTIVE" ? "ACTIVATE" : "PAUSE",
        actor,
        reason,
        source: "manual",
      },
    });

    return NextResponse.json({ ok: true, status: newStatus });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

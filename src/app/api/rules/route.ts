import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const rules = await prisma.automationRule.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({ rules });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const rule = await prisma.automationRule.create({
    data: {
      name: String(body.name ?? "กฎใหม่"),
      metric: String(body.metric ?? "spend"),
      operator: String(body.operator ?? "gte"),
      threshold: Number(body.threshold ?? 0),
      action: String(body.action ?? "ALERT"),
      scope: String(body.scope ?? "ad"),
      enabled: body.enabled ?? true,
    },
  });
  return NextResponse.json({ rule });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "ต้องระบุ id" }, { status: 400 });
  const rule = await prisma.automationRule.update({
    where: { id: String(body.id) },
    data: { enabled: body.enabled },
  });
  return NextResponse.json({ rule });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ต้องระบุ id" }, { status: 400 });
  await prisma.automationRule.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

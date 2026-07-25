import { NextRequest, NextResponse } from "next/server";
import { buildTree } from "@/lib/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const preset = req.nextUrl.searchParams.get("range") ?? "last_7d";
  try {
    const tree = await buildTree(preset);
    return NextResponse.json(tree);
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: (e as Error).message ?? "internal error" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { toggleKillSwitchOnChain } from "@/lib/chain/hskOnChain";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { freeze?: boolean };
    const freeze = Boolean(body.freeze);
    const result = await toggleKillSwitchOnChain(freeze);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Kill-switch error" },
      { status: 500 }
    );
  }
}

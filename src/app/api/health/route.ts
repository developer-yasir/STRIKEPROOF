import { NextResponse } from "next/server";
import { readOnChainMandateState } from "@/lib/chain/hskOnChain";
import { getDemoPayerAccount } from "@/lib/hsp/eip712Signer";
import { checkHspHealth } from "@/lib/hsp/mcpClient";

export const dynamic = "force-dynamic";

async function checkHskTestnetRpc() {
  const rpc = process.env.NEXT_PUBLIC_HSK_TESTNET_RPC || "https://testnet.hsk.xyz";
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(t);
    if (!res.ok) return { reachable: false, rpc };
    const json = (await res.json()) as { result?: string };
    const blockNumber = json.result ? parseInt(json.result, 16) : null;
    return { reachable: Boolean(blockNumber), rpc, chainId: 133, blockNumber };
  } catch {
    return { reachable: false, rpc, chainId: 133, blockNumber: null };
  }
}

export async function GET() {
  const [hsp, hskTestnet, onChainMandate] = await Promise.all([
    checkHspHealth(),
    checkHskTestnetRpc(),
    readOnChainMandateState(),
  ]);
  const payer = getDemoPayerAccount();

  const aiEngine = process.env.DEEPSEEK_API_KEY?.trim()
    ? "DEEPSEEK_LIVE"
    : process.env.OPENAI_API_KEY?.trim()
      ? "OPENAI_LIVE"
      : process.env.GEMINI_API_KEY?.trim()
        ? "GEMINI_LIVE"
        : "DETERMINISTIC_STATIC_ENGINE";

  return NextResponse.json({
    ok: true,
    hsp,
    hskTestnet,
    onChainMandate,
    aiEngine,
    payerAddress: payer.address,
    hunterAddress:
      process.env.HUNTER_PAYOUT_ADDRESS || "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    timestamp: new Date().toISOString(),
  });
}

import type {
  HspCartMandate,
  HspChainConfig,
  HspCreateOrderResult,
  HspFinalizePaymentResult,
  HspPreparePaymentResult,
  HspQueryPaymentResult,
} from "./types";

const HSP_MCP_URL = process.env.HSP_MCP_URL || "https://mcp-qa.hashkeymerchant.com/";

export interface HspHealthStatus {
  liveReachable: boolean;
  endpoint: string;
  statusCode?: number;
  reason?: string;
}

export async function checkHspHealth(): Promise<HspHealthStatus> {
  const healthUrl = HSP_MCP_URL.replace(/\/$/, "") + "/health";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(healthUrl, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timeout);
    if (res.ok) {
      return { liveReachable: true, endpoint: HSP_MCP_URL, statusCode: res.status };
    }
    return {
      liveReachable: false,
      endpoint: HSP_MCP_URL,
      statusCode: res.status,
      reason: `HTTP ${res.status} (IP allowlist pending or unauthorized)`,
    };
  } catch (err) {
    return {
      liveReachable: false,
      endpoint: HSP_MCP_URL,
      reason: err instanceof Error ? err.message : "Network unreachable",
    };
  }
}

/**
 * Calls an official HSP MCP tool via Streamable HTTP JSON-RPC 2.0.
 */
export async function callHspMcpTool<T>(
  toolName: string,
  args: Record<string, unknown>
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  const response = await fetch(HSP_MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: {
        name: toolName,
        arguments: args,
      },
    }),
    signal: controller.signal,
  });

  clearTimeout(timeout);

  if (!response.ok) {
    throw new Error(`HSP MCP HTTP ${response.status}: ${await response.text()}`);
  }

  const contentType = response.headers.get("content-type") || "";
  const rawText = await response.text();

  // Streamable HTTP may return SSE ("data: {...}") or direct JSON
  let parsed: Record<string, unknown>;
  if (contentType.includes("text/event-stream") || rawText.startsWith("event:") || rawText.startsWith("data:")) {
    const dataLines = rawText
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    const lastPayload = dataLines[dataLines.length - 1] || "{}";
    parsed = JSON.parse(lastPayload);
  } else {
    parsed = JSON.parse(rawText);
  }

  if (parsed.error) {
    throw new Error(`HSP MCP Tool Error (${toolName}): ${JSON.stringify(parsed.error)}`);
  }

  const result = parsed.result as { content?: Array<{ type: string; text?: string }> } | T;
  if (result && typeof result === "object" && "content" in result && Array.isArray(result.content)) {
    const textPart = result.content.find((c) => c.type === "text" && c.text);
    if (textPart?.text) {
      return JSON.parse(textPart.text) as T;
    }
  }
  return result as T;
}

export const hspMcpApi = {
  getChainConfig: (network = "sepolia") =>
    callHspMcpTool<HspChainConfig>("get_chain_config", { network }),
  createOrder: (merchant_name: string, cart_mandate: HspCartMandate) =>
    callHspMcpTool<HspCreateOrderResult>("create_order", { merchant_name, cart_mandate }),
  getOrder: (flow_id: string) => callHspMcpTool<Record<string, unknown>>("get_order", { flow_id }),
  estimateFee: (flow_id: string, network: string) =>
    callHspMcpTool<Record<string, unknown>>("estimate_fee", { flow_id, network }),
  preparePayment: (flow_id: string, payer: `0x${string}`, protocol: string) =>
    callHspMcpTool<HspPreparePaymentResult>("prepare_payment", { flow_id, payer, protocol }),
  finalizePayment: (args: {
    signature: string;
    payment_payload: Record<string, unknown>;
    payment_mandate_contents: Record<string, unknown>;
    cart_hash: string;
  }) => callHspMcpTool<HspFinalizePaymentResult>("finalize_payment", args),
  submitPayment: (payment_mandate_json: string) =>
    callHspMcpTool<{ status: string; flow_id?: string }>("submit_payment", {
      payment_mandate_json,
    }),
  queryPayment: (flow_id: string, expected_merchant_name: string) =>
    callHspMcpTool<HspQueryPaymentResult>("query_payment", { flow_id, expected_merchant_name }),
};

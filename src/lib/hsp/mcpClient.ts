import type {
  HspCartMandate,
  HspChainConfig,
  HspCreateOrderResult,
  HspFinalizePaymentResult,
  HspPreparePaymentResult,
  HspQueryPaymentResult,
} from "./types";

const HSP_MCP_URL = process.env.HSP_MCP_URL || "https://mcp-qa.hashkeymerchant.com/";

let cachedSessionId: string | null = null;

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

async function ensureMcpSession(): Promise<string | null> {
  if (cachedSessionId) return cachedSessionId;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(HSP_MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "strikeproof", version: "1.0.0" },
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const sid = res.headers.get("mcp-session-id") || res.headers.get("Mcp-Session-Id");
    if (sid) {
      cachedSessionId = sid;
      // Send initialized notification (best-effort per MCP Streamable HTTP spec)
      await fetch(HSP_MCP_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          "Mcp-Session-Id": sid,
        },
        body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      }).catch(() => {});
    }
    return cachedSessionId;
  } catch {
    return null;
  }
}

function parseMcpBody(contentType: string, rawText: string): Record<string, unknown> {
  if (
    contentType.includes("text/event-stream") ||
    rawText.startsWith("event:") ||
    rawText.startsWith("data:")
  ) {
    const dataLines = rawText
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    const lastPayload = dataLines[dataLines.length - 1] || "{}";
    return JSON.parse(lastPayload);
  }
  return JSON.parse(rawText);
}

/**
 * Calls an official HSP MCP tool via Streamable HTTP JSON-RPC 2.0.
 */
export async function callHspMcpTool<T>(
  toolName: string,
  args: Record<string, unknown>
): Promise<T> {
  const sid = await ensureMcpSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (sid) headers["Mcp-Session-Id"] = sid;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  const response = await fetch(HSP_MCP_URL, {
    method: "POST",
    headers,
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
    if (response.status === 400 || response.status === 404) cachedSessionId = null;
    throw new Error(`HSP MCP HTTP ${response.status}: ${await response.text()}`);
  }

  const parsed = parseMcpBody(response.headers.get("content-type") || "", await response.text());

  if (parsed.error) {
    throw new Error(`HSP MCP Tool Error (${toolName}): ${JSON.stringify(parsed.error)}`);
  }

  const result = parsed.result as {
    isError?: boolean;
    content?: Array<{ type: string; text?: string }>;
  } | T;

  if (result && typeof result === "object" && "content" in result && Array.isArray(result.content)) {
    const textPart = result.content.find((c) => c.type === "text" && c.text);
    if (result.isError) {
      throw new Error(`HSP Tool ${toolName} returned error: ${textPart?.text || "unknown"}`);
    }
    if (textPart?.text) {
      try {
        return JSON.parse(textPart.text) as T;
      } catch {
        return { raw: textPart.text } as unknown as T;
      }
    }
  }
  return result as T;
}

export const hspMcpApi = {
  getChainConfig: (network = "sepolia") =>
    callHspMcpTool<HspChainConfig | { chains?: HspChainConfig[] }>("get_chain_config", { network }),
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

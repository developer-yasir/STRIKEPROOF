import https from "node:https";
import type {
  HspCartMandate,
  HspCreateOrderResult,
  HspFinalizePaymentResult,
  HspPreparePaymentResult,
  HspQueryPaymentResult,
  HspRawChainConfigResponse,
} from "./types";

const HSP_MCP_URL = process.env.HSP_MCP_URL || "https://mcp-qa.hashkeymerchant.com/";

let cachedSessionId: string | null = null;

export interface HspHealthStatus {
  liveReachable: boolean;
  endpoint: string;
  statusCode?: number;
  reason?: string;
}

/**
 * Forces IPv4 (`family: 4`) so dual-stack hosts always use the allowlisted IPv4 egress IP.
 */
function requestIpv4(
  urlStr: string,
  options: {
    method: "GET" | "POST";
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  }
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }> {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const headers: Record<string, string> = {
      "User-Agent": "StrikeProof-MCP-Client/1.0",
      ...(options.headers || {}),
    };
    if (options.body) {
      headers["Content-Length"] = String(Buffer.byteLength(options.body));
    }

    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: options.method,
        family: 4,
        headers,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers as Record<string, string | string[] | undefined>,
            body: data,
          });
        });
      }
    );

    req.setTimeout(options.timeoutMs || 8000, () => {
      req.destroy(new Error("Request timeout"));
    });
    req.on("error", reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

export async function checkHspHealth(): Promise<HspHealthStatus> {
  const healthUrl = HSP_MCP_URL.replace(/\/$/, "") + "/health";
  try {
    const res = await requestIpv4(healthUrl, { method: "GET", timeoutMs: 4000 });
    if (res.status >= 200 && res.status < 300) {
      return { liveReachable: true, endpoint: HSP_MCP_URL, statusCode: res.status };
    }
    return {
      liveReachable: false,
      endpoint: HSP_MCP_URL,
      statusCode: res.status,
      reason: `HTTP ${res.status} (Cloudflare WAF block on egress IP)`,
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
    const res = await requestIpv4(HSP_MCP_URL, {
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
      timeoutMs: 6000,
    });
    const sidHeader = res.headers["mcp-session-id"];
    const sid = Array.isArray(sidHeader) ? sidHeader[0] : sidHeader;
    if (sid) {
      cachedSessionId = sid;
      await requestIpv4(HSP_MCP_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          "Mcp-Session-Id": sid,
        },
        body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
        timeoutMs: 4000,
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
 * Calls an official HSP MCP tool via Streamable HTTP JSON-RPC 2.0 over IPv4.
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

  const response = await requestIpv4(HSP_MCP_URL, {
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
    timeoutMs: 12000,
  });

  if (response.status < 200 || response.status >= 300) {
    if (response.status === 400 || response.status === 404) cachedSessionId = null;
    throw new Error(`HSP MCP HTTP ${response.status}: ${response.body.slice(0, 300)}`);
  }

  const ctHeader = response.headers["content-type"];
  const contentType = Array.isArray(ctHeader) ? ctHeader[0] : ctHeader || "";
  const parsed = parseMcpBody(contentType, response.body);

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
  getChainConfig: () => callHspMcpTool<HspRawChainConfigResponse>("get_chain_config", {}),
  createOrder: (merchant_name: string, pay_to: `0x${string}`, cart_mandate: HspCartMandate) =>
    callHspMcpTool<HspCreateOrderResult>("create_order", { merchant_name, pay_to, cart_mandate }),
  getOrder: (flow_id: string) => callHspMcpTool<Record<string, unknown>>("get_order", { flow_id }),
  estimateFee: (args: {
    payment_request_id: string;
    payment_payload: string;
    merchant_name: string;
  }) => callHspMcpTool<Record<string, unknown>>("estimate_fee", args),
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

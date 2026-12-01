export type PaymentProtocol = "eip3009" | "permit2";

export type HspPaymentStatus =
  | "payment-submitted"
  | "payment-verified"
  | "payment-processing"
  | "payment-included"
  | "payment-timeout"
  | "payment-safe"
  | "payment-finalized"
  | "payment-failed";

export interface HspChainConfig {
  network: string;
  chain_id: number;
  contract_address: `0x${string}`;
  coin: string;
  decimals: number;
  payment_protocol: PaymentProtocol;
}

export interface HspCartMandate {
  contents: {
    id: string;
    cart_expiry: string;
    payment_request: {
      method_data: Array<{
        supported_methods: string[];
        data: {
          x402Version: number;
          pay_to: `0x${string}`;
          network?: string;
        };
      }>;
      details: {
        id: string;
        total: {
          label: string;
          amount: {
            currency: "USD";
            value: string;
          };
        };
      };
    };
  };
}

export interface HspCreateOrderResult {
  flow_id: string;
  payment_request_id: string;
  payment_url: string;
  merchant_name: string;
}

export interface HspPreparePaymentResult {
  flow_id: string;
  quote_expires_at: string;
  cart_hash: string;
  token_total_raw: string;
  eip712: {
    domain: Record<string, unknown>;
    types: Record<string, Array<{ name: string; type: string }>>;
    primaryType: string;
    message: Record<string, unknown>;
  };
  payment_payload: Record<string, unknown>;
  payment_mandate_contents: Record<string, unknown>;
}

export interface HspFinalizePaymentResult {
  payment_mandate_json: string;
  cart_hash: string;
}

export interface HspQueryPaymentResult {
  flow_id: string;
  status: HspPaymentStatus;
  attribution_verified: boolean;
  payment: {
    tx_signature?: string;
    status_reason?: string;
    network?: string;
    amount_usd?: string;
  };
}

export interface HspStepLog {
  step: number;
  tool: string;
  status: "passed" | "blocked" | "simulated" | "failed";
  mode: "LIVE_HSP_MCP" | "SANDBOX_PROTOCOL_SIM";
  latencyMs: number;
  summary: string;
  data?: Record<string, unknown>;
}

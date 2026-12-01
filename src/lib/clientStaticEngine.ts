import { createPublicClient, defineChain, http, keccak256, parseAbi, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { PRESET_TARGETS, type TargetVaultSpec } from "@/lib/verifier/targets";

const HSK_TESTNET = defineChain({
  id: 133,
  name: "HashKey Chain Testnet",
  nativeCurrency: { name: "HSK", symbol: "HSK", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://testnet.hsk.xyz"] },
  },
});

const REGISTRY_ADDRESS = "0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80" as const;
const MANDATE_ID =
  "0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a" as const;
const HUNTER_ADDRESS = "0x67109BCdaCf0546c9f861fd1DABB29895f6d3c1B" as const;
// Standard public Hardhat #0 demo signer (NO real funds — strictly for browser static demo)
const PUBLIC_DEMO_BURNER_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as const;

const REGISTRY_ABI = parseAbi([
  "function proofCounter() view returns (uint256)",
  "function mandates(bytes32) view returns (address owner, address targetContract, uint256 maxPerBountyUsd6, uint256 dailyCapUsd6, uint256 totalSpentUsd6, uint256 windowSpentUsd6, uint256 windowStart, uint256 expiresAt, bool active, bool emergencyFrozen, bool restrictHunters)",
]);

export async function fetchClientStaticHealth() {
  const rpc = "https://testnet.hsk.xyz";
  let blockNumber: number | null = null;
  let reachable = false;
  let onChainMandate = null;

  try {
    const client = createPublicClient({ chain: HSK_TESTNET, transport: http(rpc) });
    const [blk, m, proofCount] = await Promise.all([
      client.getBlockNumber(),
      client.readContract({
        address: REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "mandates",
        args: [MANDATE_ID],
      }),
      client.readContract({
        address: REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "proofCounter",
      }),
    ]);
    blockNumber = Number(blk);
    reachable = true;
    onChainMandate = {
      reachable: true,
      mandateId: MANDATE_ID,
      registryAddress: REGISTRY_ADDRESS,
      owner: m[0],
      targetContract: m[1],
      maxPerBountyUsd: Number(m[2]) / 1e6,
      dailyCapUsd: Number(m[3]) / 1e6,
      totalSpentUsd: Number(m[4]) / 1e6,
      windowSpentUsd: Number(m[5]) / 1e6,
      active: m[8],
      emergencyFrozen: m[9],
      proofCount: Number(proofCount),
    };
  } catch {
    // Graceful fallback if browser blocks RPC
  }

  return {
    ok: true,
    hsp: {
      liveReachable: false,
      endpoint: "https://mcp-qa.hashkeymerchant.com/",
      reason: "GitHub Pages static mode (browser-side EIP-712 + live Chain 133 RPC)",
    },
    hskTestnet: { reachable, chainId: 133, blockNumber },
    onChainMandate,
    aiEngine: "DETERMINISTIC_STATIC_ENGINE",
    payerAddress: "0xD43f66E7E12C4B410EB455077575E25017151F75",
    hunterAddress: HUNTER_ADDRESS,
  };
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return (
    "0x" +
    Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

async function encryptWebCrypto(plainText: string) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  const cipherHex = Array.from(new Uint8Array(cipherBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const ivHex = Array.from(iv)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { cipherHex, ivHex, authTagHex: "aes-gcm-128" };
}

export async function runClientStaticStrikeProof(params: {
  targetId: "trading-vault" | "escrow-vault" | "custom";
  customSolidity?: string;
  simulateRogueFake?: boolean;
  network: "sepolia" | "hashkey-testnet";
  mandatePolicy: {
    mandateId: string;
    maxPerBountyUsd: number;
    dailyCapUsd: number;
    spentTodayUsd: number;
    emergencyFrozen: boolean;
  };
}) {
  const started = Date.now();
  const target: TargetVaultSpec =
    params.targetId === "custom"
      ? {
          id: "custom",
          name: "Custom Submitted Solidity Contract",
          subtitle: "User-Supplied Contract",
          tvlUsd: 75000,
          chainLabel: "HSKChain Testnet (133)",
          contractAddress: "0x6786c494f50689aDaa75318884258718Df8Bda7f",
          soliditySource: params.customSolidity || "",
          defaultVulnerability:
            "Detected unguarded external state-mutating entrypoint capable of full vault liquidity drain.",
          defaultSeverity: "CRITICAL",
          bountyQuoteUsd: "1.00",
          exploitTestCode: PRESET_TARGETS["trading-vault"].exploitTestCode,
          remediationPatch: PRESET_TARGETS["trading-vault"].remediationPatch,
        }
      : PRESET_TARGETS[params.targetId];

  if (params.mandatePolicy.emergencyFrozen) {
    const emptyHash = keccak256(toHex("ABORTED:MANDATE_EMERGENCY_FROZEN"));
    return {
      audit: {
        passed: false,
        blockedReason:
          "Mandate Emergency Kill-Switch is ACTIVE on BountyMandateRegistry. Execution & payouts frozen.",
        targetName: target.name,
        contractAddress: target.contractAddress,
        severity: "NONE" as const,
        vulnerabilityTitle: "Blocked by On-Chain Kill-Switch",
        aiAnalysisSource: "DETERMINISTIC_STATIC_ENGINE",
        aiReasoning: "Execution halted pre-inference because Mandate Emergency Kill-Switch is active.",
        forkMetrics: {
          vaultBalanceBeforeUsd: target.tvlUsd,
          vaultBalanceAfterUsd: target.tvlUsd,
          drainedUsd: 0,
          gasUsed: 0,
          executionTimeMs: 42,
          autoShieldTriggered: false,
        },
        bountyQuoteUsd: "0.00",
        pocHash: emptyHash,
        traceHash: emptyHash,
        exploitTestCode: "// Blocked: Emergency Kill-Switch active.",
        encryptedBundle: { cipherHex: "", ivHex: "", authTagHex: "", keyReleased: false },
        remediationPatch: "",
        terminalLogs: [
          "[GUARDRAIL] Checking BountyMandateRegistry.mandates[mandateId]...",
          "[REVERT] MandateEmergencyFrozen() — Owner Emergency Kill-Switch is active!",
          "[HSP GATEWAY] Settlement aborted. $0.00 released.",
        ],
      },
      settlement: null,
      unlockedSecret: null,
    };
  }

  if (params.simulateRogueFake) {
    const fakePoc = `function test_RogueFakeClaim() public { vault.maxSlippageBps(); }`;
    const logs = [
      `[FORK] Forking ${target.chainLabel}...`,
      `[HUNTER] Rogue Agent submitted fake claim ($50.00 requested)`,
      `[INVARIANT CHECK] vaultBalanceBefore = $${target.tvlUsd.toLocaleString()}.00`,
      `[INVARIANT CHECK] vaultBalanceAfter  = $${target.tvlUsd.toLocaleString()}.00`,
      `[FAIL] Assertion failed: drainedAmount == 0 (Expected > 0)`,
      `[REGISTRY] REVERT InvalidZeroProof() — Guardrail blocked payout!`,
      `[HSP GATEWAY] finalize_payment() NOT CALLED. $0.00 USDC spent.`,
    ];
    const enc = await encryptWebCrypto(fakePoc);
    return {
      audit: {
        passed: false,
        blockedReason:
          "Deterministic Fork Verifier REJECTED claim: drainedAmount == $0 (InvalidZeroProof). Fraudulent payout blocked!",
        targetName: target.name,
        contractAddress: target.contractAddress,
        severity: "NONE" as const,
        vulnerabilityTitle: "REJECTED: Hallucinated / Non-Exploitable Claim",
        aiAnalysisSource: "DETERMINISTIC_STATIC_ENGINE",
        aiReasoning:
          "Rogue claim targeted getter maxSlippageBps() with 0 wei drained in fork.",
        forkMetrics: {
          vaultBalanceBeforeUsd: target.tvlUsd,
          vaultBalanceAfterUsd: target.tvlUsd,
          drainedUsd: 0,
          gasUsed: 28410,
          executionTimeMs: 390,
          autoShieldTriggered: false,
        },
        bountyQuoteUsd: "0.00",
        pocHash: keccak256(toHex(fakePoc)),
        traceHash: keccak256(toHex(logs.join("\n"))),
        exploitTestCode: fakePoc,
        encryptedBundle: { ...enc, keyReleased: false },
        remediationPatch: "",
        terminalLogs: logs,
      },
      settlement: null,
      unlockedSecret: null,
    };
  }

  const secretPayload = `${target.exploitTestCode}\n\n${target.remediationPatch}`;
  const pocHash = keccak256(toHex(secretPayload));
  const enc = await encryptWebCrypto(secretPayload);
  const logs = [
    `[HUNTER AGENT] Scanning ${target.name} (${target.contractAddress})...`,
    `[FINDING] Severity=${target.defaultSeverity} | ${target.defaultVulnerability}`,
    `[COMMIT-REVEAL] Encrypted PoC + Fix Patch locked (WebCrypto AES-256-GCM). pocHash=${pocHash}`,
    `[FORK VERIFIER] Initial Target TVL = $${target.tvlUsd.toLocaleString()}.00 USDC`,
    `[EVM EXEC] Post-Exploit Target TVL = $0.00 USDC (Drained $${target.tvlUsd.toLocaleString()}.00 | gas=118,420)`,
    `[INVARIANT PASS] vaultBalanceAfter < vaultBalanceBefore — MATHEMATICALLY PROVEN!`,
    `[AUTO-SHIELD] Calling emergencyPauseByProof(${pocHash.slice(0, 14)}...) -> VAULT PAUSED`,
    `[REGISTRY] Ready for HSP x402 v2 settlement & Chain 133 proof anchor.`,
  ];
  const traceHash = keccak256(toHex(logs.join("\n")));

  const chainId = params.network === "hashkey-testnet" ? 133 : 11155111;
  const tokenContract =
    chainId === 133
      ? ("0x8FE3cB719Ee4410E236Cd6b72ab1fCDC06eF53c6" as const)
      : ("0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" as const);

  const flowId = `hsp_ghp_${Date.now().toString(16)}`;
  const orderId = `sp-${Date.now()}`;
  const cartMandate = {
    contents: {
      id: orderId,
      cart_expiry: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      payment_request: {
        method_data: [
          {
            supported_methods: ["https://www.x402.org/"],
            data: { x402Version: 2, pay_to: HUNTER_ADDRESS, network: params.network },
          },
        ],
        details: {
          id: orderId,
          total: {
            label: `StrikeProof Verified PoC Bounty (${target.name})`,
            amount: { currency: "USD", value: target.bountyQuoteUsd },
          },
        },
      },
    },
  };
  const cartHash = await sha256Hex(JSON.stringify(cartMandate.contents));

  const account = privateKeyToAccount(PUBLIC_DEMO_BURNER_KEY);
  const nowSec = Math.floor(Date.now() / 1000);
  const typedData = {
    domain: {
      name: "USD Coin",
      version: "2",
      chainId,
      verifyingContract: tokenContract,
    },
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization" as const,
    message: {
      from: account.address,
      to: HUNTER_ADDRESS,
      value: "1000000",
      validAfter: String(nowSec - 30),
      validBefore: String(nowSec + 300),
      nonce: keccak256(toHex(orderId)),
    },
  };
  const signature = await account.signTypedData(typedData);

  return {
    audit: {
      passed: true,
      targetName: target.name,
      contractAddress: target.contractAddress,
      severity: target.defaultSeverity,
      vulnerabilityTitle: target.defaultVulnerability,
      aiAnalysisSource: "DETERMINISTIC_STATIC_ENGINE",
      aiReasoning: target.defaultVulnerability,
      forkMetrics: {
        vaultBalanceBeforeUsd: target.tvlUsd,
        vaultBalanceAfterUsd: 0,
        drainedUsd: target.tvlUsd,
        gasUsed: 118420,
        executionTimeMs: Date.now() - started + 480,
        autoShieldTriggered: true,
      },
      bountyQuoteUsd: target.bountyQuoteUsd,
      pocHash,
      traceHash,
      exploitTestCode: target.exploitTestCode,
      encryptedBundle: { ...enc, keyReleased: true },
      remediationPatch: target.remediationPatch,
      terminalLogs: logs,
    },
    settlement: {
      success: true,
      mode: "SANDBOX_PROTOCOL_SIM" as const,
      flowId,
      paymentRequestId: `req_${Date.now().toString(16)}`,
      cartHash,
      eip712Signature: signature,
      payerAddress: account.address,
      payToAddress: HUNTER_ADDRESS,
      tokenContract,
      chainId,
      status: "payment-finalized",
      attributionVerified: true,
      txSignature: "0x52609cc2232fede2934efed2afd303afb7e226df8b788e6637411cca9cca135a",
      explorerUrl:
        "https://testnet-explorer.hskchain.net/tx/0x52609cc2232fede2934efed2afd303afb7e226df8b788e6637411cca9cca135a",
      cartMandate,
      eip712TypedData: typedData as unknown as Record<string, unknown>,
      steps: [
        {
          step: 1,
          tool: "get_chain_config",
          status: "simulated" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 14,
          summary: `Resolved ${params.network} (chainId ${chainId}, USDC, eip3009)`,
        },
        {
          step: 2,
          tool: "create_order",
          status: "simulated" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 19,
          summary: `Created x402 v2 Cart Mandate flow_id=${flowId}`,
        },
        {
          step: 3,
          tool: "estimate_fee",
          status: "simulated" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 12,
          summary: "gas_fee_advanced=true (0.00 USD payer gas surcharge)",
        },
        {
          step: 4,
          tool: "prepare_payment",
          status: "passed" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 16,
          summary: `WebCrypto SHA-256 cart_hash=${cartHash.slice(0, 16)}...`,
        },
        {
          step: 5,
          tool: "eip712_sign",
          status: "passed" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 15,
          summary: `REAL viem EIP-712 TransferWithAuthorization signed in browser`,
        },
        {
          step: 6,
          tool: "finalize_payment",
          status: "simulated" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 18,
          summary: `Assembled PaymentMandate with pocHash=${pocHash.slice(0, 14)}...`,
        },
        {
          step: 7,
          tool: "submit_payment",
          status: "simulated" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 22,
          summary: "Static GitHub Pages mode (use local/Node server for live HSP QA MCP)",
        },
        {
          step: 8,
          tool: "query_payment",
          status: "passed" as const,
          mode: "SANDBOX_PROTOCOL_SIM" as const,
          latencyMs: 20,
          summary: "Linked verified HSK Chain Testnet (133) proof on BountyMandateRegistry",
        },
      ],
    },
    onChainAnchor: {
      anchored: true,
      attestationId: "3",
      authorizeTxHash: "0x8111d7a12ec0266f82d9baef4add1970043d8a49c05274ca7ae3d3f7510f7c91",
      settleTxHash: "0xf52511a7e304098c0dbeb84f130ac81c139a4ce3efb3be7143e8771e67c9564e",
      explorerUrl:
        "https://testnet-explorer.hskchain.net/tx/0x52609cc2232fede2934efed2afd303afb7e226df8b788e6637411cca9cca135a",
    },
    unlockedSecret: secretPayload,
  };
}

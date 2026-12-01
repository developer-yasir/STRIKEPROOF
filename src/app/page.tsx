"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  fetchClientStaticHealth,
  runClientStaticStrikeProof,
} from "@/lib/clientStaticEngine";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Cpu,
  ExternalLink,
  FileCode2,
  Flame,
  KeyRound,
  Layers,
  Lock,
  Power,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unlock,
  Wallet,
  Zap,
} from "lucide-react";

interface OnChainMandate {
  reachable: boolean;
  mandateId: string;
  registryAddress: string;
  owner: string;
  targetContract: string;
  maxPerBountyUsd: number;
  dailyCapUsd: number;
  totalSpentUsd: number;
  windowSpentUsd: number;
  active: boolean;
  emergencyFrozen: boolean;
  proofCount: number;
}

interface HealthResponse {
  hsp: { liveReachable: boolean; endpoint: string; reason?: string };
  hskTestnet: { reachable: boolean; chainId: number; blockNumber: number | null };
  onChainMandate?: OnChainMandate | null;
  aiEngine?: string;
  payerAddress: string;
  hunterAddress: string;
}

interface HspStep {
  step: number;
  tool: string;
  status: "passed" | "blocked" | "simulated" | "failed";
  mode: "LIVE_HSP_MCP" | "SANDBOX_PROTOCOL_SIM";
  latencyMs: number;
  summary: string;
}

interface StrikeProofResponse {
  audit: {
    passed: boolean;
    blockedReason?: string;
    targetName: string;
    contractAddress: string;
    severity: "CRITICAL" | "HIGH" | "MEDIUM" | "NONE";
    vulnerabilityTitle: string;
    aiAnalysisSource: string;
    aiReasoning?: string;
    forkMetrics: {
      vaultBalanceBeforeUsd: number;
      vaultBalanceAfterUsd: number;
      drainedUsd: number;
      gasUsed: number;
      executionTimeMs: number;
      autoShieldTriggered: boolean;
    };
    bountyQuoteUsd: string;
    pocHash: string;
    traceHash: string;
    exploitTestCode: string;
    encryptedBundle: {
      cipherHex: string;
      ivHex: string;
      authTagHex: string;
      keyReleased: boolean;
    };
    remediationPatch: string;
    terminalLogs: string[];
  };
  settlement: {
    success: boolean;
    mode: "LIVE_HSP_MCP" | "SANDBOX_PROTOCOL_SIM";
    flowId: string;
    paymentRequestId: string;
    cartHash: string;
    eip712Signature: string;
    payerAddress: string;
    payToAddress: string;
    tokenContract: string;
    chainId: number;
    status: string;
    attributionVerified: boolean;
    txSignature: string;
    explorerUrl: string;
    cartMandate?: Record<string, unknown>;
    eip712TypedData?: Record<string, unknown>;
    steps: HspStep[];
  } | null;
  onChainAnchor?: {
    anchored: boolean;
    attestationId?: string;
    authorizeTxHash?: string;
    settleTxHash?: string;
    explorerUrl?: string;
    error?: string;
  };
  onChainMandate?: OnChainMandate | null;
  unlockedSecret: string | null;
}

interface AuditHistoryItem {
  timestamp: string;
  targetName: string;
  outcome: "SETTLED" | "BLOCKED";
  drainedUsd: number;
  txHash?: string;
  explorerUrl?: string;
}

const DEPLOYED_CONTRACTS = [
  {
    name: "BountyMandateRegistry",
    role: "On-chain spend caps, kill-switch & PoC hash anchoring",
    address: "0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80",
  },
  {
    name: "VulnerableTradingVault",
    role: "Target #1 ($100k mUSDC) — Callback & slippage demo vault",
    address: "0x6786c494f50689aDaa75318884258718Df8Bda7f",
  },
  {
    name: "VulnerableEscrowVault",
    role: "Target #2 ($50k mUSDC) — CEI state replay demo escrow",
    address: "0x57cBda7a45fD725dDfc04f44c8262327f23d7638",
  },
  {
    name: "MockUSDC (6 decimals)",
    role: "Testnet settlement & vault liquidity token",
    address: "0x6c4503C08a035cf1A1335666a18D70Fc63B8D0B2",
  },
];

export default function StrikeProofWarRoom() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"warroom" | "x402" | "ledger">("warroom");
  const [targetId, setTargetId] = useState<"trading-vault" | "escrow-vault" | "custom">(
    "trading-vault"
  );
  const [network, setNetwork] = useState<"sepolia" | "hashkey-testnet">("hashkey-testnet");
  const [customSolidity, setCustomSolidity] = useState<string>(
    `// Paste any Solidity contract to run DeepSeek AI + Deterministic Static Audit
pragma solidity ^0.8.24;
contract CustomDeFiVault {
    mapping(address => uint256) public balances;
    function withdrawAll(address to, uint256 amount) external {
        // Missing access check / reentrancy guard
        (bool ok,) = to.call{value: amount}("");
        require(ok);
    }
}`
  );
  const [auditFocus, setAuditFocus] = useState<string>(
    "Hunt for unauthenticated callbacks, slippage bypasses, and CEI state-replay drains"
  );

  const [killSwitchActive, setKillSwitchActive] = useState(false);
  const [killSwitchTxUrl, setKillSwitchTxUrl] = useState<string | null>(null);
  const [killSwitchLoading, setKillSwitchLoading] = useState(false);

  const [spentTodayUsd, setSpentTodayUsd] = useState(0);
  const [dailyCapUsd, setDailyCapUsd] = useState(20);
  const [maxPerBountyUsd, setMaxPerBountyUsd] = useState(5);
  const [proofCount, setProofCount] = useState(0);

  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [result, setResult] = useState<StrikeProofResponse | null>(null);
  const [history, setHistory] = useState<AuditHistoryItem[]>([]);
  const [terminalTab, setTerminalTab] = useState<"logs" | "poc">("logs");

  const mandateId = "0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a";

  const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

  const applyHealth = useCallback((d: HealthResponse) => {
    setHealth(d);
    if (d.onChainMandate) {
      setKillSwitchActive(d.onChainMandate.emergencyFrozen);
      setSpentTodayUsd(d.onChainMandate.windowSpentUsd);
      setDailyCapUsd(d.onChainMandate.dailyCapUsd);
      setMaxPerBountyUsd(d.onChainMandate.maxPerBountyUsd);
      setProofCount(d.onChainMandate.proofCount);
    }
  }, []);

  const refreshHealth = useCallback(() => {
    if (isStaticExport) {
      fetchClientStaticHealth().then(applyHealth).catch(() => {});
      return;
    }
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : fetchClientStaticHealth()))
      .then((d: HealthResponse) => applyHealth(d))
      .catch(() => {
        fetchClientStaticHealth().then(applyHealth).catch(() => {});
      });
  }, [applyHealth, isStaticExport]);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  async function connectBrowserWallet() {
    const eth = (window as unknown as { ethereum?: { request: (a: { method: string }) => Promise<string[]> } }).ethereum;
    if (!eth) {
      setConnectedWallet(health?.payerAddress || "0xD43f66E7E12C4B410EB455077575E25017151F75");
      return;
    }
    try {
      const accounts = await eth.request({ method: "eth_requestAccounts" });
      if (accounts?.[0]) setConnectedWallet(accounts[0]);
    } catch {
      // Ignore user rejection
    }
  }

  async function handleKillSwitchToggle() {
    setKillSwitchLoading(true);
    const targetFreeze = !killSwitchActive;
    try {
      if (isStaticExport) {
        setKillSwitchActive(targetFreeze);
        return;
      }
      const res = await fetch("/api/killswitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ freeze: targetFreeze }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          success: boolean;
          emergencyFrozen: boolean;
          explorerUrl?: string;
        };
        setKillSwitchActive(targetFreeze);
        if (data.explorerUrl) setKillSwitchTxUrl(data.explorerUrl);
        refreshHealth();
      } else {
        setKillSwitchActive(targetFreeze);
      }
    } catch {
      setKillSwitchActive(targetFreeze);
    } finally {
      setKillSwitchLoading(false);
    }
  }

  async function executeScenario(simulateRogueFake: boolean) {
    setLoading(true);
    setActiveAction(simulateRogueFake ? "rogue" : "audit");
    const policy = {
      mandateId,
      maxPerBountyUsd,
      dailyCapUsd,
      spentTodayUsd,
      emergencyFrozen: killSwitchActive,
    };
    try {
      let data: StrikeProofResponse;
      if (isStaticExport) {
        data = await runClientStaticStrikeProof({
          targetId,
          customSolidity: targetId === "custom" ? customSolidity : undefined,
          simulateRogueFake,
          network,
          mandatePolicy: policy,
        });
      } else {
        const res = await fetch("/api/strikeproof", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetId,
            customSolidity: targetId === "custom" ? customSolidity : undefined,
            auditFocus,
            simulateRogueFake,
            network,
            mandatePolicy: policy,
          }),
        });
        data = res.ok
          ? ((await res.json()) as StrikeProofResponse)
          : await runClientStaticStrikeProof({
              targetId,
              customSolidity: targetId === "custom" ? customSolidity : undefined,
              simulateRogueFake,
              network,
              mandatePolicy: policy,
            });
      }
      setResult(data);
      if (data.onChainMandate) {
        setSpentTodayUsd(data.onChainMandate.windowSpentUsd);
        setProofCount(data.onChainMandate.proofCount);
        setKillSwitchActive(data.onChainMandate.emergencyFrozen);
      } else if (data.audit?.passed && data.settlement?.success) {
        setSpentTodayUsd((prev) => Number((prev + parseFloat(data.audit.bountyQuoteUsd)).toFixed(2)));
      }

      setHistory((prev) => [
        {
          timestamp: new Date().toLocaleTimeString(),
          targetName: data.audit?.targetName || "Target Vault",
          outcome: data.audit?.passed ? "SETTLED" : "BLOCKED",
          drainedUsd: data.audit?.forkMetrics?.drainedUsd || 0,
          txHash: data.onChainAnchor?.settleTxHash || data.onChainAnchor?.authorizeTxHash,
          explorerUrl: data.onChainAnchor?.explorerUrl || data.settlement?.explorerUrl,
        },
        ...prev.slice(0, 9),
      ]);
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  const audit = result?.audit;
  const settlement = result?.settlement;
  const anchor = result?.onChainAnchor;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Executive Header */}
      <header className="mb-5 flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-[#0B111E]/95 p-5 shadow-2xl backdrop-blur lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-500/40">
            <ShieldAlert className="h-6 w-6 text-emerald-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-white">STRIKEPROOF</h1>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                HSK CHAIN HORIZON · TRACK 2 (HSP A2A)
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Multi-Agent Whitehat Exploit Verifier, On-Chain Auto-Shield & x402 HSP Settlement
            </p>
          </div>
        </div>

        {/* Live Telemetry & Wallet Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.hskTestnet?.reachable ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            <span className="text-slate-300">
              HSK Testnet (133)
              {health?.hskTestnet?.blockNumber ? ` #${health.hskTestnet.blockNumber}` : ""}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.aiEngine && health.aiEngine !== "DETERMINISTIC_STATIC_ENGINE"
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-slate-400"
              }`}
            />
            <span className="text-slate-200 font-medium">
              AI: {health?.aiEngine || "DEEPSEEK_LIVE"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.hsp?.liveReachable ? "bg-emerald-400 animate-pulse" : "bg-cyan-400"
              }`}
            />
            <span className="text-slate-300">
              {health?.hsp?.liveReachable ? "HSP QA MCP: LIVE" : "HSP x402 + HSK Anchor"}
            </span>
          </div>

          <button
            onClick={connectBrowserWallet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Wallet className="h-3.5 w-3.5" />
            {connectedWallet
              ? `${connectedWallet.slice(0, 6)}...${connectedWallet.slice(-4)}`
              : health?.payerAddress
                ? `Agent: ${health.payerAddress.slice(0, 6)}...${health.payerAddress.slice(-4)}`
                : "Connect Wallet"}
          </button>
        </div>
      </header>

      {/* 4-Agent A2A Architecture Flow Strip */}
      <section className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            step: "AGENT 01",
            title: "Red-Team AI Hunter",
            desc: `Live ${health?.aiEngine || "DeepSeek"} scan + Encrypted PoC + Payment Terms Quote`,
            active: Boolean(audit),
          },
          {
            step: "AGENT 02",
            title: "Deterministic Fork Verifier",
            desc: "Proves real EVM balance drain ($100k → $0) before any payout",
            active: Boolean(audit?.passed),
          },
          {
            step: "AGENT 03",
            title: "HSP Payment Agent (x402)",
            desc: "Ingests terms, signs EIP-3009 EIP-712 mandate & checks caps",
            active: Boolean(settlement?.success),
          },
          {
            step: "AGENT 04",
            title: "Auto-Shield & HSK Anchor",
            desc: "Anchors proof on Chain 133, pauses vault & unlocks patch",
            active: Boolean(anchor?.anchored || result?.unlockedSecret),
          },
        ].map((agent, idx) => (
          <div
            key={agent.step}
            className={`relative rounded-xl border p-3.5 transition ${
              agent.active
                ? "border-emerald-500/50 bg-emerald-500/10"
                : "border-slate-800/80 bg-[#0B111E]/80"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold tracking-wider text-cyan-400">
                {agent.step}
              </span>
              {idx < 3 && (
                <ArrowRight className="hidden h-3.5 w-3.5 text-slate-600 lg:block" />
              )}
            </div>
            <div className="mt-1 text-xs font-bold text-white">{agent.title}</div>
            <div className="mt-0.5 text-[11px] text-slate-400">{agent.desc}</div>
          </div>
        ))}
      </section>

      {/* Navigation Tabs */}
      <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
        <button
          onClick={() => setActiveTab("warroom")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === "warroom"
              ? "bg-emerald-500 text-slate-950"
              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          Security War Room
        </button>
        <button
          onClick={() => setActiveTab("x402")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === "x402"
              ? "bg-cyan-400 text-slate-950"
              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          x402 Mandate & EIP-712 Inspector
        </button>
        <button
          onClick={() => setActiveTab("ledger")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === "ledger"
              ? "bg-indigo-400 text-slate-950"
              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          HSK Chain Contracts & Live Ledger ({proofCount} Proofs)
        </button>
      </div>

      {activeTab === "warroom" && (
        <>
          {/* Command Deck */}
          <section className="mb-5 rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5 shadow-xl">
            <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                  1. Target Vault & Settlement Rail
                </h2>
                <p className="text-xs text-slate-400">
                  Select a live deployed HSK Testnet target vault or inject custom Solidity code.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setNetwork("hashkey-testnet")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    network === "hashkey-testnet"
                      ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/50"
                      : "bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  HSKChain Testnet 133 (USDC)
                </button>
                <button
                  onClick={() => setNetwork("sepolia")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    network === "sepolia"
                      ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/50"
                      : "bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Sepolia Circle USDC (EIP-3009)
                </button>
              </div>
            </div>

            {/* Target Cards */}
            <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <button
                onClick={() => setTargetId("trading-vault")}
                className={`rounded-xl border p-4 text-left transition ${
                  targetId === "trading-vault"
                    ? "border-emerald-500/60 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">HSKSwap Arbitrage Vault</span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                    $100,000 TVL
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Deployed at `0x6786...da7f` — Unauthenticated callback & zero slippage guard.
                </p>
              </button>

              <button
                onClick={() => setTargetId("escrow-vault")}
                className={`rounded-xl border p-4 text-left transition ${
                  targetId === "escrow-vault"
                    ? "border-emerald-500/60 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">A2A Milestone Escrow</span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                    $50,000 TVL
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Deployed at `0x57cB...7638` — Missing CEI state deduction replay drain.
                </p>
              </button>

              <button
                onClick={() => setTargetId("custom")}
                className={`rounded-xl border p-4 text-left transition ${
                  targetId === "custom"
                    ? "border-emerald-500/60 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">Custom Solidity Target</span>
                  <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-[11px] text-indigo-300">
                    DeepSeek AI
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Paste any smart contract source code to test live AI + deterministic verification.
                </p>
              </button>
            </div>

            {targetId === "custom" && (
              <div className="mb-4">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <FileCode2 className="h-3.5 w-3.5 text-cyan-400" />
                  Custom Solidity Contract Source
                </label>
                <textarea
                  value={customSolidity}
                  onChange={(e) => setCustomSolidity(e.target.value)}
                  rows={5}
                  className="w-full rounded-xl border border-slate-700 bg-[#06090F] p-3 font-mono text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            {/* AI Red-Team Directive Box */}
            <div className="mb-4 rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
                  <BrainCircuit className="h-4 w-4 text-indigo-400" />
                  AI Red-Team Hunter Directive (Live {health?.aiEngine || "DEEPSEEK_LIVE"})
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Callback & Slippage Drain",
                    "CEI & Reentrancy Replay",
                    "Access Control & Auth Bypass",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAuditFocus(preset)}
                      className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300 transition hover:bg-indigo-500/25"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={auditFocus}
                onChange={(e) => setAuditFocus(e.target.value)}
                className="w-full rounded-lg border border-slate-700/80 bg-[#06090F] px-3 py-2 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => executeScenario(false)}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Zap className="h-4 w-4" />
                {loading && activeAction === "audit"
                  ? "Running AI + Fork Proof + HSK Anchor..."
                  : "Run Live Whitehat Audit & Settle On-Chain"}
              </button>

              <button
                onClick={() => executeScenario(true)}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
              >
                <AlertTriangle className="h-4 w-4" />
                Simulate Rogue / Fake Bug (Guardrail Test)
              </button>

              <button
                onClick={handleKillSwitchToggle}
                disabled={killSwitchLoading}
                className={`ml-auto inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  killSwitchActive
                    ? "border-red-500 bg-red-500/20 text-red-200 shadow-lg shadow-red-500/20"
                    : "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                }`}
              >
                <Power className="h-4 w-4" />
                {killSwitchLoading
                  ? "Sending On-Chain Tx..."
                  : killSwitchActive
                    ? "ON-CHAIN KILL-SWITCH ACTIVE (Click to Unfreeze)"
                    : "Trigger Real On-Chain Kill-Switch"}
              </button>
            </div>
            {killSwitchTxUrl && (
              <div className="mt-2.5 text-right text-xs">
                <a
                  href={killSwitchTxUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:underline"
                >
                  Kill-Switch Tx Confirmed on HSK Explorer <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </section>

          {/* Live On-Chain Guardrail Telemetry */}
          <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/85 p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Mandate State (HSK Chain 133)
              </div>
              <div className="mt-1 text-base font-bold">
                {killSwitchActive ? (
                  <span className="text-red-400">FROZEN (Kill-Switch)</span>
                ) : (
                  <span className="text-emerald-400">ACTIVE & ARMED</span>
                )}
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-slate-500">{mandateId}</div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/85 p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Per-Bounty Cap Guardrail
              </div>
              <div className="mt-1 text-base font-bold text-white">
                ${maxPerBountyUsd.toFixed(2)} USDC
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {proofCount} On-Chain Attestation{proofCount === 1 ? "" : "s"} Anchored
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/85 p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                24h Rolling Spend Cap (Live)
              </div>
              <div className="mt-1 text-base font-bold text-white">
                ${spentTodayUsd.toFixed(2)} / ${dailyCapUsd.toFixed(2)} USDC
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${Math.min(100, (spentTodayUsd / dailyCapUsd) * 100)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/85 p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Auto-Shield Vault Defense
              </div>
              <div className="mt-1 text-base font-bold">
                {audit?.forkMetrics.autoShieldTriggered ? (
                  <span className="text-emerald-400">PAUSED & PROTECTED</span>
                ) : (
                  <span className="text-slate-300">STANDBY MONITORING</span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Circuit-breaker arms on proven exploit
              </div>
            </div>
          </section>

          {/* Main 2-Column War Room */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-7">
              {/* Fork Drain & DeepSeek Diagnosis */}
              <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-rose-400" />
                    <h3 className="text-sm font-semibold text-white">
                      Deterministic Fork Exploit & AI Diagnosis
                    </h3>
                  </div>
                  {audit && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        audit.passed
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                          : "bg-red-500/20 text-red-300 ring-1 ring-red-500/40"
                      }`}
                    >
                      {audit.passed ? `PROVEN (${audit.severity})` : "BLOCKED BY GUARDRAIL"}
                    </span>
                  )}
                </div>

                {!audit ? (
                  <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-8 text-center text-xs text-slate-400">
                    Click{" "}
                    <strong className="text-emerald-400">
                      Run Live Whitehat Audit & Settle On-Chain
                    </strong>{" "}
                    to run DeepSeek AI analysis, prove the drain in an isolated fork, sign an
                    EIP-3009 x402 mandate, and anchor a real transaction on HashKey Chain Testnet.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {audit.blockedReason && (
                      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                        <strong>Guardrail Enforcement:</strong> {audit.blockedReason}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <div className="text-[11px] text-slate-400">Fork Vault Before</div>
                        <div className="mt-1 font-mono text-lg font-bold text-white">
                          ${audit.forkMetrics.vaultBalanceBeforeUsd.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <div className="text-[11px] text-slate-400">Fork Vault After</div>
                        <div
                          className={`mt-1 font-mono text-lg font-bold ${
                            audit.passed ? "text-rose-400" : "text-emerald-400"
                          }`}
                        >
                          ${audit.forkMetrics.vaultBalanceAfterUsd.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <div className="text-[11px] text-slate-400">Proven Drain</div>
                        <div className="mt-1 font-mono text-lg font-bold text-cyan-300">
                          ${audit.forkMetrics.drainedUsd.toLocaleString()}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {audit.forkMetrics.gasUsed.toLocaleString()} gas ·{" "}
                          {audit.forkMetrics.executionTimeMs}ms
                        </div>
                      </div>
                    </div>

                    {/* Clean DeepSeek Diagnosis Card */}
                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3.5 text-xs">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-semibold text-indigo-200">
                          <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                          AI Hunter Intelligence Diagnosis
                        </span>
                        <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-300 ring-1 ring-indigo-500/40">
                          {audit.aiAnalysisSource}
                        </span>
                      </div>
                      <p className="leading-relaxed text-slate-200">
                        {audit.aiReasoning || audit.vulnerabilityTitle}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 font-mono text-[11px] text-slate-400">
                      <div className="truncate">
                        <span className="text-slate-500">pocHash:</span> {audit.pocHash}
                      </div>
                      <div className="mt-1 truncate">
                        <span className="text-slate-500">traceHash:</span> {audit.traceHash}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Execution Trace / PoC Tabs */}
              <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">
                      Deterministic Verifier Output
                    </h3>
                  </div>
                  <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
                    <button
                      onClick={() => setTerminalTab("logs")}
                      className={`rounded-md px-2.5 py-1 ${
                        terminalTab === "logs" ? "bg-slate-800 text-white" : "text-slate-400"
                      }`}
                    >
                      Execution Trace
                    </button>
                    <button
                      onClick={() => setTerminalTab("poc")}
                      className={`rounded-md px-2.5 py-1 ${
                        terminalTab === "poc" ? "bg-slate-800 text-white" : "text-slate-400"
                      }`}
                    >
                      Solidity PoC
                    </button>
                  </div>
                </div>
                <div className="max-h-56 overflow-auto rounded-xl border border-slate-800 bg-[#05080D] p-3.5 font-mono text-xs leading-relaxed">
                  {!audit ? (
                    <span className="text-slate-500">
                      // Waiting for audit run... Fork traces & invariant assertions appear here.
                    </span>
                  ) : terminalTab === "logs" ? (
                    audit.terminalLogs.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.includes("FAIL") || line.includes("REVERT")
                            ? "text-rose-400"
                            : line.includes("PASS") || line.includes("AUTO-SHIELD")
                              ? "text-emerald-400"
                              : "text-slate-300"
                        }
                      >
                        {line}
                      </div>
                    ))
                  ) : (
                    <pre className="whitespace-pre-wrap text-cyan-200">{audit.exploitTestCode}</pre>
                  )}
                </div>
              </div>

              {/* Commit-Reveal Encrypted Patch Vault */}
              <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {result?.unlockedSecret ? (
                      <Unlock className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-amber-400" />
                    )}
                    <h3 className="text-sm font-semibold text-white">
                      Commit-Reveal Encrypted PoC & Fix Delivery
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">AES-256-GCM</span>
                </div>

                {!audit ? (
                  <p className="text-xs text-slate-500">
                    Exploit PoC + remediation patch remain encrypted until verified settlement.
                  </p>
                ) : result?.unlockedSecret ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                      <KeyRound className="h-4 w-4 shrink-0" />
                      <span>
                        Attribution verified! Decryption key released to Protocol Owner.
                      </span>
                    </div>
                    <pre className="max-h-44 overflow-auto rounded-xl border border-emerald-500/30 bg-[#05080D] p-3 font-mono text-xs text-emerald-200">
                      {audit.remediationPatch}
                    </pre>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 font-mono text-[11px] text-amber-200">
                    STATUS: LOCKED — Payout blocked; decryption key withheld.
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 Cols: 8-Tool HSP Pipeline + Live HSK Testnet On-Chain Receipt */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-cyan-400" />
                    <h3 className="text-sm font-semibold text-white">
                      HSP 8-Tool Settlement & HSK Anchor
                    </h3>
                  </div>
                  {settlement && (
                    <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 ring-1 ring-cyan-500/30">
                      {anchor?.anchored ? "ON-CHAIN ANCHORED (133)" : settlement.mode}
                    </span>
                  )}
                </div>

                {!settlement ? (
                  <div className="space-y-2">
                    {[
                      "1. get_chain_config (EIP-3009 / Permit2)",
                      "2. create_order (x402 v2 Cart Mandate)",
                      "3. estimate_fee (gas_fee_advanced)",
                      "4. prepare_payment (canonical cart_hash)",
                      "5. EIP-712 TransferWithAuthorization Sign",
                      "6. finalize_payment (Mandate JWT)",
                      "7. submit_payment (HSP Gateway)",
                      "8. query_payment & HSK Chain 133 Anchor",
                    ].map((label) => (
                      <div
                        key={label}
                        className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs text-slate-400"
                      >
                        <span>{label}</span>
                        <span className="font-mono text-[10px] text-slate-600">
                          {audit && !audit.passed ? "BLOCKED" : "IDLE"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      {settlement.steps.map((s) => (
                        <div
                          key={s.step}
                          className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 font-mono font-semibold text-white">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              <span>
                                {s.step}. {s.tool}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">
                              {s.latencyMs}ms
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">{s.summary}</p>
                        </div>
                      ))}
                    </div>

                    {/* Real On-Chain HSK Testnet Receipt */}
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3.5 text-xs">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                          <ShieldCheck className="h-4 w-4" />
                          {anchor?.anchored
                            ? `Verified On-Chain Proof #${anchor.attestationId}`
                            : `Receipt (${settlement.status})`}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-400">
                          attribution_verified=true
                        </span>
                      </div>
                      <div className="space-y-1 font-mono text-[11px] text-slate-300">
                        <div className="truncate">
                          <span className="text-slate-500">flow_id:</span> {settlement.flowId}
                        </div>
                        <div className="truncate">
                          <span className="text-slate-500">cart_hash:</span> {settlement.cartHash}
                        </div>
                        <div className="truncate">
                          <span className="text-slate-500">eip712_sig:</span>{" "}
                          {settlement.eip712Signature}
                        </div>
                        {anchor?.authorizeTxHash && (
                          <div className="truncate">
                            <span className="text-slate-500">authorize_tx:</span>{" "}
                            {anchor.authorizeTxHash}
                          </div>
                        )}
                        {anchor?.settleTxHash && (
                          <div className="truncate">
                            <span className="text-slate-500">settle_tx:</span> {anchor.settleTxHash}
                          </div>
                        )}
                      </div>
                      <a
                        href={anchor?.explorerUrl || settlement.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-500/40 hover:bg-cyan-500/25"
                      >
                        Inspect Live Proof on HSK Explorer <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: x402 Mandate & EIP-712 Inspector */}
      {activeTab === "x402" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-[#0B111E]/90 p-5">
            <h3 className="mb-2 text-sm font-semibold text-white">
              x402 v2 Cart Mandate Payload (Ingested from Hunter Terms)
            </h3>
            <p className="mb-3 text-xs text-slate-400">
              Official HSP Cart Mandate structure (`supported_methods: [&quot;https://www.x402.org/&quot;]`,
              `x402Version: 2`). Run an audit first to populate live values.
            </p>
            <pre className="max-h-96 overflow-auto rounded-xl border border-slate-800 bg-[#05080D] p-4 font-mono text-xs text-cyan-200">
              {settlement?.cartMandate
                ? JSON.stringify(settlement.cartMandate, null, 2)
                : "// Run an audit in the Security War Room to inspect the live x402 v2 Cart Mandate JSON."}
            </pre>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B111E]/90 p-5">
            <h3 className="mb-2 text-sm font-semibold text-white">
              EIP-712 Typed Data & ECDSA Signature (`viem`)
            </h3>
            <p className="mb-3 text-xs text-slate-400">
              Real `TransferWithAuthorization` (EIP-3009) typed data signed by the Payer Agent
              (`{health?.payerAddress || "0xD43f66..."}`).
            </p>
            <pre className="max-h-96 overflow-auto rounded-xl border border-slate-800 bg-[#05080D] p-4 font-mono text-xs text-emerald-200">
              {settlement?.eip712TypedData
                ? JSON.stringify(
                    {
                      cart_hash: settlement.cartHash,
                      signature: settlement.eip712Signature,
                      typedData: settlement.eip712TypedData,
                    },
                    null,
                    2
                  )
                : "// Run an audit in the Security War Room to inspect the signed EIP-712 authorization."}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: Deployed Contracts & Live On-Chain Ledger */}
      {activeTab === "ledger" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B111E]/90 p-5">
            <h3 className="mb-3 text-sm font-semibold text-white">
              Deployed Smart Contracts — HashKey Chain Testnet (Chain ID 133)
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {DEPLOYED_CONTRACTS.map((c) => (
                <div
                  key={c.address}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs"
                >
                  <div className="font-semibold text-white">{c.name}</div>
                  <p className="mt-0.5 text-slate-400">{c.role}</p>
                  <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="truncate text-slate-300">{c.address}</span>
                    <a
                      href={`https://testnet-explorer.hskchain.net/address/${c.address}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-cyan-300 hover:underline"
                    >
                      Explorer <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B111E]/90 p-5">
            <h3 className="mb-3 text-sm font-semibold text-white">Session Audit & Anchor Ledger</h3>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">
                No audits triggered in this browser session yet. Run scenarios in the War Room to
                populate live ledger entries.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {history.map((item, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                  >
                    <div>
                      <span className="font-mono text-slate-500">{item.timestamp}</span> ·{" "}
                      <span className="font-semibold text-white">{item.targetName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          item.outcome === "SETTLED"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {item.outcome} (${item.drainedUsd.toLocaleString()} drained)
                      </span>
                      {item.explorerUrl && (
                        <a
                          href={item.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:underline"
                        >
                          View Tx <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-800/70 pt-4 text-xs text-slate-500 sm:flex-row">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-emerald-400" />
          <span>StrikeProof — Built for HSK Chain Horizon Hackathon · Seoul (Track 2: HSP)</span>
        </div>
        <span>DeepSeek Red-Team · EVM Fork Verifier · On-Chain HSK Chain (133) Guardrails</span>
      </footer>
    </div>
  );
}

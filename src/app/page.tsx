"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Cpu,
  ExternalLink,
  FileCode2,
  Flame,
  KeyRound,
  Lock,
  Power,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unlock,
  Zap,
} from "lucide-react";

interface HealthResponse {
  hsp: { liveReachable: boolean; endpoint: string; reason?: string };
  hskTestnet: { reachable: boolean; chainId: number; blockNumber: number | null };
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
    steps: HspStep[];
  } | null;
  unlockedSecret: string | null;
}

export default function StrikeProofWarRoom() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [targetId, setTargetId] = useState<"trading-vault" | "escrow-vault" | "custom">(
    "trading-vault"
  );
  const [network, setNetwork] = useState<"sepolia" | "hashkey-testnet">("sepolia");
  const [customSolidity, setCustomSolidity] = useState<string>(
    `// Paste any Solidity contract to run AI + Deterministic Static Audit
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
  const [spentTodayUsd, setSpentTodayUsd] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [result, setResult] = useState<StrikeProofResponse | null>(null);
  const [terminalTab, setTerminalTab] = useState<"logs" | "poc">("logs");

  const dailyCapUsd = 20;
  const maxPerBountyUsd = 5;
  const mandateId = "0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a";

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => {});
  }, []);

  async function executeScenario(simulateRogueFake: boolean) {
    setLoading(true);
    setActiveAction(simulateRogueFake ? "rogue" : "audit");
    try {
      const res = await fetch("/api/strikeproof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId,
          customSolidity: targetId === "custom" ? customSolidity : undefined,
          auditFocus,
          simulateRogueFake,
          network,
          mandatePolicy: {
            mandateId,
            maxPerBountyUsd,
            dailyCapUsd,
            spentTodayUsd,
            emergencyFrozen: killSwitchActive,
          },
        }),
      });
      const data = (await res.json()) as StrikeProofResponse;
      setResult(data);
      if (data.audit?.passed && data.settlement?.success) {
        setSpentTodayUsd((prev) => Number((prev + parseFloat(data.audit.bountyQuoteUsd)).toFixed(2)));
      }
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  const audit = result?.audit;
  const settlement = result?.settlement;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Status & Brand Header */}
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5 shadow-2xl backdrop-blur md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <ShieldAlert className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-white">STRIKEPROOF</h1>
                <span className="shrink-0 whitespace-nowrap rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                  HSK CHAIN HORIZON · TRACK 2 (HSP A2A)
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Autonomous AI Red-Team, Deterministic Fork PoC Verifier & Instant HSP Settlement
              </p>
            </div>
          </div>
        </div>

        {/* Live Telemetry Badges */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5">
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

          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.hsp?.liveReachable ? "bg-emerald-400 animate-pulse" : "bg-cyan-400"
              }`}
            />
            <span className="text-slate-300">
              {health?.hsp?.liveReachable ? "HSP QA MCP: LIVE" : "HSP x402 Protocol Engine"}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.aiEngine && health.aiEngine !== "DETERMINISTIC_STATIC_ENGINE"
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-slate-400"
              }`}
            />
            <span className="text-slate-300">
              AI: {health?.aiEngine || "DEEPSEEK_LIVE"}
            </span>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px] text-slate-400">
            Payer: {health?.payerAddress ? `${health.payerAddress.slice(0, 8)}...` : "0xD43f66..."}
          </div>
        </div>
      </header>

      {/* Command Deck: Target Selector + 3 Live Judge Scenarios */}
      <section className="mb-6 rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5 shadow-xl">
        <div className="mb-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
              1. Select Target Vault & Settlement Rail
            </h2>
            <p className="text-xs text-slate-500">
              Choose an HSK Chain smart contract vault or paste custom Solidity code to audit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
          </div>
        </div>

        {/* Target Cards */}
        <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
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
              VulnerableTradingVault.sol — Unauthenticated callback & zero slippage guard.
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
              VulnerableEscrowVault.sol — Missing CEI state deduction allowing replay drain.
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
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                AI + Static
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Paste any smart contract source code to test live analysis & deterministic gating.
            </p>
          </button>
        </div>

        {targetId === "custom" && (
          <div className="mb-5">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <FileCode2 className="h-3.5 w-3.5 text-cyan-400" />
              Custom Solidity Contract Source
            </label>
            <textarea
              value={customSolidity}
              onChange={(e) => setCustomSolidity(e.target.value)}
              rows={6}
              className="w-full rounded-xl border border-slate-700 bg-[#06090F] p-3 font-mono text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {/* AI Red-Team Prompt Injection / Focus Box */}
        <div className="mb-5 rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
              <BrainCircuit className="h-4 w-4 text-indigo-400" />
              AI Red-Team Hunter Directive (Injected into Live {health?.aiEngine || "AI"} Engine)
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
            placeholder="Enter custom exploit hunt directive for the AI Hunter Agent..."
            className="w-full rounded-lg border border-slate-700/80 bg-[#06090F] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => executeScenario(false)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Zap className="h-4 w-4" />
            {loading && activeAction === "audit"
              ? "Running Fork Exploit & HSP Settlement..."
              : "Run Live Whitehat Audit & HSP Settle"}
          </button>

          <button
            onClick={() => executeScenario(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
          >
            <AlertTriangle className="h-4 w-4" />
            Simulate Rogue / Fake Bug (Test Guardrail)
          </button>

          <button
            onClick={() => setKillSwitchActive((v) => !v)}
            className={`ml-auto inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              killSwitchActive
                ? "border-red-500 bg-red-500/20 text-red-200 shadow-lg shadow-red-500/20"
                : "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
            }`}
          >
            <Power className="h-4 w-4" />
            {killSwitchActive
              ? "KILL-SWITCH ACTIVE (Click to Unfreeze)"
              : "Trigger Owner Emergency Kill-Switch"}
          </button>
        </div>
      </section>

      {/* Guardrail Policy Telemetry Strip */}
      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/80 p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Mandate Status (On-Chain)
          </div>
          <div className="mt-1 flex items-center gap-2 text-base font-bold">
            {killSwitchActive ? (
              <span className="text-red-400">FROZEN (Kill-Switch)</span>
            ) : (
              <span className="text-emerald-400">ACTIVE & ARMED</span>
            )}
          </div>
          <div className="mt-1 truncate font-mono text-[11px] text-slate-500">{mandateId}</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/80 p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Per-Bounty Cap Guardrail
          </div>
          <div className="mt-1 text-base font-bold text-white">${maxPerBountyUsd.toFixed(2)} USDC</div>
          <div className="mt-1 text-[11px] text-slate-500">Enforced in BountyMandateRegistry.sol</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/80 p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            24h Rolling Spend Cap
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

        <div className="rounded-xl border border-slate-800/80 bg-[#0B111E]/80 p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Auto-Shield Vault Defense
          </div>
          <div className="mt-1 text-base font-bold text-white">
            {audit?.forkMetrics.autoShieldTriggered ? (
              <span className="text-emerald-400">PAUSED & PROTECTED</span>
            ) : (
              <span className="text-slate-300">STANDBY MONITORING</span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Pauses target vault immediately upon proven exploit
          </div>
        </div>
      </section>

      {/* Main 2-Column War Room Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Fork Drain Visualizer + Deterministic Verifier Terminal + Encrypted PoC */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Fork Attack vs Production Auto-Shield Card */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-rose-400" />
                <h3 className="text-sm font-semibold text-white">
                  Deterministic Fork Exploit Simulation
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
                Click <strong className="text-emerald-400">Run Live Whitehat Audit</strong> above to
                watch the Hunter Agent probe the contract, prove the drain on a fork, auto-shield
                the vault, and settle via HSP.
              </div>
            ) : (
              <div className="space-y-4">
                {audit.blockedReason && (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200">
                    <strong>Guardrail Enforcement:</strong> {audit.blockedReason}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[11px] text-slate-400">Fork Vault Before</div>
                    <div className="mt-1 font-mono text-lg font-bold text-white">
                      ${audit.forkMetrics.vaultBalanceBeforeUsd.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[11px] text-slate-400">Fork Vault After Exploit</div>
                    <div
                      className={`mt-1 font-mono text-lg font-bold ${
                        audit.passed ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      ${audit.forkMetrics.vaultBalanceAfterUsd.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[11px] text-slate-400">Proven Drain / Gas</div>
                    <div className="mt-1 font-mono text-lg font-bold text-cyan-300">
                      ${audit.forkMetrics.drainedUsd.toLocaleString()}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {audit.forkMetrics.gasUsed.toLocaleString()} gas ·{" "}
                      {audit.forkMetrics.executionTimeMs}ms
                    </div>
                  </div>
                </div>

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

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-semibold text-slate-200">Deterministic Finding & Hashes</span>
                  </div>
                  <p className="text-slate-300">{audit.vulnerabilityTitle}</p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 border-t border-slate-800/80 pt-2 font-mono text-[11px] text-slate-400">
                    <div className="truncate">
                      <span className="text-slate-500">pocHash:</span> {audit.pocHash}
                    </div>
                    <div className="truncate">
                      <span className="text-slate-500">traceHash:</span> {audit.traceHash}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Verifier Terminal & PoC Code */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">
                  Deterministic Fork Verifier Output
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

            <div className="max-h-64 overflow-auto rounded-xl border border-slate-800 bg-[#05080D] p-3.5 font-mono text-xs leading-relaxed">
              {!audit ? (
                <span className="text-slate-500">
                  // Waiting for audit execution... Hardhat/Foundry fork traces will appear here.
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

          {/* Commit-Reveal Encrypted PoC & Fix Vault */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {result?.unlockedSecret ? (
                  <Unlock className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-4 w-4 text-amber-400" />
                )}
                <h3 className="text-sm font-semibold text-white">
                  Commit-Reveal Encrypted PoC & Patch Delivery
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-400">AES-256-GCM</span>
            </div>

            {!audit ? (
              <p className="text-xs text-slate-500">
                Hunter encrypts exploit + remediation patch before verification. Decryption key is
                released to Protocol Owner ONLY after HSP payment finality.
              </p>
            ) : result?.unlockedSecret ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>
                    HSP attribution verified! Decryption key released to Protocol Owner.
                  </span>
                </div>
                <pre className="max-h-48 overflow-auto rounded-xl border border-emerald-500/30 bg-[#05080D] p-3 font-mono text-xs text-emerald-200">
                  {audit.remediationPatch}
                </pre>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 font-mono text-[11px] text-amber-200">
                <div>STATUS: LOCKED (Awaiting Verified Exploit & HSP Settlement)</div>
                {audit.encryptedBundle.cipherHex && (
                  <div className="mt-1 truncate text-slate-400">
                    Ciphertext: 0x{audit.encryptedBundle.cipherHex.slice(0, 64)}...
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Official 8-Tool HSP Agentic Payment Pipeline */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">
                  Official HSP 8-Tool Settlement Pipeline
                </h3>
              </div>
              {settlement && (
                <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 ring-1 ring-cyan-500/30">
                  {settlement.mode}
                </span>
              )}
            </div>

            {!settlement ? (
              <div className="space-y-2.5">
                {[
                  "1. get_chain_config (EIP-3009 / Permit2)",
                  "2. create_order (x402 v2 Cart Mandate)",
                  "3. estimate_fee (gas_fee_advanced)",
                  "4. prepare_payment (5-min quote + cart_hash)",
                  "5. EIP-712 TransferWithAuthorization Sign",
                  "6. finalize_payment (ES256K JWT Mandate)",
                  "7. submit_payment (HSP Gateway)",
                  "8. query_payment (attribution_verified)",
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
                <div className="space-y-2">
                  {settlement.steps.map((s) => (
                    <div
                      key={s.step}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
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

                {/* Settlement Receipt Summary */}
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                      <ShieldCheck className="h-4 w-4" />
                      Settlement Receipt ({settlement.status})
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400">
                      attribution_verified={String(settlement.attributionVerified)}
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
                    <div className="truncate">
                      <span className="text-slate-500">tx_signature:</span>{" "}
                      {settlement.txSignature}
                    </div>
                  </div>
                  <a
                    href={settlement.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    Inspect on Explorer <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Architecture Quick Card */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#0B111E]/90 p-5 text-xs">
            <div className="mb-2 flex items-center gap-2 font-semibold text-white">
              <Code2 className="h-4 w-4 text-emerald-400" />
              On-Chain Contracts & HSK Chain Specs
            </div>
            <ul className="space-y-1.5 text-slate-400">
              <li className="flex items-center justify-between">
                <span>HSKChain Testnet</span>
                <span className="font-mono text-slate-300">Chain ID 133</span>
              </li>
              <li className="flex items-center justify-between">
                <span>HSKChain Mainnet</span>
                <span className="font-mono text-slate-300">Chain ID 177</span>
              </li>
              <li className="flex items-center justify-between">
                <span>Payment Protocol</span>
                <span className="font-mono text-slate-300">x402 v2 · EIP-3009 / Permit2</span>
              </li>
              <li className="flex items-center justify-between">
                <span>On-Chain Guardrails</span>
                <span className="font-mono text-slate-300">BountyMandateRegistry.sol</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-800/70 pt-4 text-xs text-slate-500 sm:flex-row">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-emerald-400" />
          <span>StrikeProof — Built for HSK Chain Horizon Hackathon · Seoul (Track 2: HSP)</span>
        </div>
        <span>Zero-Trust PoC Verification · Non-Custodial Guardrails · Open Source (MIT)</span>
      </footer>
    </div>
  );
}

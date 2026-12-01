# 🏆 StrikeProof — 1st-Prize Masterplan (HSK Chain Horizon Hackathon · Seoul)

> **Target Track:** Track 2 — *Agent Payments & A2A Settlement (HSP: HashKey Settlement Platform)* (6,000 USDT Pool | 1st Prize: 3,000 USDT)
> **Submission Deadline:** **December 3, 2026 @ 13:00 KST (09:00 AM PKT / UTC+5)** — *Hard automatic close!*
> **Demo Day:** December 5, 2026 (Seoul / Remote Online) | **Winners Announced:** December 6, 2026

---

## 1. Competitive Intelligence: Why 95% of Existing 146 BUIDLs Will Lose (and Why StrikeProof Wins 1st Place)

After inspecting **all 146 submitted BUIDLs** on `dorahacks.io/hackathon/hskchainseoul/build`:
- **Track 1 (~85+ BUIDLs)** is massively overcrowded with near-identical clones: *"AI trading agent on HSKSwap + Solidity RiskVault enforcing limits + NL chat UI"* (`Cosign`, `QUORUM`, `Firebreak`, `Sentinel`, `Aegis`, `Leash`, etc.).
- **Track 2 (~55+ BUIDLs)** consists mostly of generic `Agent A pays Agent B` demos (`MandatePay`, `AgentSettle`, `SettleSafe`, `MandateRail`, `Countersign`, `VeriSettle`) with simple USDC transfers or basic API paywalls.
- **What ZERO out of 146 BUIDLs have built:**
  **An Autonomous Red-Team AI Bug Bounty & Mathematical Exploit-Proof Settlement Protocol** using **Foundry fork verification + Commit-Reveal Encryption + Live Vault Auto-Pause + Official HSP 8-Tool MCP Settlement**.

### The Unbeatable Demo Day Hook (Stuns Both Judges & Non-Technical Viewers)
> *"85 teams in this hackathon built AI Trading Vaults. One single smart contract bug can drain them in 1 block. **StrikeProof** turns autonomous AI Whitehat Agents into an on-chain immune system: Hunter Agents audit contracts on HSK Chain, prove real exploits mathematically inside an isolated Foundry chain fork, auto-shield the vulnerable vault, and get paid automatically via **HashKey Settlement Platform (HSP)** — with zero human trust and zero false payouts."*

---

## 2. Core Architecture: How StrikeProof Works End-to-End

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. PROTOCOL OWNER (Buyer Agent)                                            │
│    • Registers Target Vault Contract + Max Bounty Budget on HSK Chain      │
│    • Sets Programmable Guardrails (Cap/Bug, Daily Cap, Scope, Kill-Switch) │
│    • Signs HSP x402 v2 / EIP-712 Cart Mandate (Quote locked via HSP MCP)   │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ 2. WHITEHAT HUNTER AGENT (Seller / Security Agent)                         │
│    • Scans Target Vault Solidity / ABI via AI Static + Dynamic Analysis    │
│    • Generates real Foundry Exploit Test (`ExploitPoC.t.sol`)              │
│    • Submits Payment Terms (Severity Quote) + Encrypted PoC + `pocHash`    │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ 3. DETERMINISTIC FORK VERIFIER (Zero-Trust Gatekeeper — NO LLM Guesswork!) │
│    • Spins up isolated HSK Chain / EVM Fork (Anvil + `forge test`)         │
│    • Executes `ExploitPoC.t.sol` deterministically                         │
│    • Checks mathematical invariant: `vaultBalanceAfter < vaultBalanceBefore`│
│    • PASS → Anchors `keccak256(PoC + Trace + Verdict)` on HSK Chain        │
│    • FAIL → Rejects claim immediately (0 USDC released — Rogue Agent blocked)│
└───────────────────────────────────┬────────────────────────────────────────┘
                                    ▼ (Only if PASS + Kill-Switch Inactive)
┌────────────────────────────────────────────────────────────────────────────┐
│ 4. OFFICIAL HSP AGENTIC PAYMENT SETTLEMENT + AUTO-SHIELD                   │
│    • Runs 8-Tool HSP MCP Flow (`https://mcp-qa.hashkeymerchant.com/`):     │
│      `get_chain_config` → `create_order` → `prepare_payment` → EIP-712 Sign│
│      → `finalize_payment` → `submit_payment` → poll `query_payment`        │
│    • Verifies `attribution_verified === true` & `payment-safe/finalized`   │
│    • Releases Decryption Key to Protocol Owner + Triggers Vault Safe-Pause │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Why Judges + Regular People Will Be Blown Away (3 Killer Live Demo Moments)

In the **Live Security War Room UI**, judges and viewers watch 3 live scenarios happen in under 2 minutes:

1. **Scenario A — Live Autonomous Hack & Instant HSP Payout (The "Whoa!" Moment):**
   - A live HSK Trading Vault holds **`$100,000`** on screen.
   - Click **"Launch Whitehat Hunter"**.
   - The AI Hunter inspects the contract, discovers a real vulnerability (e.g., *Arbitrary Slippage / Reentrancy Drain* or *Mandate Signature Replay*), and runs a live `forge test` on the fork.
   - On screen, the **Fork Balance Ticker drops `$100,000 → $0`** (*"EXPLOIT MATHEMATICALLY PROVEN in 1.4s"*).
   - **Auto-Shield** triggers on the live vault contract (`PAUSED — Funds Safe!`), **HSP Gateway** settles the bounty on-chain with verifiable `tx_signature`, and the **encrypted PoC + fix patch unlocks** for the owner!

2. **Scenario B — Rogue / Hallucinating AI Agent Attack (Guardrail Proof):**
   - Click **"Simulate Fake / Hallucinated Exploit"** (a malicious agent tries to claim `$50` using a bogus AI bug report).
   - The Deterministic Verifier runs `forge test` → **FAILS** (`Vault funds untouched`).
   - System **blocks HSP `finalize_payment` / `submit_payment`** completely (`$0.00 Paid — Guardrail Blocked Fraudulent Claim`).

3. **Scenario C — Owner Emergency Kill-Switch & Mandate Scope Enforcement:**
   - Owner clicks **"Emergency Kill-Switch"** → `BountyMandateRegistry.sol` on HSK Chain Testnet (Chain ID `133`) instantly freezes the mandate on-chain. Any subsequent settlement attempt automatically reverts!

---

## 4. Official Technical Alignment (Maximum Bonus Points Checklist)

Every single official hackathon specification is directly integrated:

| Official Requirement / Bonus Point | StrikeProof Implementation |
| :--- | :--- |
| **HSP Agentic Payment MCP** | Connects via Streamable HTTP to `https://mcp-qa.hashkeymerchant.com/` and executes all 8 MCP tools: `get_chain_config`, `create_order`, `get_order`, `prepare_payment`, `finalize_payment`, `estimate_fee`, `submit_payment`, `query_payment`. |
| **x402 v2 + EIP-3009 / Permit2** | `create_order` uses `supported_methods: ["https://www.x402.org/"]`, `data.x402Version: 2`, signs EIP-712 `TransferWithAuthorization` (EIP-3009 for USDC) or `PermitTransferFrom` (Permit2 for USDT/HSK). |
| **Attribution & Finality Verification** | Polls `query_payment` every 15s with `expected_merchant_name`, verifies `attribution_verified === true`, handles `payment-timeout` recovery without duplicate orders, and stops cleanly on `payment-safe` / `payment-finalized`. |
| **HSK Chain Deployment** | Smart contracts deployed & verified on **HSKChain Testnet (Chain ID `133`, RPC `https://testnet.hsk.xyz`)** with Mainnet-ready scripts for **HSKChain Mainnet (Chain ID `177`, RPC `https://mainnet.hsk.xyz`)**. *(Per Q25/Q30, running HSP on QA Testnet + smart contracts on HSK Testnet/Mainnet is explicitly approved.)* |
| **Supported Testnet Tokens** | Circle Test USDC on Sepolia (`0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`) and/or HSKChain Testnet USDC (`0x8FE3cB719Ee4410E236Cd6b72ab1fCDC06eF53c6`) / USDT (`0x372325443233fEbaC1F6998aC750276468c83CC6`), matching `get_chain_config`. |
| **OKX Agentic Wallet / EVM Signer** | Supports `OKX Agentic Wallet` (`@okxweb3/onchainos-installer`) or standard `viem` private-key/wallet EIP-712 signing. |
| **Programmable Guardrails + Kill-Switch + Execution Memory Hash** | Enforced both in `BountyMandateRegistry.sol` (`maxPerBounty`, `dailyCap`, `targetScope`, `emergencyFreeze()`) and off-chain verifier gate (`keccak256` of PoC + `forge test` trace + verdict anchored on-chain). |

---

## 5. Repository & Tech Stack Architecture

Keep the codebase clean, modular, and open-source friendly so it also serves as a real post-hackathon GitHub product:

```text
strikeproof/
├── contracts/                      # Foundry (Solidity ^0.8.24)
│   ├── src/
│   │   ├── BountyMandateRegistry.sol   # On-chain guardrails, kill-switch, PoC attestation log
│   │   └── targets/
│   │       ├── VulnerableTradingVault.sol   # Realistic HSKSwap-style vault (slippage/drain bug)
│   │       └── VulnerableEscrowVault.sol    # Reentrancy / signature-replay bug target
│   └── test/
│       └── ExploitTemplates.t.sol      # Real deterministic PoC exploit tests
├── backend/                        # Node.js + TypeScript (Express / Fastify)
│   ├── src/
│   │   ├── agent/
│   │   │   └── hunterAgent.ts          # AI static/dynamic analyzer + Foundry PoC generator
│   │   ├── verifier/
│   │   │   ├── forkRunner.ts           # Spawns `forge test`, parses balance delta & trace
│   │   │   └── cryptoVault.ts          # AES-256-GCM Commit-Reveal encryption + keccak256 hash
│   │   ├── hsp/
│   │   │   ├── mcpClient.ts            # Streamable HTTP client for mcp-qa.hashkeymerchant.com
│   │   │   ├── signer.ts               # EIP-712 (EIP-3009 / Permit2) signer
│   │   │   └── paymentFlow.ts          # Full 8-tool order -> finalize -> submit -> poll engine
│   │   └── chain/
│   │       └── hskRegistry.ts          # viem client for HSK Testnet (133) / Mainnet (177)
├── frontend/                       # Next.js 15 + Tailwind + Framer Motion + Lucide
│   └── src/app/
│       ├── page.tsx                    # Live Security War Room Dashboard
│       └── components/
│           ├── WarRoomVisualizer.tsx   # Live Red-Agent vs Vault Balance Ticker & Auto-Shield
│           ├── ForgeTerminal.tsx       # Streaming `forge test` output & Exploit Proof diff
│           ├── HspPipelineTracker.tsx  # Live 8-step HSP MCP & tx_signature tracker
│           └── GuardrailPanel.tsx      # Caps, Rogue Test Simulator & Emergency Kill-Switch
└── README.md                       # Architecture diagram, live video, explorer links, quickstart
```

---

## 6. Critical Day-1 Prerequisites (DO THIS IMMEDIATELY!)

> [!CAUTION]
> **Blocker #1 — HSP QA IP Allowlisting (Must do TONIGHT):**
> The HSP QA MCP server (`https://mcp-qa.hashkeymerchant.com/`) requires your server/local machine's **public outbound IP** to be allowlisted first!
> 1. Check your public IP (`curl https://api.ipify.org`).
> 2. Message HSP Operations immediately on Telegram **`@w3frances`** or email **`dingyunpeng@hashkey.com`** (and join Telegram group `https://t.me/+o8jNDBE_cf44NWFl`) with your Team Name, `merchant_name`, and Public IP.
> 3. Also test `GET https://mcp-qa.hashkeymerchant.com/health` → expect `{"status":"ok"}` once allowlisted.

> [!IMPORTANT]
> **Blocker #2 — Faucets & Gas:**
> - **HSKChain Testnet Gas (Chain ID 133):** `https://faucet.hsk.xyz/`
> - **Circle Test USDC (Sepolia):** `https://faucet.circle.com/`
> - **Sepolia ETH Gas:** `https://faucet.quicknode.com/ethereum/sepolia`
> - **Crucial Tip:** Build a **clean fallback/mock mode toggle** ONLY for local dev while waiting for IP allowlisting, so zero hours are wasted — then flip to live `mcp-qa.hashkeymerchant.com` as soon as IP is approved!

---

## 7. Hour-by-Hour 35-Hour Sprint Plan (To Beat the Dec 3, 09:00 AM PKT Deadline)

- **Tonight (Dec 1, 21:30 – 01:30 PKT) — Setup & Smart Contracts:**
  - Send IP allowlist request + claim faucet tokens.
  - Initialize Foundry + write & test `BountyMandateRegistry.sol` and 2 realistic `VulnerableVault` targets.
  - Deploy contracts to **HSKChain Testnet (133)** and verify on `https://testnet-explorer.hskchain.net`.

- **Tomorrow Morning / Afternoon (Dec 2, 09:00 – 17:00 PKT) — Verifier Engine & HSP MCP Integration:**
  - Build `forkRunner.ts` (executes `forge test` programmatically, extracts before/after vault balance, gas, and `keccak256` trace hash).
  - Build `hunterAgent.ts` (reads contract Solidity/ABI, produces `ExploitPoC.t.sol` + severity quote + encrypted payload).
  - Connect full **8-tool HSP MCP pipeline** (`get_chain_config` → `create_order` → `prepare_payment` → EIP-712 sign → `finalize_payment` → `submit_payment` → `query_payment` polling) with `attribution_verified === true` check.

- **Tomorrow Evening (Dec 2, 17:00 – 01:00 PKT) — War Room Frontend:**
  - Build a slick, high-contrast **Dark-Mode Security War Room UI** with:
    - Live **Vault `$100,000 → $0` Fork Drain Simulation** & **Auto-Shield Status**.
    - Live **Streaming `forge test` Terminal** + **Encrypted PoC Unlock** upon HSP settlement.
    - **8-Step HSP Payment Pipeline Tracker** showing `flow_id`, `cart_hash`, `tx_signature`, and Blockscout Explorer links.
    - **1-Click "Simulate Fake PoC (Blocked)"** and **1-Click "Emergency Kill-Switch"** buttons.

- **Final Night / Morning (Dec 3, 01:00 – 07:00 PKT) — Polish, Video & Early Submission:**
  - End-to-end live run on Testnet (capture real transaction hashes!).
  - Record a **crisp 2.5-minute Demo Video** (Hook → Live Exploit + HSP Payout → Fake Exploit Blocked → Kill-Switch → Explorer Proof).
  - Write a clear `README.md` with architecture diagram, deployed contract addresses, and quickstart.
  - **Submit on DoraHacks by 07:00 AM PKT** (2 full hours before the **09:00 AM PKT / 13:00 KST** hard close!).

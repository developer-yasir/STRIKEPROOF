# ⚡ StrikeProof

**Autonomous AI Red-Team, Deterministic EVM Fork Exploit Verifier, Auto-Shield Circuit Breaker & HSP x402 A2A Bug-Bounty Settlement Protocol**

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](./LICENSE)
[![Network: HashKey Chain Testnet 133](https://img.shields.io/badge/HashKey%20Chain-Testnet%20133%20%7C%20Mainnet%20177-06b6d4.svg)](https://testnet-explorer.hskchain.net)
[![Protocol: HSP x402 v2](https://img.shields.io/badge/HSP%20Protocol-x402%20v2%20%7C%20EIP--3009-indigo.svg)](https://www.x402.org/)
[![Smart Contracts: Hardhat 3/3 Passing](https://img.shields.io/badge/Solidity%20Tests-3%2F3%20Passing-10b981.svg)](./contracts/test/StrikeProofExploit.test.ts)

> Built for **HSK Chain Horizon Hackathon · Seoul** — *Track 2: Agent Payments & A2A Settlement (HSP: HashKey Settlement Platform)*
>
> 🌐 **Live GitHub Pages Demo:** [https://developer-yasir.github.io/STRIKEPROOF/](https://developer-yasir.github.io/STRIKEPROOF/)

---

## 🎯 Why StrikeProof?

Autonomous AI trading vaults and DeFi protocols on HashKey Chain manage real capital, where a single smart contract vulnerability can drain an entire vault in one block. At the same time, naive AI audit bots hallucinate false positives and cannot be trusted with automatic payouts.

**StrikeProof** turns AI Whitehat Hunters into a **zero-trust, on-chain immune system**:
1. **Zero-Trust Mathematical Proof (No Hallucinated Payouts):** Every exploit claim is verified deterministically against an isolated EVM fork (`vaultBalanceAfter < vaultBalanceBefore`). Fake or non-exploitable reports automatically revert with `InvalidZeroProof()` and **$0.00 is released**.
2. **Commit-Reveal Encrypted PoC & Remediation Delivery:** Hunter Agents encrypt the exploit PoC and remediation patch (`AES-256-GCM`) prior to verification. The decryption key unlocks for the Protocol Owner **only** after verified HSP settlement & attribution confirmation.
3. **Live Auto-Shield Circuit Breaker:** Once an exploit is proven, `emergencyPauseByProof(pocHash)` immediately pauses the vulnerable vault on-chain before malicious actors can strike.
4. **Full 8-Tool HSP Agentic Payment Flow (`x402 v2` + `EIP-3009`):** Payment Agents ingest Hunter Payment Terms, enforce programmable per-bounty caps, rolling 24-hour spend caps, and an Owner Emergency Kill-Switch in `BountyMandateRegistry.sol`, sign real `viem` EIP-712 authorizations, and anchor `pocHash` + `traceHash` + HSP `flowId` on **HashKey Chain Testnet (Chain ID 133)**.

---

## 📸 Live Application Screenshots

### 1. Institutional 4-Agent Command Center & Deployed HSK Contracts
![StrikeProof Institutional Command Center and Deployed Contracts](./docs/screenshots/01-command-center-contracts.jpg)

### 2. Live DeepSeek AI Diagnosis + Deterministic Fork Exploit (`$50,000 → $0`) + Auto-Shield
![Live Fork Exploit Proof and DeepSeek AI Diagnosis](./docs/screenshots/02-live-fork-exploit-deepseek.jpg)

### 3. Execution Trace, Decrypted Remediation Patch & Verified On-Chain HSK Proof
![Deterministic Verifier Trace, Decrypted Patch, and On-Chain HSK Proof](./docs/screenshots/03-verifier-patch-hsk-proof.jpg)

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    Owner["Protocol Owner (Buyer Agent)"] -->|"1. Register Target, Caps & Kill-Switch"| Registry["BountyMandateRegistry.sol (HSK Chain 133)"]
    Hunter["Agent 01: Red-Team AI Hunter (DeepSeek / Multi-LLM)"] -->|"2. Payment Terms + AES-256-GCM Encrypted PoC"| Verifier["Agent 02: Deterministic Fork Verifier"]
    Verifier -->|"3. Execute Exploit on Fork (TVL Before vs After)"| Gate{"Drained > 0 & Mandate Active?"}
    Gate -->|"FAIL (Fake PoC / Frozen)"| Block["REJECTED: InvalidZeroProof() · $0.00 Paid"]
    Gate -->|"PASS (Exploit Proven)"| PaymentAgent["Agent 03: HSP Payment Agent (x402 v2 + EIP-3009)"]
    PaymentAgent -->|"4. Sign EIP-712 & Run 8-Tool HSP Flow"| Anchor["Agent 04: Auto-Shield & HSK Chain Anchor"]
    Anchor -->|"5. emergencyPauseByProof() + markSettled()"| Reveal["6. Release Decryption Key & Patch to Owner"]
```

---

## 🔄 End-to-End Protocol Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Owner as Protocol Owner
    participant Hunter as AI Hunter Agent
    participant Fork as Fork Verifier (EVM)
    participant Registry as BountyMandateRegistry (HSK 133)
    participant HSP as HSP Gateway (MCP / x402 v2)

    Owner->>Registry: registerMandate(target, maxPerBounty, dailyCap)
    Hunter->>Hunter: Scan Solidity via DeepSeek + Encrypt PoC (AES-256-GCM)
    Hunter->>Fork: Submit Payment Terms ($1.00 USD) + pocHash + Encrypted PoC
    Fork->>Fork: Run PoC on isolated fork (TVL $100,000 -> $0)
    Fork->>Registry: recordProofAndAuthorize(mandateId, pocHash, traceHash, drained)
    Registry-->>Fork: Emit ProofVerifiedAndAuthorized(attestationId)
    Fork->>HSP: get_chain_config -> create_order -> estimate_fee -> prepare_payment
    Owner->>HSP: Sign EIP-712 TransferWithAuthorization (EIP-3009)
    HSP->>HSP: finalize_payment -> submit_payment -> query_payment (attribution_verified=true)
    Fork->>Registry: markSettled(attestationId, flowId, txRef)
    Fork-->>Owner: Trigger Vault Auto-Shield Pause + Unlock Decryption Key & Patch
```

---

## 🌐 Deployed Smart Contracts (HashKey Chain Testnet — Chain ID `133`)

| Contract | Role | Address | Explorer |
| :--- | :--- | :--- | :--- |
| **BountyMandateRegistry** | On-chain caps, kill-switch & `keccak256` PoC/trace anchor | `0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80` | [View Contract](https://testnet-explorer.hskchain.net/address/0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80) |
| **VulnerableTradingVault** | Target #1 (`$100k` mUSDC) — Callback & slippage demo | `0x6786c494f50689aDaa75318884258718Df8Bda7f` | [View Contract](https://testnet-explorer.hskchain.net/address/0x6786c494f50689aDaa75318884258718Df8Bda7f) |
| **VulnerableEscrowVault** | Target #2 (`$50k` mUSDC) — CEI replay demo | `0x57cBda7a45fD725dDfc04f44c8262327f23d7638` | [View Contract](https://testnet-explorer.hskchain.net/address/0x57cBda7a45fD725dDfc04f44c8262327f23d7638) |
| **MockUSDC (6 dec)** | Testnet vault liquidity & demo settlement token | `0x6c4503C08a035cf1A1335666a18D70Fc63B8D0B2` | [View Contract](https://testnet-explorer.hskchain.net/address/0x6c4503C08a035cf1A1335666a18D70Fc63B8D0B2) |

* **Registered On-Chain `mandateId`:** `0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a`
* **Verified On-Chain Proof & Settlement Anchor Tx (HSK Chain 133):** [View on HSK Testnet Explorer](https://testnet-explorer.hskchain.net/tx/0x52609cc2232fede2934efed2afd303afb7e226df8b788e6637411cca9cca135a)
* **Live HSP QA MCP Settlement Proof (`LIVE_HSP_MCP` · Ethereum Sepolia):**
  * **Gateway Endpoint:** `https://mcp-qa.hashkeymerchant.com/` (`attribution_verified: true`, `merchant_name: "strikeproof"`)
  * **Flow ID:** `a7cd85ba-0135-4fac-af42-bd073b255d42` (`payment_request_id: sp-1796270951537-3e18f4`)
  * **Settled Asset & Protocol:** `1.000201 USDC` (`0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`) via `EIP-3009` (`TransferWithAuthorization`)
  * **Ethereum Sepolia Settlement Tx:** [`0xf7db3668e1394d3b8bea5199c5c9e4808e4e4861b926ace1cc884c5f0e272e6e`](https://sepolia.etherscan.io/tx/0xf7db3668e1394d3b8bea5199c5c9e4808e4e4861b926ace1cc884c5f0e272e6e)
  * **Paired HSK Chain Testnet Anchor Tx (Attestation #4):** [`0xaaf7d1d97708eda93bcf79e5c8d5f1088d584d5a9b2cf61e83c27bd9ebf13d50`](https://testnet-explorer.hskchain.net/tx/0xaaf7d1d97708eda93bcf79e5c8d5f1088d584d5a9b2cf61e83c27bd9ebf13d50)

---

## 📂 Repository Structure

```text
strikeproof-hsp/
├── contracts/                          # Solidity ^0.8.24 + Hardhat Test & Deploy Suite
│   ├── contracts/
│   │   ├── BountyMandateRegistry.sol   # Spend caps, kill-switch, PoC/trace anchoring
│   │   ├── MockUSDC.sol                # 6-decimal ERC-20 test token
│   │   └── targets/
│   │       ├── VulnerableTradingVault.sol
│   │       └── VulnerableEscrowVault.sol
│   ├── scripts/deploy.ts               # HSK Testnet (133) / Mainnet (177) / Sepolia deploy
│   └── test/StrikeProofExploit.test.ts # 3 deterministic exploit & guardrail test scenarios
├── docs/screenshots/                   # UI screenshots embedded in README
├── src/
│   ├── app/
│   │   ├── page.tsx                    # 4-Agent Institutional War Room, x402 & Ledger tabs
│   │   └── api/
│   │       ├── health/route.ts         # Live HSK Testnet RPC, Mandate state & AI telemetry
│   │       ├── killswitch/route.ts     # On-chain triggerKillSwitch / unfreezeMandate
│   │       └── strikeproof/route.ts    # AI Audit -> Fork Verify -> HSP -> Chain 133 Anchor
│   └── lib/
│       ├── chain/hskOnChain.ts         # viem HSK Testnet (133) contract reader & writer
│       ├── hsp/                        # 8-Tool HSP MCP Client + EIP-712 Signer + x402 Flow
│       └── verifier/                   # AES-256-GCM Commit-Reveal + DeepSeek/Static Hunter
├── .env.example                        # Safe environment template (secrets never committed)
├── LICENSE                             # MIT License
└── SECURITY.md                         # Secret hygiene & disclosure policy
```

---

## 🚀 Quickstart

### 1. Run Smart Contract Tests (Hardhat)
```bash
cd contracts
npm install
npx hardhat test
```
Expected output: **3 passing** (`VulnerableTradingVault` 100k→0 drain + Auto-Shield, `VulnerableEscrowVault` 50k→0 replay drain, and `InvalidZeroProof` / `ExceedsPerBountyCap` / `MandateEmergencyFrozen` guardrail enforcement).

### 2. Run the Full-Stack Command Center Locally
```bash
npm install
cp .env.example .env.local
# Populate .env.local with your testnet key & optional AI key (never commit .env.local!)
npm run dev
```
Open `http://localhost:3000`.

### 3. Deploy to Vercel (1-Click)
1. Import this repository in **Vercel** (`Framework: Next.js`, `Root Directory: ./`).
2. Add your secrets privately in **Vercel → Project Settings → Environment Variables**:
   - `HSP_MCP_URL` = `https://mcp-qa.hashkeymerchant.com/`
   - `HSP_MERCHANT_NAME` = `strikeproof`
   - `PAYER_PRIVATE_KEY` = *(dedicated testnet-only key)*
   - `HUNTER_PAYOUT_ADDRESS` = *(recipient testnet address)*
   - `DEEPSEEK_API_KEY` *(or `GEMINI_API_KEY` / `OPENAI_API_KEY`)*
3. Click **Deploy**.

---

## 🔒 Security & Secret Management
All sensitive environment files (`.env`, `.env.local`, `contracts/.env`) are **strictly excluded via `.gitignore`** and are never committed to GitHub. See [SECURITY.md](./SECURITY.md) for best practices.

---

## 🌐 HashKey Chain Network Reference

| Network | Chain ID | RPC Endpoint | Block Explorer |
| :--- |---:|---|---|
| **HSKChain Testnet** | `133` | `https://testnet.hsk.xyz` | [testnet-explorer.hskchain.net](https://testnet-explorer.hskchain.net) |
| **HSKChain Mainnet** | `177` | `https://mainnet.hsk.xyz` | [hsk.blockscout.com](https://hsk.blockscout.com) |
| **Ethereum Sepolia** | `11155111` | `https://rpc.sepolia.org` | [sepolia.etherscan.io](https://sepolia.etherscan.io) |

---

## 📜 License

Released under the [MIT License](./LICENSE).

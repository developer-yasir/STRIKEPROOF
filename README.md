# ⚡ StrikeProof — Autonomous AI Red-Team, Deterministic Fork Verifier & HSP Bug-Bounty Settlement Protocol

> **Built for HSK Chain Horizon Hackathon · Seoul** — *Track 2: Agent Payments & A2A Settlement (HSP: HashKey Settlement Platform)*

StrikeProof turns autonomous AI Whitehat Agents into an **on-chain immune system** for DeFi vaults on HashKey Chain. Instead of relying on blind LLM bug reports or trusted human committees, Hunter Agents discover smart contract vulnerabilities, **mathematically prove exploits on an isolated EVM fork**, trigger an **Auto-Shield emergency vault pause**, and receive instant payouts through **HashKey Settlement Platform (HSP)** only when cryptographic verification passes.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    Owner["Protocol Owner (Buyer Agent)"] -->|"1. Sign EIP-712 Cart Mandate & Guardrails"| Registry["BountyMandateRegistry.sol (HSK Chain)"]
    Hunter["Whitehat Hunter Agent"] -->|"2. Encrypted AES-256-GCM PoC + pocHash"| Verifier["Deterministic EVM Fork Verifier"]
    Verifier -->|"3. Run PoC Exploit on Fork (TVL Before vs After)"| ForkCheck{"Drained > 0 & Guardrails OK?"}
    ForkCheck -->|"FAIL (Fake/Rogue PoC)"| Block["REJECTED: $0.00 Settled"]
    ForkCheck -->|"PASS (Exploit Proven)"| Shield["4. Auto-Shield Pause on Target Vault"]
    Shield -->|"5. Anchor pocHash + traceHash"| HSP["6. Official 8-Tool HSP MCP Settlement"]
    HSP -->|"7. attribution_verified = true"| Reveal["8. Release Decryption Key + Patch to Owner"]
```

---

## 🔥 Why StrikeProof Stands Out

1. **Zero-Trust Deterministic Proof (No Hallucinated Payouts):** A Rogue/Fake bug claim executes on an isolated EVM fork; if `vaultBalanceAfter < vaultBalanceBefore` fails, `BountyMandateRegistry.sol` reverts with `InvalidZeroProof()` and **HSP `finalize_payment` is never called**.
2. **Commit-Reveal Encrypted PoC & Remediation Delivery:** Exploits and fix patches are encrypted (`AES-256-GCM`) before verification. The decryption key is unlocked for the Protocol Owner **only** after HSP payment finality is confirmed.
3. **Live Auto-Shield Circuit Breaker:** The moment an exploit is proven on a fork, `emergencyPauseByProof(pocHash)` pauses the target vault before malicious actors can exploit it on-chain.
4. **Full Official HSP 8-Tool MCP Integration:** Implements `get_chain_config` → `create_order` (`x402 v2`) → `estimate_fee` → `prepare_payment` → `EIP-712 TransferWithAuthorization Sign` → `finalize_payment` → `submit_payment` → `query_payment` (`attribution_verified === true`).
5. **On-Chain Guardrails & Emergency Kill-Switch:** `BountyMandateRegistry.sol` enforces `maxPerBountyUsd6`, rolling 24-hour `dailyCapUsd6`, `usedPocHashes` replay protection, and instant `triggerKillSwitch()`.

---

## 📂 Repository Structure

```text
strikeproof/
├── contracts/                         # Solidity ^0.8.24 + Hardhat Test & Deploy Suite
│   ├── contracts/
│   │   ├── BountyMandateRegistry.sol  # On-chain caps, kill-switch, PoC/trace hash log
│   │   ├── MockUSDC.sol               # 6-decimal test ERC-20
│   │   └── targets/
│   │       ├── VulnerableTradingVault.sol
│   │       └── VulnerableEscrowVault.sol
│   ├── scripts/deploy.ts              # HSK Testnet (133) / Mainnet (177) / Sepolia deploy
│   └── test/StrikeProofExploit.test.ts
├── src/
│   ├── app/
│   │   ├── page.tsx                   # Security War Room UI
│   │   └── api/
│   │       ├── health/route.ts        # Live HSP MCP + HSK Testnet RPC telemetry
│   │       └── strikeproof/route.ts   # Audit -> Verify -> HSP Settlement -> Key Reveal
│   └── lib/
│       ├── hsp/                       # 8-Tool HSP MCP Client + EIP-712 Signer + Orchestrator
│       └── verifier/                  # AES-256-GCM Commit-Reveal + Hunter & Fork Verifier
├── .env.example
└── FIRST_PRIZE_MASTERPLAN.md
```

---

## 🚀 Quickstart (Local + Hardhat Tests + Vercel)

### 1. Run Smart Contract Exploit & Guardrail Tests
```bash
cd contracts
npm install
npx hardhat test
```

### 2. Deploy Smart Contracts to HashKey Chain Testnet (Chain ID 133)
```bash
cd contracts
# Set DEPLOYER_PRIVATE_KEY in contracts/.env (funded via https://faucet.hsk.xyz/)
npm run deploy:hsk-testnet
```

### 3. Run the Next.js Security War Room Locally
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`.

### 4. Deploy to Vercel (1-Click)
1. Push this repository to GitHub.
2. Import the repository in **Vercel** (Framework Preset: **Next.js**, Root Directory: `./`).
3. Add optional environment variables (`HSP_MCP_URL`, `HSP_MERCHANT_NAME`, `PAYER_PRIVATE_KEY`, `HUNTER_PAYOUT_ADDRESS`, `GEMINI_API_KEY`) and click **Deploy**.
   > Note: Live calls to `https://mcp-qa.hashkeymerchant.com/` require outbound public IP allowlisting by HSP Operations. From un-allowlisted public hosts, StrikeProof automatically engages its verifiable **Sandbox Protocol Engine** (computing real `viem` EIP-712 signatures and canonical SHA-256 `cart_hash` payloads) so every judge can test the full workflow end-to-end.

---

## 🌐 Deployed Contracts (HSKChain Testnet — Chain ID `133`)
| Contract | Address | Explorer |
|---|---|---|
| **BountyMandateRegistry** | `0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80` | [View on Explorer](https://testnet-explorer.hskchain.net/address/0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80) |
| **VulnerableTradingVault** | `0x6786c494f50689aDaa75318884258718Df8Bda7f` | [View on Explorer](https://testnet-explorer.hskchain.net/address/0x6786c494f50689aDaa75318884258718Df8Bda7f) |
| **VulnerableEscrowVault** | `0x57cBda7a45fD725dDfc04f44c8262327f23d7638` | [View on Explorer](https://testnet-explorer.hskchain.net/address/0x57cBda7a45fD725dDfc04f44c8262327f23d7638) |
| **MockUSDC (6 dec)** | `0x6c4503C08a035cf1A1335666a18D70Fc63B8D0B2` | [View on Explorer](https://testnet-explorer.hskchain.net/address/0x6c4503C08a035cf1A1335666a18D70Fc63B8D0B2) |

* **Registered On-Chain `mandateId`:** `0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a`

## 🌐 HashKey Chain Network Reference
| Network | Chain ID | RPC Endpoint | Explorer |
|---|---:|---|---|
| **HSKChain Testnet** | `133` | `https://testnet.hsk.xyz` | `https://testnet-explorer.hskchain.net` |
| **HSKChain Mainnet** | `177` | `https://mainnet.hsk.xyz` | `https://hsk.blockscout.com` |
| **Ethereum Sepolia (Circle Test USDC)** | `11155111` | `https://rpc.sepolia.org` | `https://sepolia.etherscan.io` |

---

## 📜 License
MIT

import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  parseAbi,
  parseEventLogs,
} from "viem";
import { getDemoPayerAccount } from "@/lib/hsp/eip712Signer";

export const HSK_TESTNET_CHAIN = defineChain({
  id: 133,
  name: "HashKey Chain Testnet",
  nativeCurrency: { name: "HSK", symbol: "HSK", decimals: 18 },
  rpcUrls: {
    default: {
      http: [process.env.NEXT_PUBLIC_HSK_TESTNET_RPC || "https://testnet.hsk.xyz"],
    },
  },
  blockExplorers: {
    default: {
      name: "HSK Testnet Explorer",
      url: "https://testnet-explorer.hskchain.net",
    },
  },
});

export const MANDATE_REGISTRY_ADDRESS = (process.env.NEXT_PUBLIC_MANDATE_REGISTRY_ADDRESS ||
  "0x5d56e4C9BA7dB41c478eB401B60C24beD37f8B80") as `0x${string}`;

export const DEFAULT_MANDATE_ID =
  "0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a" as `0x${string}`;

const REGISTRY_ABI = parseAbi([
  "function proofCounter() view returns (uint256)",
  "function mandates(bytes32) view returns (address owner, address targetContract, uint256 maxPerBountyUsd6, uint256 dailyCapUsd6, uint256 totalSpentUsd6, uint256 windowSpentUsd6, uint256 windowStart, uint256 expiresAt, bool active, bool emergencyFrozen, bool restrictHunters)",
  "function triggerKillSwitch(bytes32 mandateId)",
  "function unfreezeMandate(bytes32 mandateId)",
  "function recordProofAndAuthorize(bytes32 mandateId, address hunter, bytes32 pocHash, bytes32 traceHash, uint8 severity, uint256 requestedPayoutUsd6, uint256 drainedInForkUsd6) returns (uint256)",
  "function markSettled(uint256 attestationId, string hspFlowId, string hspTxSignature)",
  "event ProofVerifiedAndAuthorized(uint256 indexed attestationId, bytes32 indexed mandateId, address indexed hunter, bytes32 pocHash, bytes32 traceHash, uint8 severity, uint256 approvedPayoutUsd6, uint256 drainedInForkUsd6)",
]);

function getClients() {
  const account = getDemoPayerAccount();
  const rpcUrl = process.env.NEXT_PUBLIC_HSK_TESTNET_RPC || "https://testnet.hsk.xyz";
  const publicClient = createPublicClient({
    chain: HSK_TESTNET_CHAIN,
    transport: http(rpcUrl, { timeout: 10000 }),
  });
  const walletClient = createWalletClient({
    account,
    chain: HSK_TESTNET_CHAIN,
    transport: http(rpcUrl, { timeout: 10000 }),
  });
  return { account, publicClient, walletClient };
}

export interface OnChainMandateSnapshot {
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

export async function readOnChainMandateState(
  mandateId: `0x${string}` = DEFAULT_MANDATE_ID
): Promise<OnChainMandateSnapshot | null> {
  try {
    const { publicClient } = getClients();
    const [m, proofCount] = await Promise.all([
      publicClient.readContract({
        address: MANDATE_REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "mandates",
        args: [mandateId],
      }),
      publicClient.readContract({
        address: MANDATE_REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "proofCounter",
      }),
    ]);

    return {
      reachable: true,
      mandateId,
      registryAddress: MANDATE_REGISTRY_ADDRESS,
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
    return null;
  }
}

export async function anchorProofAndSettlementOnChain(params: {
  mandateId?: `0x${string}`;
  hunter: `0x${string}`;
  pocHash: `0x${string}`;
  traceHash: `0x${string}`;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "NONE";
  bountyUsd: string;
  drainedUsd: number;
  hspFlowId: string;
}): Promise<{
  anchored: boolean;
  attestationId?: string;
  authorizeTxHash?: `0x${string}`;
  settleTxHash?: `0x${string}`;
  explorerUrl?: string;
  error?: string;
}> {
  try {
    const { account, publicClient, walletClient } = getClients();
    const mandateId = params.mandateId || DEFAULT_MANDATE_ID;
    const sevNum =
      params.severity === "CRITICAL"
        ? 4
        : params.severity === "HIGH"
          ? 3
          : params.severity === "MEDIUM"
            ? 2
            : 1;
    const payoutUnits = BigInt(Math.round(parseFloat(params.bountyUsd) * 1_000_000));
    const drainedUnits = BigInt(Math.round(params.drainedUsd * 1_000_000));

    const authorizeTxHash = await walletClient.writeContract({
      address: MANDATE_REGISTRY_ADDRESS,
      abi: REGISTRY_ABI,
      functionName: "recordProofAndAuthorize",
      args: [
        mandateId,
        params.hunter,
        params.pocHash,
        params.traceHash,
        sevNum,
        payoutUnits,
        drainedUnits,
      ],
      account,
    });

    const receipt = await publicClient.waitForTransactionReceipt({
      hash: authorizeTxHash,
      timeout: 25000,
    });

    const parsedLogs = parseEventLogs({
      abi: REGISTRY_ABI,
      eventName: "ProofVerifiedAndAuthorized",
      logs: receipt.logs,
    });

    const attestationId = parsedLogs[0]?.args?.attestationId;
    let settleTxHash: `0x${string}` | undefined;

    if (attestationId !== undefined) {
      settleTxHash = await walletClient.writeContract({
        address: MANDATE_REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: "markSettled",
        args: [attestationId, params.hspFlowId, authorizeTxHash],
        account,
      });
      await publicClient.waitForTransactionReceipt({
        hash: settleTxHash,
        timeout: 25000,
      });
    }

    const finalTx = settleTxHash || authorizeTxHash;
    return {
      anchored: true,
      attestationId: attestationId?.toString(),
      authorizeTxHash,
      settleTxHash,
      explorerUrl: `https://testnet-explorer.hskchain.net/tx/${finalTx}`,
    };
  } catch (err) {
    return {
      anchored: false,
      error: err instanceof Error ? err.message : "On-chain anchor failed",
    };
  }
}

export async function toggleKillSwitchOnChain(
  freeze: boolean,
  mandateId: `0x${string}` = DEFAULT_MANDATE_ID
): Promise<{
  success: boolean;
  emergencyFrozen: boolean;
  txHash?: `0x${string}`;
  explorerUrl?: string;
  error?: string;
}> {
  try {
    const { account, publicClient, walletClient } = getClients();
    const txHash = await walletClient.writeContract({
      address: MANDATE_REGISTRY_ADDRESS,
      abi: REGISTRY_ABI,
      functionName: freeze ? "triggerKillSwitch" : "unfreezeMandate",
      args: [mandateId],
      account,
    });

    await publicClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 25000,
    });

    return {
      success: true,
      emergencyFrozen: freeze,
      txHash,
      explorerUrl: `https://testnet-explorer.hskchain.net/tx/${txHash}`,
    };
  } catch (err) {
    return {
      success: false,
      emergencyFrozen: freeze,
      error: err instanceof Error ? err.message : "Kill-switch tx failed",
    };
  }
}

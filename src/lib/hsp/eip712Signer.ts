import { createHash } from "crypto";
import { privateKeyToAccount } from "viem/accounts";
import type { HspPreparePaymentResult } from "./types";

const DEFAULT_DEMO_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as const; // Standard deterministic Anvil/Hardhat test #0 key (no real funds)

export function getDemoPayerAccount() {
  const raw = process.env.PAYER_PRIVATE_KEY;
  const key =
    raw && /^0x[0-9a-fA-F]{64}$/.test(raw.trim()) && !raw.endsWith("00000001")
      ? (raw.trim() as `0x${string}`)
      : DEFAULT_DEMO_KEY;
  return privateKeyToAccount(key);
}

/**
 * Computes canonical JSON SHA-256 hash matching HSP `cart_hash` spec.
 */
export function computeCanonicalCartHash(obj: unknown): string {
  const canonical = JSON.stringify(sortKeysRecursively(obj));
  return "0x" + createHash("sha256").update(canonical).digest("hex");
}

function sortKeysRecursively(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortKeysRecursively);
  if (val && typeof val === "object") {
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[k] = sortKeysRecursively((val as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return val;
}

/**
 * Signs the EIP-712 TransferWithAuthorization (EIP-3009) or PermitTransferFrom (Permit2)
 * payload returned by HSP `prepare_payment`.
 */
export async function signHspEip712Payload(
  eip712: HspPreparePaymentResult["eip712"]
): Promise<{ signerAddress: `0x${string}`; signature: `0x${string}` }> {
  const account = getDemoPayerAccount();

  // Remove EIP712Domain from types if present because viem handles domain separately
  const filteredTypes: Record<string, Array<{ name: string; type: string }>> = {};
  for (const [k, v] of Object.entries(eip712.types)) {
    if (k !== "EIP712Domain") {
      filteredTypes[k] = v;
    }
  }

  const signature = await account.signTypedData({
    domain: eip712.domain as Record<string, unknown>,
    types: filteredTypes,
    primaryType: eip712.primaryType,
    message: eip712.message,
  });

  return {
    signerAddress: account.address,
    signature,
  };
}

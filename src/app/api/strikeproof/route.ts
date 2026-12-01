import { NextRequest, NextResponse } from "next/server";
import { executeHspBountySettlement } from "@/lib/hsp/paymentOrchestrator";
import { decryptPocBundle } from "@/lib/verifier/cryptoVault";
import {
  runAuditAndDeterministicVerify,
  type AuditRunRequest,
} from "@/lib/verifier/hunterAndVerifier";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<AuditRunRequest> & {
      network?: "sepolia" | "hashkey-testnet";
    };

    const targetId = body.targetId || "trading-vault";
    const mandatePolicy = body.mandatePolicy || {
      mandateId: "0x37b861e6d9bea6a92b388293240f3da72dfac272968235a44dadc5098db1de1a",
      maxPerBountyUsd: 5.0,
      dailyCapUsd: 20.0,
      spentTodayUsd: 0,
      emergencyFrozen: false,
    };

    const audit = await runAuditAndDeterministicVerify({
      targetId,
      customSolidity: body.customSolidity,
      auditFocus: body.auditFocus,
      simulateRogueFake: Boolean(body.simulateRogueFake),
      mandatePolicy,
    });

    if (!audit.passed) {
      return NextResponse.json({
        audit: {
          ...audit,
          encryptedBundle: {
            cipherHex: audit.encryptedBundle.cipherHex,
            ivHex: audit.encryptedBundle.ivHex,
            authTagHex: audit.encryptedBundle.authTagHex,
            keyReleased: false,
          },
        },
        settlement: null,
        unlockedSecret: null,
      });
    }

    const hunterAddress = (process.env.HUNTER_PAYOUT_ADDRESS ||
      "0x70997970C51812dc3A010C7d01b50e0d17dc79C8") as `0x${string}`;

    const settlement = await executeHspBountySettlement({
      bountyUsd: audit.bountyQuoteUsd,
      targetName: audit.targetName,
      pocHash: audit.pocHash,
      hunterAddress,
      network: body.network || "sepolia",
    });

    // Release decryption key ONLY after HSP settlement confirms attribution & finality
    let unlockedSecret: string | null = null;
    if (settlement.success && settlement.attributionVerified) {
      unlockedSecret = decryptPocBundle(
        audit.encryptedBundle.cipherHex,
        audit.encryptedBundle.ivHex,
        audit.encryptedBundle.authTagHex,
        audit.encryptedBundle.keyHex
      );
    }

    return NextResponse.json({
      audit: {
        ...audit,
        encryptedBundle: {
          cipherHex: audit.encryptedBundle.cipherHex,
          ivHex: audit.encryptedBundle.ivHex,
          authTagHex: audit.encryptedBundle.authTagHex,
          keyReleased: Boolean(unlockedSecret),
        },
      },
      settlement,
      unlockedSecret,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "StrikeProof execution error" },
      { status: 500 }
    );
  }
}

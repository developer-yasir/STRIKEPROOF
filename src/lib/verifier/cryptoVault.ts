import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { keccak256, toHex } from "viem";

export interface EncryptedPocBundle {
  pocHash: `0x${string}`;
  cipherHex: string;
  ivHex: string;
  authTagHex: string;
  keyHex: string;
}

/**
 * Encrypts the Hunter Agent's exploit PoC & fix patch with AES-256-GCM.
 * The protocol owner only receives `keyHex` after HSP payment verification succeeds.
 */
export function encryptPocWithCommitHash(plainPocAndPatch: string): EncryptedPocBundle {
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([cipher.update(plainPocAndPatch, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const pocHash = keccak256(toHex(plainPocAndPatch));

  return {
    pocHash,
    cipherHex: encrypted.toString("hex"),
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
    keyHex: key.toString("hex"),
  };
}

export function decryptPocBundle(
  cipherHex: string,
  ivHex: string,
  authTagHex: string,
  keyHex: string
): string {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(keyHex, "hex"),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

export function computeTraceHash(traceLog: string): `0x${string}` {
  return keccak256(toHex(traceLog));
}

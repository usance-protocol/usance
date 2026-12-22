import { readFile, stat } from "node:fs/promises";

import { Keypair, StrKey } from "@stellar/stellar-sdk";

export async function readSecret(path: string): Promise<Keypair> {
  const info = await stat(path);
  if (!info.isFile()) {
    throw new Error(`${path} is not a file`);
  }
  if ((info.mode & 0o077) !== 0) {
    throw new Error(`${path} can be read by group or others; run chmod 600 on it`);
  }
  const secret = (await readFile(path, "utf8")).trim();
  if (!StrKey.isValidEd25519SecretSeed(secret)) {
    throw new Error(`${path} does not hold a Stellar secret key`);
  }
  return Keypair.fromSecret(secret);
}

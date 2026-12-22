import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Keypair } from "@stellar/stellar-sdk";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readSecret } from "../src/adapters/secret.js";

describe("readSecret", () => {
  let folder = "";
  const key = Keypair.random();

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "keeper-secret-"));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  async function file(content: string, mode: number): Promise<string> {
    const path = join(folder, "secret");
    await writeFile(path, content);
    await chmod(path, mode);
    return path;
  }

  it("reads a key only its owner can read", async () => {
    const path = await file(`${key.secret()}\n`, 0o600);
    expect((await readSecret(path)).publicKey()).toBe(key.publicKey());
  });

  it("refuses a key others can read, and never repeats what the file holds", async () => {
    for (const mode of [0o640, 0o604, 0o644]) {
      const path = await file(key.secret(), mode);
      const failure = readSecret(path);
      await expect(failure).rejects.toThrow("chmod 600");
      await expect(failure).rejects.not.toThrow(key.secret());
    }
  });

  it("refuses a file that is not a secret key without echoing it", async () => {
    const path = await file(key.publicKey(), 0o600);
    const failure = readSecret(path);
    await expect(failure).rejects.toThrow("does not hold a Stellar secret key");
    await expect(failure).rejects.not.toThrow(key.publicKey());
  });
});

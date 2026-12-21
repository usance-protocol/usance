#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CONTRACTS = ["auction", "locker", "oracle_guard", "rate_feed", "claim_token", "timelock"];
const SOURCES = ["client.ts", "types.ts", "index.ts"];
const ERROR_ENUM = /\* Error Enum: (\w+)\s*\*\/\s*export const \1 = /g;

const sdk = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const wasmDir = resolve(sdk, "../../target/wasm32v1-none/release");
const generated = join(sdk, "src/generated");
const scratch = mkdtempSync(join(tmpdir(), "usance-sdk-"));

try {
  for (const contract of CONTRACTS) {
    const wasm = join(wasmDir, `usance_${contract}.wasm`);
    if (!existsSync(wasm)) {
      throw new Error(`${wasm} is missing; run "pnpm build" first`);
    }
    const out = join(scratch, contract);
    execFileSync(
      "pnpm",
      [
        "exec",
        "stellar-js",
        "generate",
        "--wasm",
        wasm,
        "--output-dir",
        out,
        "--contract-name",
        contract,
        "--overwrite",
      ],
      { cwd: sdk, stdio: ["ignore", "ignore", "inherit"] }
    );
    const target = join(generated, contract);
    rmSync(target, { recursive: true, force: true });
    for (const source of SOURCES) {
      cpSync(join(out, "src", source), join(target, source));
    }
    const types = join(target, "types.ts");
    const errors = [...readFileSync(types, "utf8").matchAll(ERROR_ENUM)].map((match) => match[1]);
    appendFileSync(
      types,
      errors
        .map((name) => `\nexport type ${name} = (typeof ${name})[keyof typeof ${name}];\n`)
        .join("")
    );
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

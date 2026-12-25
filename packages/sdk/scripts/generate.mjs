#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CONTRACTS = [
  "auction",
  "locker",
  "oracle_guard",
  "rate_feed",
  "claim_token",
  "timelock",
  "lend_vault",
  "test_value_feed",
];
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
    let source = readFileSync(types, "utf8");
    const errors = [...source.matchAll(ERROR_ENUM)].map((match) => match[1]);
    for (const name of errors) {
      const start = source.indexOf(`export const ${name} = {`);
      const end = source.indexOf("\n}", start) + 2;
      source = `${source.slice(0, end)} as const${source.slice(end)}`;
    }
    source += errors
      .map((name) => `\nexport type ${name} = (typeof ${name})[keyof typeof ${name}];\n`)
      .join("");
    writeFileSync(types, source);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, relative } from "node:path";

const DOCS = [/\.md$/, /^docs\//, /^LICENSE$/];
const EVERYTHING = [
  /^Cargo\.(toml|lock)$/,
  /^rust-toolchain\.toml$/,
  /^package\.json$/,
  /^pnpm-(lock|workspace)\.yaml$/,
  /^\.nvmrc$/,
  /^\.github\/workflows\//,
  /^scripts\/(preflight\.sh|ci-plan\.mjs|check-comments\.mjs|check-radius\.mjs|toolchain-check\.mjs)$/,
  /^\.prettier/,
  /^commitlint\.config\./,
  /^lefthook\.yml$/,
  /^\.editorconfig$/,
  /^tsconfig\.base\.json$/,
];
const PRETTIER = /\.(js|mjs|cjs|ts|tsx|json|jsonc|css|md|ya?ml)$/;
const COMMENTS = /\.(rs|ts|tsx|js|mjs)$/;
const SHELL = /\.sh$/;
const WASM_USERS = { "usance-claim-token": ["usance-auction"] };

const args = process.argv.slice(2);
const withCrates = args[0] === "--crates";
const [base, head] = withCrates ? args.slice(1) : args;

const git = (...gitArgs) => execFileSync("git", gitArgs, { encoding: "utf8" }).trim();
const isCommit = (sha) => {
  try {
    git("cat-file", "-e", `${sha}^{commit}`);
    return true;
  } catch {
    return false;
  }
};
const lines = (text) => text.split("\n").filter(Boolean);

const comparable = Boolean(base && head) && !/^0+$/.test(base) && isCommit(base) && isCommit(head);
const touched = comparable ? lines(git("diff", "--name-only", `${base}...${head}`)) : [];
const present = touched.filter((file) => existsSync(file));
const everything =
  !comparable || touched.some((file) => EVERYTHING.some((rule) => rule.test(file)));
const code = everything || touched.some((file) => !DOCS.some((rule) => rule.test(file)));

const audit =
  everything ||
  touched.some((file) => /(^|\/)package\.json$|^pnpm-lock\.yaml$|^\.nvmrc$/.test(file));

const typescript = everything || touched.some((file) => /^(packages|services|apps)\//.test(file));
const generated =
  everything ||
  touched.some(
    (file) =>
      /^packages\/sdk\//.test(file) ||
      (/^contracts\//.test(file) && !/\/(src\/)?test(s)?(\/|\.rs$)/.test(file))
  );

const plan = { code, everything, audit, typescript, generated };

if (withCrates && code) {
  const metadata = JSON.parse(
    execFileSync("cargo", ["metadata", "--format-version", "1", "--no-deps"], {
      encoding: "utf8",
    })
  );
  const root = metadata.workspace_root;
  const packages = metadata.packages.map((pkg) => ({
    name: pkg.name,
    dir: relative(root, dirname(pkg.manifest_path)),
    uses: pkg.dependencies.map((dependency) => dependency.name),
  }));
  const owner = (file) =>
    packages
      .filter((pkg) => file.startsWith(`${pkg.dir}/`))
      .sort((a, b) => b.dir.length - a.dir.length)[0]?.name;
  const selected = new Set(
    everything ? packages.map((pkg) => pkg.name) : touched.map(owner).filter(Boolean)
  );
  let grew = true;
  while (grew) {
    grew = false;
    for (const pkg of packages) {
      const reached =
        pkg.uses.some((name) => selected.has(name)) ||
        Object.entries(WASM_USERS).some(
          ([wasm, users]) => selected.has(wasm) && users.includes(pkg.name)
        );
      if (reached && !selected.has(pkg.name)) {
        selected.add(pkg.name);
        grew = true;
      }
    }
  }
  const crates = [...selected].sort();
  plan.crates = crates.map((name) => `-p ${name}`).join(" ");
  plan.claim_wasm = selected.has("usance-auction");
}

plan.prettier = (everything ? [] : present.filter((file) => PRETTIER.test(file))).join(" ");
plan.comments = (everything ? [] : present.filter((file) => COMMENTS.test(file))).join(" ");
plan.shell = present.filter((file) => SHELL.test(file)).join(" ");

for (const [key, value] of Object.entries(plan)) {
  console.log(`${key}=${value}`);
}

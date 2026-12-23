#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const ROOTS = [join(REPO, "apps/web/src")];
const CHECKED = /\.(ts|tsx|css)$/;
const ROUNDED_CLASS = /\brounded(?:-[a-z0-9]+)*(?:-\[[^\]]+\])?\b/g;
const RADIUS_RULE = /border(?:-[a-z]+)*-radius\s*:\s*([^;}{]+)/g;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : CHECKED.test(path) ? [path] : [];
  });
}

const problems = [];
for (const file of ROOTS.flatMap((root) => walk(root))) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, index) => {
      for (const match of line.matchAll(ROUNDED_CLASS)) {
        if (match[0] !== "rounded-none")
          problems.push(`${relative(REPO, file)}:${index + 1} uses ${match[0]}`);
      }
      for (const match of line.matchAll(RADIUS_RULE)) {
        if (match[1].trim() !== "0")
          problems.push(`${relative(REPO, file)}:${index + 1} sets a radius of ${match[1].trim()}`);
      }
    });
}

if (problems.length > 0) {
  console.error(`Usance uses no border radius (design system, section 6):\n${problems.join("\n")}`);
  process.exit(1);
}

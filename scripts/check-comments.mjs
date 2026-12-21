#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const MAX_LINES = 2;
const CHECKED = /\.(rs|ts|tsx|js|mjs)$/;
const GENERATED = /^packages\/sdk\/src\/generated\//;
const DIRECTIVE = /^(eslint-|@ts-expect-error|prettier-ignore|\/ <reference|#!)/;
const DASHES = /[–—]/;
const COMMENTED_CODE =
  /^(use|pub|fn|let|impl|struct|enum|mod|import|export|const|var|return|if|for|while|await|function)\b.*[;{(]\s*$|^[\w.]+\(.*\);\s*$/;
const FILLER = [
  "robust",
  "seamless",
  "seamlessly",
  "elegant",
  "leverage",
  "leverages",
  "utilize",
  "utilizes",
  "comprehensive",
  "delve",
  "meticulous",
  "cutting-edge",
  "best practice",
  "it is worth noting",
  "in order to",
  "this function",
  "helper function to",
];
const FILLER_PATTERN = new RegExp(`\\b(${FILLER.join("|")})\\b`, "i");

function filesToCheck() {
  const args = process.argv.slice(2);
  const files =
    args.length > 0
      ? args
      : execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
          encoding: "utf8",
        }).split("\n");
  return files.filter((file) => CHECKED.test(file) && !GENERATED.test(file) && existsSync(file));
}

function commentGroups(source) {
  const groups = [];
  let current = null;
  source.split("\n").forEach((raw, index) => {
    const line = raw.trim();
    const match = line.match(/^\/\/[/!]?\s?(.*)$/);
    if (!match) {
      current = null;
      return;
    }
    if (!current) {
      current = { line: index + 1, lines: [] };
      groups.push(current);
    }
    if (match[1]) current.lines.push(match[1]);
  });
  return groups;
}

const problems = [];
for (const file of filesToCheck()) {
  const source = readFileSync(file, "utf8");
  if (/\/\*[\s\S]*?\*\//.test(source)) {
    problems.push(`${file} uses a block comment; use line comments, two lines at most`);
  }
  for (const group of commentGroups(source)) {
    if (DIRECTIVE.test(group.lines[0] ?? "")) continue;
    const where = `${file}:${group.line}`;
    const text = group.lines.join(" ");
    if (group.lines.length > MAX_LINES) {
      problems.push(`${where} comment is ${group.lines.length} lines; the limit is ${MAX_LINES}`);
    }
    if (DASHES.test(text)) problems.push(`${where} comment uses an em or en dash`);
    const filler = text.match(FILLER_PATTERN);
    if (filler) problems.push(`${where} comment uses filler "${filler[0]}"`);
    if (group.lines.some((line) => COMMENTED_CODE.test(line))) {
      problems.push(`${where} looks like commented-out code; delete it`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} comment problem(s). See AGENTS.md, Directive 6.`);
  process.exit(1);
}

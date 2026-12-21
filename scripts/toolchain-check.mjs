#!/usr/bin/env node
import { readFileSync } from "node:fs";

const SCHEDULE = "https://raw.githubusercontent.com/nodejs/Release/main/schedule.json";
const ADVISORIES = "https://api.github.com/advisories";

const today = new Date().toISOString().slice(0, 10);
const problems = [];

async function json(url, headers = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response.json();
}

const pinned = JSON.parse(readFileSync("package.json", "utf8")).packageManager ?? "";
const [manager, version] = pinned.split("@");
if (!manager || !version) {
  problems.push(`package.json pins no package manager version: "${pinned}"`);
} else {
  const headers = { accept: "application/vnd.github+json", "user-agent": "usance-ci" };
  if (process.env.GITHUB_TOKEN) {
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const query = new URLSearchParams({
    ecosystem: "npm",
    affects: `${manager}@${version}`,
    per_page: "100",
  });
  const advisories = await json(`${ADVISORIES}?${query}`, headers);
  for (const advisory of advisories) {
    problems.push(`${pinned}: ${advisory.ghsa_id} (${advisory.severity}) ${advisory.summary}`);
  }
}

const major = readFileSync(".nvmrc", "utf8").trim().replace(/^v/, "").split(".")[0];
const release = (await json(SCHEDULE))[`v${major}`];
if (!release) {
  problems.push(`Node ${major} is not in the Node.js release schedule`);
} else if (!release.lts || today < release.lts) {
  problems.push(`Node ${major} is not a long-term-support line`);
} else if (today >= release.end) {
  problems.push(`Node ${major} reached end of life on ${release.end}`);
}

if (problems.length > 0) {
  for (const problem of problems) {
    console.error(problem);
  }
  process.exit(1);
}
console.log(`${pinned}: no advisories. Node ${major}: supported until ${release.end}.`);

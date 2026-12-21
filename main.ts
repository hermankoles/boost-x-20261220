// SPDX-License-Identifier: MIT
// Boost X round boost-x-daily-20261220-2000 dossier builder.
// Reads POSTS.json beside this file and writes a small dossier
// describing the four quote posts into MAKEFUN_OUTPUT_DIR.

import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROUND = "boost-x-daily-20261220-2000";
const ACCOUNT = "noverina_dwi";
const CLOSES_WIB = "2026-12-22 03:00 Asia/Jakarta";

type Slot = {
  code: string;
  target: string;
  post: string;
};

const SLOTS: Slot[] = [
  {
    code: "makefun-glacier-bicycle-pine",
    target: "2134749998021759123",
    post: "2134802899746402658",
  },
  {
    code: "makefun-lollipop-muffin-condor",
    target: "2134750474029191537",
    post: "2134803175224037856",
  },
  {
    code: "makefun-dinghy-jacket-toboggan",
    target: "2134561356611563936",
    post: "2134803459581026384",
  },
  {
    code: "makefun-iris-microbe-olive",
    target: "2134561673784774671",
    post: "2134803766629339365",
  },
];

function postUrl(id: string): string {
  return `https://x.com/${ACCOUNT}/status/${id}`;
}

function targetUrl(id: string): string {
  return `https://x.com/makefunai/status/${id}`;
}

function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return resolve(fromEnv);
  return resolve("/output");
}

function loadPosts(here: string): string[] {
  const raw = readFileSync(join(here, "POSTS.json"), "utf8");
  const parsed = JSON.parse(raw) as { posts?: unknown };
  if (!Array.isArray(parsed.posts)) {
    throw new Error("POSTS.json must hold a posts array");
  }
  return parsed.posts.map((value) => String(value));
}

function checkPosts(posts: string[]): string[] {
  const expected = SLOTS.map((slot) => postUrl(slot.post));
  const problems: string[] = [];
  if (posts.length !== expected.length) {
    problems.push(`expected ${expected.length} posts, found ${posts.length}`);
  }
  for (const url of expected) {
    if (!posts.includes(url)) problems.push(`missing post ${url}`);
  }
  const seen = new Set<string>();
  for (const url of posts) {
    if (seen.has(url)) problems.push(`duplicate post ${url}`);
    seen.add(url);
  }
  return problems;
}

function distinctTargets(): number {
  return new Set(SLOTS.map((slot) => slot.target)).size;
}

function buildDossier(posts: string[]): Record<string, unknown> {
  if (distinctTargets() !== SLOTS.length) {
    throw new Error("each slot must answer a different pool post");
  }
  return {
    round: ROUND,
    account: ACCOUNT,
    closes: CLOSES_WIB,
    bounty: `https://make.fun/bounty/${ROUND}`,
    post_count: posts.length,
    distinct_targets: distinctTargets(),
    posts,
    slots: SLOTS.map((slot, index) => ({
      slot: index,
      play_code: slot.code,
      target: targetUrl(slot.target),
      post: postUrl(slot.post),
      target_liked: true,
      kind: "quote",
    })),
  };
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const posts = loadPosts(here);
  const problems = checkPosts(posts);
  if (problems.length > 0) {
    throw new Error(`POSTS.json mismatch: ${problems.join("; ")}`);
  }
  const out = outputDir();
  mkdirSync(out, { recursive: true });
  const dossierPath = join(out, "dossier.json");
  const body = JSON.stringify(buildDossier(posts), null, 2) + "\n";
  writeFileSync(dossierPath, body, "utf8");
  chmodSync(dossierPath, 0o644);
  const postsCopy = join(out, "POSTS.json");
  writeFileSync(postsCopy, JSON.stringify({ posts }, null, 2) + "\n", "utf8");
  chmodSync(postsCopy, 0o644);
  console.log(`wrote ${dossierPath} for ${ROUND} (${posts.length} posts)`);
}

main();

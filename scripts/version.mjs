

import { createHash } from "node:crypto";
import { join } from "node:path";

export function stampedVersion(base, { sha, dirty, tree } = {}) {
  if (!sha) return base;
  if (!dirty) return `${base}-g${sha}`;
  return `${base}-g${sha}.dirty${tree ? `.t${tree}` : ""}`;
}

export function gitState(run) {
  try {
    const sha = run("git", ["rev-parse", "--short=7", "HEAD"]).trim();

    const status = run("git", ["status", "--porcelain", "-uall"]);
    const dirty = status.trim().length > 0;
    return dirty ? { sha, dirty, tree: treeFingerprint(run, status) } : { sha, dirty };
  } catch {

    return {};
  }
}

function treeFingerprint(run, status) {
  const untracked = status
    .split("\n")
    .filter((line) => line.startsWith("?? "))
    .map((line) => line.slice(3).replace(/^"|"$/g, ""));
  const parts = [status, run("git", ["diff", "HEAD"])];
  if (untracked.length > 0) {

    const root = run("git", ["rev-parse", "--show-toplevel"]).trim();
    const paths = untracked.map((file) => join(root, file));
    parts.push(untracked.join("\n"), run("git", ["hash-object", ...paths]));
  }
  return createHash("sha1").update(parts.join("\0")).digest("hex").slice(0, 7);
}

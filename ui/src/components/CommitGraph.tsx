import { formatDistanceToNow } from "date-fns";
import type { GraphResponse } from "../lib/types";
import { Avatar } from "./Avatar";
import { BranchIcon } from "./icons";

interface CommitGraphProps {
  graph: GraphResponse;
}

// Chronological list for now — lane/column assignment for a true topological
// graph layout is left for later; this just orders commits newest-first.
export function CommitGraph({ graph }: CommitGraphProps) {
  const commits = [...graph.commits].sort((a, b) => b.timestamp - a.timestamp);
  const refsByHash = new Map<string, string[]>();
  for (const ref of graph.refs) {
    const list = refsByHash.get(ref.hash);
    if (list) list.push(ref.name);
    else refsByHash.set(ref.hash, [ref.name]);
  }

  if (commits.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-sm text-[var(--color-text-muted)]">
        No commits yet.
      </p>
    );
  }

  return (
    <ul className="relative">
      {commits.map((commit, i) => {
        const refs = refsByHash.get(commit.hash) ?? [];
        return (
          <li key={commit.hash} className="relative flex gap-3 px-4 py-3">
            <div className="relative flex w-3 shrink-0 flex-col items-center">
              <span className="z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[var(--color-accent)] bg-[var(--color-surface)]" />
              {i < commits.length - 1 && (
                <span className="absolute top-1 h-full w-px bg-[var(--color-border)]" />
              )}
            </div>
            <Avatar name={commit.author} size="sm" className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium text-[var(--color-text)]">
                  {commit.message}
                </span>
                {refs.map((name) => (
                  <span
                    key={name}
                    className="flex items-center gap-1 rounded-full border border-[var(--color-accent)] bg-[var(--color-accent-bg)] px-2 py-0.5 text-xs font-medium text-[var(--color-accent)]"
                  >
                    <BranchIcon />
                    {name}
                  </span>
                ))}
              </div>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                {commit.author} committed{" "}
                {commit.timestamp
                  ? formatDistanceToNow(new Date(commit.timestamp * 1000), { addSuffix: true })
                  : "some time ago"}
              </p>
            </div>
            <span className="shrink-0 self-start rounded-md border border-[var(--color-border)] bg-[var(--color-accent-bg)] px-2 py-1 font-mono text-xs text-[var(--color-accent)]">
              {commit.shortHash}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

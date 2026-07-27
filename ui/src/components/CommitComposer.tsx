import { useState } from "react";
import { CommitIcon, SpinnerIcon } from "./icons";

interface CommitComposerProps {
  branch: string | null;
  stagedCount: number;
  committing: boolean;
  onCommit: (message: string) => void;
}

export function CommitComposer({ branch, stagedCount, committing, onCommit }: CommitComposerProps) {
  const [message, setMessage] = useState("");
  const canCommit = stagedCount > 0 && message.trim().length > 0 && !committing;

  function handleSubmit() {
    if (!canCommit) return;
    onCommit(message.trim());
    setMessage("");
  }

  return (
    <div className="border-t border-[var(--color-border)] p-3">
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={
          stagedCount > 0
            ? `Commit message (${stagedCount} file${stagedCount === 1 ? "" : "s"} staged)`
            : "Stage files to commit"
        }
        disabled={stagedCount === 0}
        rows={2}
        className="w-full resize-none rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-none disabled:opacity-50"
      />
      <button
        onClick={handleSubmit}
        disabled={!canCommit}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--color-accent)] px-3 py-2 text-sm font-medium text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
      >
        {committing ? <SpinnerIcon /> : <CommitIcon />}
        Commit to {branch ?? "..."}
      </button>
    </div>
  );
}

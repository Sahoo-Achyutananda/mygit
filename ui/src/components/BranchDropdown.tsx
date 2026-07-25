import { useEffect, useRef, useState } from "react";
import { BranchIcon, ChevronDownIcon, CheckIcon } from "./icons";

interface BranchDropdownProps {
  current: string | null;
  branches: string[];
  onSelect: (branch: string) => void;
}

export function BranchDropdown({ current, branches, onSelect }: BranchDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-accent-bg)]"
      >
        <BranchIcon className="text-[var(--color-text-muted)]" />
        {current ?? "no branch"}
        <ChevronDownIcon />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 w-56 overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-lg">
          <div className="px-3 py-1.5 text-xs font-semibold uppercase text-[var(--color-text-muted)]">
            Switch branches
          </div>
          {branches.length === 0 && (
            <div className="px-3 py-2 text-sm text-[var(--color-text-muted)]">
              No branches yet
            </div>
          )}
          {branches.map((branch) => (
            <button
              key={branch}
              onClick={() => {
                setOpen(false);
                if (branch !== current) onSelect(branch);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-[var(--color-text)] hover:bg-[var(--color-accent-bg)]"
            >
              <span className="w-4 text-[var(--color-accent)]">
                {branch === current && <CheckIcon />}
              </span>
              {branch}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
